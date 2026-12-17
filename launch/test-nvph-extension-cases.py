"""Guest-only fixture verifies the fictional, optional, read-only example boundary."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import threading

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DATA = json.loads((ROOT / 'launch/nvph-extension-cases.json').read_text())
PUBLIC = ROOT / 'release-online' / 'public'


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def case(browser, origin, width, theme):
    context=browser.new_context(viewport={'width':width,'height':820},color_scheme=theme,
        is_mobile=width<=500,has_touch=width<=500,service_workers='block')
    denied, refreshes, errors = [], [], []
    def guard(route):
        r=route.request
        if r.url==origin+'/api/public-account' and r.method=='POST' and r.post_data_json=={'action':'refresh'}:
            refreshes.append(r.url)
            return route.fulfill(status=503,content_type='application/json',body='{"error":"Public launch disabled"}')
        if r.url.startswith(origin+'/') and r.method in {'GET','HEAD'}:
            return route.continue_()
        denied.append((r.method,r.url))
        return route.abort()
    context.route('**/*',guard)
    page=context.new_page()
    page.set_default_timeout(20000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    def load(url):
        page.goto(origin+url,wait_until='domcontentloaded',timeout=75000)
        page.wait_for_function("document.documentElement.dataset.capLaunch==='ready' && !document.querySelector('#academyAccountButton')?.disabled",timeout=50000)

    try:
        load('/?route=%2Flearn%2Flesson&entry=AUX01&item=0-4&lang=en')
        expect(page.locator('#cap517chapter')).to_have_value('0-4')
        expect(page.locator('#capLearnSimulatedExample')).to_have_count(0)
        page.locator('#capLearnBack').click()
        page.locator('#capLearnGuided > summary').click()
        page.locator('#capLearnGuidedPath').select_option('beginner')
        page.locator('[data-cap-learn-path-step="0-4"]').click()
        expect(page.locator('#cap517chapter')).to_have_value('0-4')
        guide=page.locator('#capLearnGuideReader')
        example=guide.locator('#capLearnSimulatedExample')
        record=DATA['cases'][0]
        assert guide.get_attribute('open') is None and example.get_attribute('open') is None
        snapshot=page.evaluate("()=>[window.location.href,JSON.stringify({...localStorage}),JSON.stringify({...sessionStorage})]")
        count=len(refreshes)
        guide.locator(':scope > summary').press('Enter')
        example.locator(':scope > summary').press('Enter')
        feedback=example.locator(':scope > details')
        assert feedback.get_attribute('open') is None
        feedback.locator('summary').press('Enter')
        expect(example.get_by_text(DATA['boundary']['en'],exact=True)).to_be_visible()
        expect(example.get_by_text(record['prompt']['en'],exact=True)).to_be_visible()
        expect(feedback.get_by_text(record['check']['en'],exact=True)).to_be_visible()
        assert not example.locator('form, input, textarea, button, a, [contenteditable]').count()
        assert snapshot==page.evaluate("()=>[window.location.href,JSON.stringify({...localStorage}),JSON.stringify({...sessionStorage})]")
        assert len(refreshes)==count
        page.locator('#capLocaleSwitch').click()
        expect(page.locator('#cap517chapter')).to_have_value('0-4')
        if guide.get_attribute('open') is None:
            guide.locator(':scope > summary').click()
        if example.get_attribute('open') is None:
            example.locator(':scope > summary').click()
        if feedback.get_attribute('open') is None:
            feedback.locator('summary').click()
        expect(example.get_by_text(DATA['boundary']['hi'],exact=True)).to_be_visible()
        expect(example.get_by_text(record['prompt']['hi'],exact=True)).to_be_visible()
        expect(feedback.get_by_text(record['check']['hi'],exact=True)).to_be_visible()
        assert page.evaluate("()=>Object.keys(localStorage).every(k=>k==='capsicum-ui-language-v1') && sessionStorage.length===0")
        assert not denied and not errors,(denied,errors)
        return {'width':width,'theme':theme,'languages':['en','hi'],'writes':0,'canonicalDirectNotDecorated':True}
    finally:
        context.close()


def main():
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=PUBLIC))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    executable=os.environ.get('CAP_TEST_CHROMIUM')
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=executable, args=['--no-sandbox'])
            origin=f'http://127.0.0.1:{server.server_port}'
            result=[case(browser,origin,w,t) for w,t in [(320,'dark'),(1024,'light')]]
            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    report=json.dumps({'status':'PASS','profiles':result},indent=2)
    (ROOT/'candidate-nvph-extension-report.json').write_text(report+'\n')
    print(report)


if __name__=='__main__':
    main()
