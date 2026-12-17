"""Verify the native fruit-quality reference entry on the exact packaged app; no live requests."""
import functools
import http.server
import json
import os
import pathlib
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
PUBLIC = pathlib.Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else ROOT / 'release-online' / 'public'
REPORT = pathlib.Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else ROOT / 'candidate-fruit-quality-discovery-report.json'


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def case(browser, origin, locale, width, theme):
    ctx = browser.new_context(viewport={'width': width, 'height': 844},
                              is_mobile=width < 500, has_touch=width < 500,
                              color_scheme=theme, reduced_motion='reduce',
                              service_workers='block')
    unexpected, errors = [], []

    def guard(route):
        req = route.request
        if req.url == origin + '/api/public-account' and req.method == 'POST' and req.post_data_json == {'action': 'refresh'}:
            return route.fulfill(status=503, content_type='application/json',
                                 body='{"error":"Public launch disabled"}')
        if req.url.startswith(origin + '/') and req.method in {'GET', 'HEAD'}:
            return route.continue_()
        unexpected.append((req.method, req.url))
        return route.abort()

    ctx.route('**/*', guard)
    page = ctx.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(12000)
    view = page.locator('#view')
    resources = page.locator('#capLearnResources')
    opener = resources.locator('#capLearnFruitQuality')
    panel = page.locator('#cap5515')
    heading = panel.locator(':scope > h2')
    back = view.locator('#capLearnBack')
    opened = lambda n: n.get_attribute('open') is not None
    focused = lambda n: n.evaluate('n=>document.activeElement===n')
    guest_snapshot = lambda: page.evaluate('''() => ({
        local:Object.entries(localStorage).sort(),
        session:Object.entries(sessionStorage).sort(),
        account:window.CAP_SYNTH_STORAGE?.ready===true
    })''')
    after_title = ('Fruit quality science (research notes)' if locale == 'en'
                   else 'फल गुणवत्ता विज्ञान (शोध-नोट्स)')
    original_title = ('Original classroom and advanced modules' if locale == 'en'
                      else 'मूल कक्षा और उन्नत विषय')
    try:
        response = page.goto(origin + '/?route=%2Flearn%2Funiversity&entry=R02',
                             wait_until='domcontentloaded', timeout=45000)
        assert response.ok
        page.wait_for_function("document.documentElement.dataset.capLaunch==='ready' && !document.querySelector('#academyAccountButton').disabled")
        if locale == 'hi':
            page.locator('#capLocaleSwitch').click()
        assert page.locator('html').get_attribute('lang') == locale
        assert view.get_attribute('data-cap-learn-surface') == 'dashboard'
        assert opener.count() == 1 and not opened(resources) and not opener.is_visible()
        assert panel.count() == 1 and not panel.is_visible()
        resources.locator(':scope > summary').click()
        assert opener.inner_text().strip() == after_title
        assert opener.get_attribute('href') is None
        assert opener.bounding_box()['height'] >= 44
        baseline_url, baseline = page.url, guest_snapshot()
        assert not baseline['account']
        opener.focus()
        page.keyboard.press('Enter')
        assert page.url == baseline_url
        assert page.locator('html').get_attribute('lang') == locale
        assert view.get_attribute('data-cap-learn-surface') == 'reference'
        assert focused(heading) and panel.is_visible() and panel.count() == 1
        assert back.count() == 1 and back.is_visible()
        assert back.evaluate("b=>b.closest('nav').nextElementSibling.id") == 'cap5515'
        # Focus and the existing warning are inside the usable viewport, not hidden by sticky chrome.
        warning = panel.locator(':scope > p').first
        assert 'HOLD' in warning.inner_text() and 'संचालन रोक' in warning.inner_text()
        boxes = [node.bounding_box() for node in (back, heading, warning)]
        assert all(rect and rect['y'] >= 60 and rect['y'] + rect['height'] < 784 for rect in boxes), boxes
        assert page.evaluate('document.documentElement.scrollWidth-innerWidth') <= 2
        assert panel.locator(':scope > details').count() == 15
        first = panel.locator(':scope > details').first
        assert first.get_attribute('id') is None
        assert panel.locator(':scope > figure svg').count() == 4
        assert panel.locator(':scope > section [role=status]').all_inner_texts() == ['HOLD'] * 10
        assert page.evaluate('''() => Object.values(CAP5515).filter(v=>v==='HOLD').length===18
            && ['grade','foodSafety','nutritionClaim','ripeningTreatment','release'].every(k=>CAP5515[k]==='HOLD')''')
        page.keyboard.press('Shift+Tab')
        assert focused(back)
        page.keyboard.press('Enter')
        assert focused(opener) and opened(resources)
        assert opener.inner_text().strip() == after_title
        assert view.get_attribute('data-cap-learn-surface') == 'dashboard'
        assert page.locator('html').get_attribute('lang') == locale
        assert page.url == baseline_url and guest_snapshot() == baseline
        assert not panel.is_visible()
        # The old complete reference path remains separate and lands on its original default target.
        resources.get_by_role('button', name=original_title, exact=True).click()
        assert view.get_attribute('data-cap-learn-surface') == 'reference'
        assert panel.is_visible() and back.count() == 1
        back.click()
        assert focused(page.locator('#capLearnDashboardTitle'))
        # The named action has not become a public route or anchor.
        response = page.goto(origin + '/?route=%2Flearn%2Funiversity&entry=R02&anchor=cap5515',
                             wait_until='domcontentloaded', timeout=45000)
        assert response.ok
        page.wait_for_function("document.documentElement.dataset.capLaunch==='ready' && !document.querySelector('#academyAccountButton').disabled")
        assert not panel.is_visible()
        assert view.get_attribute('data-cap518-page') != 'education5'
        assert guest_snapshot() == baseline
        assert not unexpected and not errors, (unexpected, errors)
        result = {'locale': locale, 'width': width, 'theme': theme, 'originalNotes': 15,
                  'readOnlyNewReference': True, 'focusReturnedToOpener': True,
                  'sameOriginalHOLD': True, 'noWrites': True}
        print(json.dumps(result, ensure_ascii=False), flush=True)
        return result
    finally:
        ctx.close()


if __name__ == '__main__':
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(PUBLIC)))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        with sync_playwright() as pw:
            options = {'executable_path': os.environ['CAP_TEST_CHROMIUM']} if os.getenv('CAP_TEST_CHROMIUM') else {}
            chromium = pw.chromium.launch(**options)
            origin = 'http://127.0.0.1:' + str(server.server_port)
            modes = [('en', 390, 'light'), ('hi', 390, 'dark'), ('en', 1280, 'dark'), ('hi', 1280, 'light')]
            results = [case(chromium, origin, *mode) for mode in modes]
            chromium.close()
            REPORT.write_text(json.dumps({'status': 'PASS', 'cases': results}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    finally:
        server.shutdown()
        server.server_close()
        thread.join()
