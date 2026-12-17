"""Guest icon semantics and action hierarchy on the generated app; no new account writes."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


server = ThreadingHTTPServer(('127.0.0.1', 0), partial(
    Handler, directory=str(root / 'release-online' / 'public')
))
server_thread = Thread(target=server.serve_forever, daemon=True)
server_thread.start()
origin = f'http://127.0.0.1:{server.server_port}'


def isolate(route):
    request = route.request
    if request.url == origin + '/api/public-account':
        route.fulfill(status=503, content_type='application/json',
                      body='{"error":"Public launch disabled"}')
    elif request.method == 'GET' and request.url.startswith(origin + '/'):
        route.continue_()
    else:
        route.abort()


def ready(page):
    page.wait_for_function("""document.documentElement.dataset.capLaunch==='ready'
       && !document.querySelector('#academyAccountButton').disabled""")


def svg(locator):
    assert locator.get_attribute('viewBox') == '0 0 24 24'
    assert locator.get_attribute('stroke') == 'currentColor'
    assert locator.get_attribute('aria-hidden') == 'true'
    assert locator.get_attribute('focusable') == 'false'
    return locator.inner_html()


try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for w, h, theme, lang in [(320, 640, 'light', 'en'), (390, 844, 'dark', 'hi'),
                                   (768, 1024, 'light', 'hi'), (1536, 960, 'dark', 'en')]:
            context = browser.new_context(viewport={'width':w,'height':h}, color_scheme=theme,
                                          service_workers='block', is_mobile=w<851, has_touch=w<851)
            context.route('**/*', isolate)
            page = context.new_page()
            errors = []
            page.on('pageerror', lambda err: errors.append(str(err)))
            page.goto(origin+'/', wait_until='domcontentloaded')
            ready(page)
            if lang == 'hi':
                page.locator('#capLocaleSwitch').click()
                page.wait_for_function("document.documentElement.lang==='hi'")
            nav = page.locator('#nav .ux56-primary button' if w > 850 else '#nav3bottom button')
            assert nav.count() == 5
            assert nav.nth(3).inner_text().strip() == ('Clinic' if lang == 'en' else 'पौध स्वास्थ्य')
            search = svg(page.locator('#cap550SearchButton svg'))
            clinic = svg(nav.nth(3).locator('svg'))
            assert search != clinic and 'circle' not in clinic
            assert nav.nth(3).bounding_box()['height'] >= 44
            page.locator('#cap550MenuButton').click()
            directory = page.locator('#cap550Menu')
            assert directory.locator('button[data-go]').count() == 27
            data_link = directory.locator('button[data-go=cloud]')
            assert 'Account & data' in data_link.inner_text() or 'खाता' in data_link.inner_text()
            data_glyph = svg(data_link.locator('svg'))
            assert data_glyph != clinic and 'm-3-3 3 3 3-3' not in data_glyph
            page.screenshot(path=str(root / f'candidate-action-icons-menu-{w}-{lang}.png'))
            page.keyboard.press('Escape')
            assert page.locator('#cap550MenuButton').evaluate('el=>el===document.activeElement')

            page.goto(origin+'/?route=%2Flearn%2Flesson&entry=AUX01&item=0-0&lang='+lang,
                      wait_until='domcontentloaded')
            ready(page)
            jump = page.locator('#cap517CheckJump')
            jump.wait_for(state='visible')
            # No visible labels replaced by icons, no non-allowlisted SVG injection.
            assert jump.inner_text().strip() == ('Try the chapter check' if lang=='en' else 'अध्याय का छोटा अभ्यास करें')
            assert 'capActionGlyph' in jump.locator('svg').get_attribute('class')
            glyph = svg(jump.locator('svg'))
            assert 'rect' in glyph
            assert page.evaluate("""CAP_GUEST_ACTION_ICON('__proto__')==='' &&
                ['read','outline','practice','note','prev','next','retry','check'].every(
                k=>CAP_GUEST_ACTION_ICON(k).includes('aria-hidden="true"'))""")
            assert jump.bounding_box()['height'] >= 44
            jump.scroll_into_view_if_needed()
            page.screenshot(path=str(root / f'candidate-action-icons-reader-{w}-{lang}.png'))
            jump.click()
            page.wait_for_function("document.activeElement?.matches('#cap517exam fieldset')")
            discard = page.locator('#cap517discardPractice')
            submit = page.locator('#cap517exam button[onclick="cap517Submit()"]')
            assert discard.is_visible() and submit.is_visible()
            assert discard.evaluate('el=>getComputedStyle(el).backgroundColor') != submit.evaluate('el=>getComputedStyle(el).backgroundColor')
            assert discard.bounding_box()['height'] >= 44
            assert page.evaluate("!CAP_SYNTH_STORAGE.ready && CAP5515.release==='HOLD' && CAP5514.cultivar==='HOLD'")
            assert not errors, errors
            print('PASS guest SVG + chapter actions',w,theme,lang,flush=True)
            context.close()
        browser.close()
finally:
    server.shutdown()
    server.server_close()
    server_thread.join()
