"""Scoped keyboard, bilingual guidance, and guest-revision tests on the released app."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'release-online' / 'public'


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def exercise(browser, origin, width, height, locale, theme):
    ctx = browser.new_context(viewport={'width':width, 'height':height},
                              is_mobile=width<850, has_touch=width<850,
                              color_scheme=theme, reduced_motion='reduce',
                              device_scale_factor=1, service_workers='block')
    writes, errors = [], []

    def isolate(route):
        req = route.request
        if req.url == origin + '/api/public-account' and req.post_data_json == {'action':'refresh'}:
            return route.fulfill(status=503, content_type='application/json',
                                 body='{"error":"Public launch disabled"}')
        if req.method not in ('GET','HEAD'):
            writes.append((req.method, req.url))
            return route.abort()
        if req.url.startswith(origin + '/'):
            return route.continue_()
        return route.abort()

    ctx.route('**/*', isolate)
    page = ctx.new_page()
    page.set_default_timeout(15000)
    page.on('pageerror', lambda err:errors.append(str(err)))

    def ready():
        page.wait_for_function("""document.documentElement.dataset.capLaunch==='ready'
            && !document.querySelector('#academyAccountButton').disabled""")

    def lesson(chapter):
        page.goto(origin+'/?route=%2Flearn%2Flesson&entry=AUX01&item='+chapter+'&lang='+locale,
                  wait_until='domcontentloaded')
        ready()
        assert page.locator('#cap517chapter').input_value() == chapter

    def proof(suffix):
        return page.screenshot(path=str(ROOT/f'candidate-learner-flow-{width}-{locale}-{theme}-{suffix}.png'),
                               animations='disabled')

    try:
        page.goto(origin+'/?view=education5',wait_until='domcontentloaded')
        ready()
        if locale == 'hi':
            page.locator('#capLocaleSwitch').click()
            page.wait_for_function("document.documentElement.lang==='hi'")
        phrase = 'मिट्टी' if locale=='hi' else 'soil'
        q=page.locator('#capLearnTopicSearch')
        q.fill(phrase)
        opening = page.locator('article[data-cap-learner-result] > button').first
        key = opening.locator('..').get_attribute('data-cap-learner-result')
        assert key
        # Use a real Enter event, not scripted dispatch; row focus and query must survive.
        opening.focus()
        page.keyboard.press('Enter')
        assert page.locator('#view').get_attribute('data-cap-learn-surface') == 'reader'
        back=page.locator('#capLearnBack')
        back.focus()
        page.keyboard.press('Enter')
        assert page.locator('#view').get_attribute('data-cap-learn-surface') == 'dashboard'
        page.wait_for_function("""key => document.activeElement?.closest(
          'article[data-cap-learner-result]')?.dataset.capLearnerResult===key""",arg=key)
        assert q.input_value()==phrase
        assert page.evaluate("""() => {
            const e=document.activeElement,r=e.getBoundingClientRect(),
                  peer=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
            return r.top>=0 && r.bottom<=innerHeight && !!peer && e.contains(peer);
        }""")
        proof('keyboard-restored')

        lesson('0-2')
        cue=page.locator('#capLearnReaderCue')
        assert cue.get_attribute('data-cap-learner-objective')=='0-2'
        assert cue.get_attribute('lang')==locale
        assert ('water vapour' if locale=='en' else 'जलवाष्प') in cue.inner_text()
        prior=cue.locator('button[data-cap-learner-prior="0-1"]')
        assert prior.is_visible() and prior.bounding_box()['height']>=44
        cue.scroll_into_view_if_needed()
        initial=proof('first-usable')
        page.wait_for_timeout(10000)
        stable=proof('ten-seconds')
        assert initial==stable, (width,locale,theme,'Reader picture changed')
        prior.click()
        assert page.locator('#cap517chapter').input_value()=='0-1'
        assert 'item=0-1' in page.url
        assert page.locator('#cap517lesson .cap517chapter>h3').evaluate('el=>el===document.activeElement')
        assert cue.get_attribute('data-cap-learner-objective')=='0-1'
        assert cue.locator('[data-cap-learner-prior]').count()==0

        lesson('0-0')
        page.locator('#cap517CheckJump').click()
        page.locator('#cap517exam input[data-canonical="1"]').first.check()
        page.locator('#cap517exam button[onclick="cap517Submit()"]').click()
        assert '0 / 1' in page.locator('#cap517Result').inner_text()
        assert page.locator('#cap517exam .cap517-feedback').count()==1
        info=page.locator('details:has(> #cap517revision) > summary')
        info.click()
        queue=page.locator('#cap517revision')
        copy=queue.inner_text()
        assert 'Start a chapter assessment first' not in copy
        assert ('unavailable to guests' if locale=='en' else 'अतिथि के लिए उपलब्ध नहीं') in copy
        assert queue.locator('p').get_attribute('lang')==locale
        info.scroll_into_view_if_needed()
        proof('guest-review')
        page.locator('#capLearnBack').click()
        assert page.locator('#capLearnDashboardTitle').evaluate('el=>el===document.activeElement')
        assert page.evaluate("""document.documentElement.scrollWidth<=innerWidth+2
          && !CAP_SYNTH_STORAGE.ready && CAP5515.release==='HOLD' && CAP5514.cultivar==='HOLD'""")
        assert not writes and not errors,(writes,errors)
        print('PASS learner flow', width, locale, theme, 'first usable = ten seconds',flush=True)
    finally:
        ctx.close()


if __name__=='__main__':
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler,directory=str(PUBLIC)))
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        with sync_playwright() as p:
            opts={'executable_path':os.environ['CAP_TEST_CHROMIUM']} if os.getenv('CAP_TEST_CHROMIUM') else {}
            browser=p.chromium.launch(**opts)
            for args in ((320,740,'en','light'),(390,844,'hi','dark'),(768,1024,'hi','light'),(1440,960,'en','dark')):
                exercise(browser, f'http://127.0.0.1:{server.server_port}', *args)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join()
