"""Responsive guest navigation checks on the generated integration package."""
import functools
import http.server
import pathlib
import threading
import time

from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parents[1]
release = root / 'release-online' / 'public'


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


server = http.server.ThreadingHTTPServer(
    ('127.0.0.1', 0), functools.partial(Handler, directory=str(release))
)
origin = f'http://127.0.0.1:{server.server_port}'
thread = threading.Thread(target=server.serve_forever, daemon=True)
thread.start()


def isolate(route):
    request = route.request
    if request.url == origin + '/api/public-account':
        route.fulfill(status=503, content_type='application/json',
                      body='{"error":"Public launch disabled"}')
    elif request.method == 'GET' and request.url.startswith(origin + '/'):
        route.continue_()
    else:
        route.abort()


def above(selector, page, width):
    button = page.locator(selector)
    assert button.is_visible(), (width, selector)
    bounds = button.evaluate("""el => {
      const r=el.getBoundingClientRect(), c=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
      return [r.x,r.y,r.width,r.height,el.contains(c),r.right];
    }""")
    x, y, w, h, unobscured, right = bounds
    assert x >= 0 and y >= 0 and w >= 44 and h >= 44, (width, selector, bounds)
    assert right <= width and unobscured, (width, selector, bounds)
    return y


try:
    with sync_playwright() as driver:
        browser = driver.chromium.launch()
        for width, height in [(320,640), (360,740), (390,844), (768,1024), (1536,960)]:
            for theme in ['light', 'dark']:
                context = browser.new_context(
                    viewport={'width': width, 'height': height}, color_scheme=theme,
                    is_mobile=width <= 850, has_touch=width <= 850, service_workers='block',
                )
                context.route('**/*', isolate)
                page = context.new_page()
                page.add_init_script("""window.__chromeFrames=[];
                  function frame() {
                    const shell=document.querySelector('.shell');
                    const root=document.documentElement;
                    if (root && shell) {
                      const visible=getComputedStyle(shell).visibility==='visible';
                      const toolbar=document.querySelector('.cap550-tools');
                      window.__chromeFrames.push([visible,
                        root.classList.contains('capGuestChrome'),
                        document.querySelector('#academyAccountButton')!==null,
                        toolbar?.lastElementChild?.id==='cap550SettingsButton']);
                    }
                    if (window.__chromeFrames.length<600) requestAnimationFrame(frame);
                  }
                  requestAnimationFrame(frame);""")
                if width == 390 and theme == 'dark':
                    def delayed(route):
                        time.sleep(.6)
                        route.continue_()
                    page.route('**/v5/ux/ux-guest-chrome.js', delayed)
                page.goto(origin+'/', wait_until='domcontentloaded')
                page.wait_for_function("""document.documentElement.classList.contains('capGuestChrome')
                    && document.documentElement.dataset.capLaunch==='ready'
                    && !document.querySelector('#academyAccountButton').disabled""")
                frames = page.evaluate("""() => new Promise(resolve => requestAnimationFrame(
                  () => requestAnimationFrame(() => resolve(window.__chromeFrames))
                ))""")
                assert any(frame[0] for frame in frames)
                assert all(not frame[0] or all(frame[1:]) for frame in frames), (width, theme, frames[:10])
                if width == 390 and theme == 'dark':
                    assert any(not frame[0] for frame in frames), 'Missing delayed startup samples'
                controls = ['#cap550SearchButton', '#capLocaleSwitch',
                            '#academyAccountButton', '#cap550MenuButton']
                ys = [above(selector, page, width) for selector in controls]
                assert max(ys)-min(ys) <= 4, (width, theme, ys)
                assert page.evaluate('document.documentElement.scrollWidth === innerWidth')
                if width <= 850:
                    assert page.locator('.side').bounding_box()['height'] <= 72, (width, theme)
                    assert page.locator('#nav3bottom button:visible').count() == 5
                else:
                    assert page.locator('#nav .ux56-primary button:visible').count() == 5

                page.screenshot(path=str(root/f'candidate-guest-home-{width}-{theme}.png'))
                page.evaluate('scrollTo(0,1100)')
                page.wait_for_function('window.scrollY > 800')
                for selector in controls:
                    above(selector,page,width)
                page.evaluate('scrollTo(0,0)')
                account = page.locator('#academyAccountButton')
                account.click()
                assert page.locator('#uxc1ContinueGuest').is_visible()
                assert page.locator('#academyAccountDialog input[type=email]').is_hidden()
                page.keyboard.press('Escape')
                assert account.evaluate('el => el===document.activeElement')
                more = page.locator('#cap550MenuButton')
                more.click()
                directory = page.locator('#cap550Menu')
                directory.wait_for(state='visible')
                buttons = directory.locator('button[data-go]').evaluate_all('xs=>xs.map(x=>x.dataset.go)')
                assert len(buttons)==len(set(buttons))==27, (width, theme, buttons)
                assert directory.locator('.capGuestMenuGroup[open]').count() >= 1
                assert directory.locator('.capGuestMenuGroup:not([open])').count() >= 1
                assert directory.locator('[data-go=home]').get_attribute('aria-current') == 'page'
                page.screenshot(path=str(root/f'candidate-guest-more-{width}-{theme}.png'))
                page.keyboard.press('Escape')
                assert more.evaluate('el => el===document.activeElement')
                direct = page.locator('#cap550SettingsButton')
                if width <= 450:
                    assert direct.is_hidden()
                    more.click()
                    directory.locator('.capGuestUtilities [data-go=settings]').click()
                else:
                    direct.click()
                assert page.locator('#cap518theme').is_visible()
                page.locator('#cap550SearchButton').click()
                search = page.locator('#v5search')
                search.fill('मिट्टी')
                results = page.locator('#ux57-searchlist button')
                assert results.count() == 10
                more_search = page.locator('#v5searchResults > button').last
                assert more_search.is_visible()
                more_search.click()
                assert results.count() == 20
                page.keyboard.press('Escape')
                assert page.locator('#cap550SearchButton').evaluate('el => el===document.activeElement')
                assert page.evaluate("!CAP_SYNTH_STORAGE.ready && CAP5515.release==='HOLD' && CAP5514.cultivar==='HOLD'")
                print('PASS guest chrome', width, theme, flush=True)
                context.close()
        browser.close()
finally:
    server.shutdown()
    server.server_close()
    thread.join()
