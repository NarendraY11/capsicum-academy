"""Generated UX-C3 reader: synthetic guests on localhost. Never submit or save."""
import functools
import http.server
import json
import pathlib
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'release-online' / 'public'
REPORT = []
assert (PUBLIC / 'index.html').is_file()


class SilentHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check_reader(browser, origin, width, height, theme):
    context = browser.new_context(viewport={'width': width, 'height': height},
                                  color_scheme=theme, reduced_motion='reduce',
                                  has_touch=width < 1000, service_workers='block')
    errors, writes = [], []

    def route(request):
        if request.request.url == origin + '/api/public-account':
            if request.request.post_data_json.get('action') != 'refresh':
                writes.append('unexpected account action')
            request.fulfill(status=503, content_type='application/json',
                            body='{"error":"Public launch disabled"}')
        elif request.request.method not in {'GET', 'HEAD'}:
            writes.append(request.request.method)
            request.abort()
        elif request.request.url.startswith(origin + '/'):
            request.continue_()
        else:
            request.abort()

    context.route('**/*', route)
    page = context.new_page()
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.goto(origin + '/', wait_until='domcontentloaded')
    page.wait_for_function("document.documentElement.dataset.capLaunch==='ready' && !document.querySelector('#academyAccountButton').disabled")
    page.add_script_tag(path=str(ROOT / 'node_modules/axe-core/axe.min.js'))
    page.get_by_role('button', name='Understand the basics', exact=False).click()
    chapter = page.locator('#cap517chapter')
    language = page.locator('#cap517language')
    lesson = page.locator('#cap517lesson')
    current = page.locator('#cap517note')
    prev = lesson.locator('[data-uxc3-step=prev]')
    nxt = lesson.locator('[data-uxc3-step=next]')

    def layout():
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+2')
        assert lesson.evaluate("""e => [...e.querySelectorAll('.uxc3-jump,.uxc3-limits summary')].every(x=>{
          const r=x.getBoundingClientRect();return r.height>=44 && r.width>=44 && r.right<=innerWidth+2 && r.left>=-2
        })""")
        assert not errors, errors

    def focused(selector):
        page.wait_for_function("""sel => {
          const h = document.activeElement;
          if (!h.matches(sel)) return false;
          const r = h.getBoundingClientRect();
          const front = document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
          return r.top>=0 && r.bottom<=innerHeight && front && h.contains(front);
        }""", arg=selector, timeout=4000)

    def accessibility():
        problems = page.evaluate("""async () => {
          const r=await axe.run(document.getElementById('cap517lesson'), {
            runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}
          });
          return r.violations.filter(v=>['serious','critical'].includes(v.impact)).map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])])
        }""")
        assert not problems, problems

    try:
        assert chapter.input_value() == '0-0' and language.input_value() == 'en'
        assert lesson.locator(':scope > article > section[lang=en], :scope > article > .ux56-parallel > section[lang=en]').is_visible()
        assert lesson.locator(':scope > article > section[lang=hi], :scope > article > .ux56-parallel > section[lang=hi]').count() == 0
        # The public legacy compare URL still works, but is no longer the default.
        page.evaluate("history.pushState({}, '', '/?route=%2Flearn%2Flesson&entry=AUX01&item=0-0&lang=bi'); dispatchEvent(new PopStateEvent('popstate'))")
        assert page.locator('html').get_attribute('lang') == 'en'
        assert chapter.input_value() == '0-0' and language.input_value() == 'both'
        assert prev.is_disabled() and nxt.is_enabled()
        assert 'semantic review is incomplete' in lesson.locator('.ux56-readerbar').inner_text()
        assert 'available offline after' not in page.locator('#cap517-university').inner_text()
        assert 'retained locally' not in page.locator('#cap517-university > section.cap517panel').first.inner_text()
        layout()
        url = page.url
        current.fill('SYNTHETIC reading draft / अभ्यास')
        for lang in ('hi', 'en'):
            button = lesson.locator('.uxc3-languages button[lang=' + lang + ']')
            if lang == 'hi':
                button.click()
            else:
                button.focus()
                page.keyboard.press('Enter')
            focused('#cap517lesson section[lang=' + lang + '] > h4:first-child')
            assert page.url == url and language.input_value() == 'both'
            assert current.input_value() == 'SYNTHETIC reading draft / अभ्यास'
            lesson.locator('section[lang=' + lang + '] > .uxc3-back').click()
            focused('#cap517lesson .cap517chapter > h3')
        page.screenshot(path=str(ROOT / f'candidate-uxc3-{width}-{theme}-chapter.png'))
        accessibility()
        language.select_option('hi')
        assert not lesson.locator('.uxc3-languages').count()
        assert lesson.locator(':scope > article > section[lang=hi], :scope > article > .ux56-parallel > section[lang=hi]').is_visible()
        fallback = lesson.locator('.uxc3-limits')
        fallback.locator('summary').click()
        assert fallback.locator('p[lang=en]').is_visible()
        assert fallback.locator('p[lang=en]').text_content() == page.evaluate("CAP517_DATA.chapters.find(c=>c.id==='0-0').en[4]")
        layout()
        accessibility()
        nxt.click()
        focused('#cap517lesson .cap517chapter > h3')
        assert chapter.input_value() == '0-1' and language.input_value() == 'hi'
        assert current.input_value() == '' and prev.is_enabled()
        prev.click()
        focused('#cap517lesson .cap517chapter > h3')
        assert chapter.input_value() == '0-0' and current.input_value() == 'SYNTHETIC reading draft / अभ्यास'
        chapter.select_option('12-3')
        assert nxt.is_disabled() and prev.is_enabled()
        assert not lesson.locator('.uxc3-limits').count()
        language.select_option('en')
        assert not lesson.locator('.uxc3-languages,.uxc3-limits').count()
        assert lesson.locator(':scope > article > section[lang=en], :scope > article > .ux56-parallel > section[lang=en]').is_visible()
        page.evaluate("history.pushState({}, '', '/?route=%2Flearn%2Flesson&entry=AUX01&item=12-3&lang=bi'); dispatchEvent(new PopStateEvent('popstate'))")
        assert chapter.input_value() == '12-3' and language.input_value() == 'both'
        assert lesson.locator('.uxc3-languages').count() == 1
        assert page.evaluate("!CAP_SYNTH_STORAGE.ready && CAP5515.release==='HOLD' && CAP5514.cultivar==='HOLD'")
        layout()
        assert not writes, writes
        REPORT.append({'width': width, 'theme': theme, 'status': 'PASS'})
        print('UX-C3 reader PASS', width, theme, flush=True)
    except Exception:
        page.screenshot(path=str(ROOT / f'candidate-uxc3-{width}-{theme}-failure.png'))
        raise
    finally:
        context.close()


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0),
    functools.partial(SilentHandler, directory=str(PUBLIC)))
thread = threading.Thread(target=server.serve_forever, daemon=True)
thread.start()
try:
    with sync_playwright() as pw:
        instance = pw.chromium.launch()
        for w, h in ((320, 740), (390, 844), (768, 1024), (1536, 960)):
            for color in ('light', 'dark'):
                check_reader(instance, 'http://127.0.0.1:' + str(server.server_port), w, h, color)
        instance.close()
finally:
    server.shutdown()
    server.server_close()
    thread.join()
    (ROOT / 'candidate-uxc3-reader-report.json').write_text(json.dumps(REPORT, indent=2))
assert len(REPORT) == 8
