"""Guest horticulture journeys. Local release fixture; no live records or writes."""
import functools
import http.server
import json
import os
import pathlib
import threading

from playwright.sync_api import sync_playwright, expect

ROOT = pathlib.Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'release-online' / 'public'


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def run(browser, origin, width, lang, theme):
    context = browser.new_context(
        viewport={'width': width, 'height': 800}, color_scheme=theme,
        reduced_motion='reduce', has_touch=True, service_workers='block')
    denied, page_errors = [], []

    def route(r):
        request = r.request
        if request.url == origin + '/api/public-account':
            action = request.post_data_json.get('action')
            if action != 'refresh':
                denied.append(action)
            r.fulfill(status=503, content_type='application/json',
                      body='{"error":"Public launch disabled"}')
        elif request.method in {'GET', 'HEAD'} and request.url.startswith(origin + '/'):
            r.continue_()
        else:
            denied.append(request.method + ' ' + request.url)
            r.abort()

    context.route('**/*', route)
    page = context.new_page()
    page.on('pageerror', lambda err: page_errors.append(str(err)))

    def open_view(view):
        page.goto(origin + '/?view=' + view, wait_until='domcontentloaded')
        page.wait_for_function("document.documentElement.dataset.capLaunch==='ready' && !document.querySelector('#academyAccountButton').disabled")
        control = page.locator('#capLocaleSwitch')
        localized = bool(control.count())
        if localized:
            expect(control).to_be_visible()
            if control.evaluate('node=>node.tagName') == 'SELECT':
                control.select_option(lang)
            elif page.evaluate('window.CAP_LOCALE.get()') != lang:
                control.click()
            page.wait_for_function('(lang) => window.CAP_LOCALE.get()===lang', arg=lang)
        return localized

    def text_for(english, hindi, localized):
        return hindi if lang == 'hi' else english

    def focus_in_view(selector):
        page.wait_for_function("""sel=>{
          const h=document.activeElement;
          if(!h.matches(sel)) return false;
          const r=h.getBoundingClientRect();
          const front=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          return r.top>=0 && r.bottom<=innerHeight && front && h.contains(front);
        }""", arg=selector)

    try:
        mode = open_view('farm5')
        assert page.evaluate('!window.CAP_SYNTH_STORAGE.ready')
        expect(page.locator('#v5ledgerBody')).to_contain_text(
            text_for('Guest mode does not show or save private farm records', 'अतिथि मोड निजी खेत रिकॉर्ड न दिखाता है', mode))
        page.locator('#v5area').fill('2500')
        page.locator('#v5target').fill('25')
        page.locator('#v5recovery').fill('80')
        page.locator('#v5marketable').check()
        button = page.locator('#uxc4-profile-apply')
        expect(button).to_contain_text(text_for('Apply planning values', 'योजना के मान लागू करें', mode))
        button.focus()
        page.keyboard.press('Enter')
        message = page.locator('#v5profileStatus')
        expect(message).to_contain_text(text_for('Not saved online', 'ऑनलाइन नहीं सहेजे गए', mode))
        expect(message).to_contain_text(text_for('The Narwal commercial DPR is unchanged', 'परियोजना रिपोर्ट (DPR) नहीं बदली', mode))
        # Only existing in-memory planning state changed. The independent DPR was
        # not silently updated. No farm record or storage scan is necessary.
        assert page.evaluate("""()=>{
          const p=state.v38.production50.settings;
          return p.area===2500&&p.target===25&&p.recovery===80&&p.marketable
            && state.v3.dpr.area===2500&&state.v3.dpr.yield===10
            && state.v5?.econ521===undefined;
        }""")
        page.evaluate("go('dpr')")
        expect(page.locator('#cap521area')).to_have_value('4046.8564224')
        expect(page.locator('#cap521gross')).to_have_value('35')
        expect(page.locator('#cap521recovery')).to_have_value('90')
        page.locator('button[onclick="cap521Run()"]').click()
        finance_status = page.locator('#cap521status')
        expect(finance_status).to_contain_text(text_for('Guests cannot save assumptions online', 'अतिथि मान ऑनलाइन नहीं सहेज सकते', mode))
        page.locator('button[onclick="cap521Save()"]').click()
        expect(finance_status).to_contain_text(text_for('Online saving needs an active account', 'सक्रिय खाता चाहिए', mode))
        page.evaluate("go('farm5')")
        expect(page.locator('#v5area')).to_have_value('2500')
        page.reload(wait_until='domcontentloaded')
        page.wait_for_function("document.documentElement.dataset.capLaunch==='ready'")
        expect(page.locator('#v5area')).to_have_value('4046.86')

        mode = open_view('journal')
        expect(page.locator('#uxc4-journal-scope')).to_contain_text(
            text_for('Downloads are copies, not online saves', 'डाउनलोड केवल प्रतियाँ हैं', mode))
        page.locator('#logText').fill('SYNTHETIC journal note')
        page.locator('#logZone').fill('SYNTHETIC block')
        page.get_by_role('button', name=text_for('Add journal entry', 'डायरी में जोड़ें', mode), exact=mode).click()
        page.wait_for_function("state.log.some(row=>row.text==='SYNTHETIC journal note')")
        with page.expect_download() as journal_csv:
            page.get_by_role('button', name=text_for('Export CSV', 'CSV निकालें', mode), exact=mode).click()
        csv = journal_csv.value
        assert csv.suggested_filename == 'capsicum-journal.csv'
        assert 'SYNTHETIC journal note' in pathlib.Path(csv.path()).read_text()
        with page.expect_download() as journal_json:
            page.get_by_role('button', name=text_for('Download draft (not restorable)', 'ड्राफ़्ट डाउनलोड करें (बहाली नहीं)', mode), exact=mode).click()
        draft = json.loads(pathlib.Path(journal_json.value.path()).read_text())
        assert draft['format'] == 'capsicum-online-draft' and draft['restorable'] is False
        assert draft['draft']['log'][0]['text'] == 'SYNTHETIC journal note'
        draft['draft']['log'][0]['text'] = 'SYNTHETIC replacement'
        restore_messages = []
        def dismiss(dialog):
            restore_messages.append(dialog.message)
            dialog.dismiss()
        page.on('dialog', dismiss)
        with page.expect_event('dialog'):
            page.locator('input[onchange="restore(this)"]').set_input_files({
                'name': 'synthetic_valid_structure.json', 'mimeType': 'application/json',
                'buffer': json.dumps(draft['draft']).encode()
            })
        assert restore_messages and 'legacy backup preview only' in restore_messages[0], restore_messages
        assert page.evaluate("state.log[0].text==='SYNTHETIC journal note'")
        page.remove_listener('dialog', dismiss)
        mode = open_view('journal')
        assert page.evaluate('state.log.length===0')

        mode = open_view('atlas')
        observation = page.locator('[data-observation=curl]')
        assert observation.bounding_box()['height'] >= 44
        observation.focus()
        page.keyboard.press('Enter')
        result = page.locator('#ux57-observation')
        focus_in_view('#ux57-observation h4')
        expect(observation).to_have_attribute('aria-pressed', 'true')
        hold = result.locator('.ux56-hold')
        expect(hold).to_contain_text(text_for('HOLD: This observation does not establish the cause', 'रोक: इस अवलोकन से कारण की पुष्टि नहीं होती', mode))
        assert hold.bounding_box()['y'] < 800
        expect(result.locator('p[lang=en]')).to_be_visible()
        back = result.get_by_role('button', name=text_for('Back to symptom choices', 'लक्षणों की सूची पर लौटें', mode), exact=mode)
        expect(back).to_be_visible()
        assert back.bounding_box()['height'] >= 44
        back.focus()
        page.keyboard.press('Enter')
        focus_in_view('#ux57-symptoms [data-observation=curl]')
        page.locator('[data-observation=unknown]').tap()
        focus_in_view('#ux57-observation h4')
        expect(observation).to_have_attribute('aria-pressed', 'false')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2')

        mode = open_view('pesticides')
        missing = page.locator('#uxc4-evidence-hold')
        expect(missing).to_be_visible()
        expect(missing).to_contain_text(text_for('If the label is missing or unconfirmed', 'लेबल न मिले या पुष्टि न हो', mode))
        expect(page.locator('#cap515-ipm')).to_contain_text('independently cleared current labels: 0')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2')
        assert not page_errors, page_errors
        assert not denied, denied
        return {'width': width, 'lang': lang, 'theme': theme, 'uses_single_language_switch': mode}
    finally:
        context.close()


if __name__ == '__main__':
    assert (PUBLIC / 'index.html').is_file(), 'Build and package the guest release first'
    handler = functools.partial(Quiet, directory=PUBLIC)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = 'http://127.0.0.1:' + str(server.server_port)
    try:
        with sync_playwright() as p:
            executable = os.getenv('CHROMIUM_EXECUTABLE')
            browser = p.chromium.launch(executable_path=executable, args=['--no-sandbox'])
            results = [run(browser, origin, 320, 'hi', 'dark'),
                       run(browser, origin, 390, 'en', 'light')]
            browser.close()
        print(json.dumps({'status': 'PASS', 'agronomyJourneys': results}, ensure_ascii=False))
    finally:
        server.shutdown()
