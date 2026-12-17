"""Mobile guest startup against the actual generated page, with local-only services."""
import functools
import http.server
import pathlib
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
SITE = ROOT / 'release-online' / 'public'
document = (SITE / 'index.html').read_bytes()
head_end = document.index(b'<body>', document.index(b'</head>'))
shell_end = document.index(b'<script src="./v5/r2-safety.js"', head_end)
body_gate = threading.Event()
script_gate = threading.Event()


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path != '/?utm_source=slow':
            return super().do_GET()
        # Deliver the real, unmodified document in three pieces, not a mock UI.
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(document)))
        self.end_headers()
        self.wfile.write(document[:head_end])
        self.wfile.flush()
        if not body_gate.wait(45):
            raise TimeoutError('Test did not release the HTML body')
        self.wfile.write(document[head_end:shell_end])
        self.wfile.flush()
        if not script_gate.wait(45):
            raise TimeoutError('Test did not release the scripts')
        self.wfile.write(document[shell_end:])


server = http.server.ThreadingHTTPServer(
    ('127.0.0.1', 0), functools.partial(Handler, directory=str(SITE))
)
thread = threading.Thread(target=server.serve_forever, daemon=True)
origin = 'http://127.0.0.1:' + str(server.server_port)


def mobile(browser, width, theme, js=True):
    context = browser.new_context(
        viewport={'width': width, 'height': 640},
        is_mobile=True, has_touch=True, color_scheme=theme,
        reduced_motion='reduce', java_script_enabled=js, service_workers='block',
    )

    def isolate(route):
        request = route.request
        if request.url == origin + '/api/public-account':
            route.fulfill(status=503, content_type='application/json',
                          body='{"error":"Public launch disabled"}')
        elif request.method == 'GET' and request.url.startswith(origin + '/'):
            route.continue_()
        else:
            route.abort()

    context.route('**/*', isolate)
    return context.new_page()


def assert_recovery_control(page, lang='en'):
    boot = page.locator('#capLaunchBoot')
    boot.wait_for(state='visible')
    assert not page.locator('.shell').is_visible()
    assert not boot.locator('.opening').is_visible()
    assert page.locator('html').get_attribute('lang') == lang
    assert boot.locator(f'#capLaunchStatus [lang={lang}]:visible').count() == 1
    other = 'en' if lang == 'hi' else 'hi'
    assert boot.locator(f'#capLaunchStatus [lang={other}]:visible').count() == 0
    retry = page.get_by_role('link', name='फिर से खोलें' if lang == 'hi' else 'Retry loading', exact=True)
    assert retry.is_visible()
    bounds = retry.bounding_box()
    assert bounds['height'] >= 44 and bounds['width'] >= 44
    assert bounds['x'] >= 0 and bounds['x'] + bounds['width'] <= page.viewport_size['width']
    assert boot.evaluate('el => el.scrollWidth <= el.clientWidth')
    return retry


def assert_restored(page, lang='en'):
    page.wait_for_function("""document.documentElement.dataset.capLaunch === 'ready'
        && !document.querySelector('#academyAccountButton').disabled""")
    assert page.locator('#capLaunchBoot').count() == 0
    assert page.locator('.shell').is_visible()
    assert page.locator('#saveStatus').inner_text() == ('अतिथि उपयोग' if lang == 'hi' else 'Guest access')
    assert page.get_by_text('आपका अध्ययन मार्ग' if lang == 'hi' else 'Your learning journey', exact=True).is_visible()
    assert page.evaluate("""!document.documentElement.hasAttribute('data-cap-boot')
        && !CAP_SYNTH_STORAGE.ready && CAP5515.release==='HOLD' && CAP5514.cultivar==='HOLD'""")


thread.start()
try:
    with sync_playwright() as driver:
        browser = driver.chromium.launch()
        # The timeout previously tried to reveal a nonexistent link and was lost.
        page = mobile(browser, 320, 'dark')
        page.clock.install()
        page.goto(origin + '/?utm_source=slow', wait_until='commit')
        page.wait_for_function('window.CAP_PUBLIC_UI_READY && !document.body')
        page.clock.fast_forward(21000)
        assert page.evaluate('!document.body')
        body_gate.set()
        assert_recovery_control(page)
        assert page.locator('#capLaunchBoot .slow').is_visible()
        assert page.locator('#capLaunchBoot').evaluate(
            'el => getComputedStyle(el).backgroundColor') == 'rgb(0, 0, 0)'
        script_gate.set()
        assert_restored(page)
        print('PASS 320 dark: pre-body timeout, English retry and automatic recovery')
        page.context.close()

        # Block the final script on the first visit. A user tap must actually reload it.
        page = mobile(browser, 390, 'light')
        page.add_init_script("localStorage.setItem('capsicum-ui-language-v1','hi')")
        page.route('**/online/storage.js', lambda route: route.abort(), times=1)
        page.goto(origin + '/', wait_until='domcontentloaded')
        retry = assert_recovery_control(page, 'hi')
        assert page.locator('#capLaunchBoot .failed').is_visible()
        page.keyboard.press('Tab')
        assert retry.evaluate('el => el === document.activeElement')
        page.screenshot(path=str(ROOT / 'candidate-guest-retry-light.png'))
        retry.tap()
        assert_restored(page, 'hi')
        print('PASS 390 light: failed script, Hindi keyboard focus and tap-to-retry')
        page.context.close()

        page = mobile(browser, 360, 'dark', js=False)
        page.goto(origin + '/')
        boot = page.locator('#capLaunchBoot')
        assert 'Enable JavaScript' in boot.inner_text()
        assert 'चालू करें' in boot.inner_text()
        assert 'Opening' not in boot.inner_text()
        assert not page.locator('#capLaunchRetry').is_visible()
        assert not page.locator('.shell').is_visible()
        page.screenshot(path=str(ROOT / 'candidate-guest-noscript-dark.png'))
        print('PASS 360 dark: JavaScript disabled, one clear bilingual instruction')
        browser.close()
finally:
    body_gate.set()
    script_gate.set()
    server.shutdown()
    server.server_close()
    thread.join()
