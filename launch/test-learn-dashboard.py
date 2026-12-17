"""Exercise the packaged short Learn navigation and exact native reader, no live requests."""
import functools
import http.server
import json
import os
import pathlib
import threading

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'release-online' / 'public'


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def case(browser, origin, width, height, locale, theme):
    ctx = browser.new_context(viewport={'width': width, 'height': height},
                              is_mobile=width < 500, has_touch=width < 500,
                              color_scheme=theme, reduced_motion='reduce',
                              service_workers='block', device_scale_factor=1)
    unexpected, errors = [], []

    def guard(r):
        req = r.request
        if req.url == origin + '/api/public-account' and req.post_data_json == {'action': 'refresh'}:
            return r.fulfill(status=503, content_type='application/json',
                             body='{"error":"Public launch disabled"}')
        if req.method not in {'GET', 'HEAD'}:
            unexpected.append(req.method)
            return r.abort()
        if req.url.startswith(origin + '/'):
            return r.continue_()
        return r.abort()

    ctx.route('**/*', guard)
    page = ctx.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(12000)
    prefix = ROOT / ('candidate-learn-dashboard-%s-%s-%s' % (width, locale, theme))

    def ready():
        page.wait_for_function("document.documentElement.dataset.capLaunch==='ready' && !document.querySelector('#academyAccountButton').disabled")

    def shape(mode):
        assert page.locator('#view').get_attribute('data-cap-learn-surface') == mode

    def signature():
        return page.locator('#cap517exam fieldset').evaluate_all("""fields=>fields.map(q=>[q.dataset.questionId,[...q.querySelectorAll('input')].map(x=>x.dataset.canonical),q.querySelector('input:checked')?.dataset.canonical])""")

    def shot(name, full=False):
        page.screenshot(path=str(prefix)+'-'+name+'.png', full_page=full, animations='disabled')

    try:
        # Legacy R02 entry still resolves safely to Learn; the compact pages are separate.
        page.goto(origin+'/?view=education5', wait_until='domcontentloaded', timeout=45000)
        ready()
        if locale == 'hi':
            page.locator('#capLocaleSwitch').click()
        assert page.locator('html').get_attribute('lang') == locale
        shape('dashboard')
        dash = page.locator('#capLearnDashboard')
        first = dash.locator('#capLearnStart')
        assert dash.is_visible() and not page.locator('#cap517-university').is_visible()
        assert 'Protected cultivation' in dash.locator('#capLearnNextTitle').inner_text() or 'संरक्षित खेती' in dash.locator('#capLearnNextTitle').inner_text()
        assert first.get_attribute('data-cap-learn-chapter') == '0-0'
        top = first.bounding_box()
        assert top['y'] >= 0 and top['y']+top['height'] <= height-55 and top['height'] >= 44, top
        geometry = page.evaluate("""()=>({height:document.documentElement.scrollHeight,overflow:document.documentElement.scrollWidth-innerWidth,visible:[...document.querySelectorAll('#view :is(button,a,input,select,summary)')].filter(x=>{if(!x.getClientRects().length||!x.checkVisibility({checkVisibilityCSS:true}))return false;for(let n=x.parentElement;n;n=n.parentElement)if(n.tagName==='DETAILS'&&!n.open&&x.closest('summary')?.parentElement!==n)return false;return true}).length})""")
        assert geometry['height'] <= 3*height and geometry['overflow'] <= 2, geometry
        assert geometry['visible'] <= 24, geometry
        shot('landing', True)

        # Use the existing proposed curriculum spine; paging must remain bounded.
        guided = dash.locator('#capLearnGuided')
        assert guided.get_attribute('open') is None
        guided.locator(':scope > summary').click()
        status=guided.locator('#capLearnGuidedStatus')
        items=guided.locator('[data-cap-guided-key]')
        assert status.get_attribute('data-total')=='55' and items.count()==6
        assert items.first.get_attribute('data-cap-guided-key')=='0-0'
        guided.locator('#capLearnGuidedNext').click()
        assert items.count()==6 and items.first.get_attribute('data-cap-guided-key')=='10-2'
        guided.locator('#capLearnGuidedPrev').click()
        assert items.first.get_attribute('data-cap-guided-key')=='0-0'
        guided.locator('#capLearnGuidedPath').select_option('Scientific')
        assert status.get_attribute('data-total')=='30' and items.count()==6
        assert items.first.get_attribute('data-cap-guided-key')=='0-1'
        shot('guided', True)
        guided.locator('#capLearnGuidedPath').select_option('Commercial grower')
        guided.locator(':scope > summary').click()

        # The full, original catalogue opens on demand, with bilingual query and paging.
        search = dash.locator('#capLearnTopicSearch')
        search.fill('मिट्टी' if locale == 'hi' else 'soil')
        catalogue = dash.locator('.uxc1-catalogue-results')
        assert catalogue.get_attribute('open') is not None
        assert catalogue.locator('.ux56-chapterlist article').count() > 0
        page.locator('#capLearnTopicSearch').fill('')
        assert catalogue.locator('.ux56-chapterlist article').count() == 24
        more = catalogue.locator('button').last
        assert more.is_visible()
        more.click()
        assert catalogue.locator('.ux56-chapterlist article').count() == 48
        search.fill('मिट्टी' if locale=='hi' else 'soil')
        catalogue.locator('.ux56-filter select').nth(0).select_option('1')
        catalogue.locator('.ux56-filter select').nth(1).select_option('Commercial grower')
        kept = (search.input_value(), catalogue.locator('.ux56-filter select').evaluate_all('xs=>xs.map(x=>x.value)'),
                catalogue.locator('.ux56-chapterlist').inner_text())

        # A topic leads to its existing detail and the browser back returns to Learn.
        topic = dash.locator('#capLearnTopics details').nth(1)
        topic.locator('summary').click()
        topic.locator('[data-cap-learn-chapter="1-2"]').click()
        shape('reader')
        assert '?route=%2Flearn%2Flesson&entry=AUX01&item=1-2&lang='+locale in page.url
        assert page.locator('#cap517chapter').input_value() == '1-2'
        assert not dash.is_visible()
        assert page.locator('#cap517lesson').evaluate("e=>e.getClientRects().length>0")
        assert page.locator('#cap517lesson .cap517chapter > h3').evaluate('e=>e===document.activeElement')
        page.go_back(wait_until='domcontentloaded', timeout=45000)
        shape('dashboard')
        restored = (search.input_value(), catalogue.locator('.ux56-filter select').evaluate_all('xs=>xs.map(x=>x.value)'),
                    catalogue.locator('.ux56-chapterlist').inner_text())
        assert restored==kept and catalogue.get_attribute('open') is not None,(restored,kept)
        assert dash.locator('#capLearnStart').get_attribute('data-cap-learn-chapter') == '1-2'
        # Opening a real filtered result closes the existing drawer. The new
        # return control still restores the pre-open query, filters and results.
        catalogue.locator('.ux56-chapterlist article button').first.click()
        shape('reader')
        assert page.locator('#cap517chapter').input_value()=='1-0'
        page.locator('#capLearnBack').click()
        shape('dashboard')
        actual=(search.input_value(),catalogue.locator('.ux56-filter select').evaluate_all('xs=>xs.map(x=>x.value)'),
                catalogue.locator('.ux56-chapterlist').inner_text())
        assert actual==kept and catalogue.get_attribute('open') is not None
        # Search + topic still preserve the simpler raw canonical Start by direct exact navigation.
        page.goto(origin+'/?route=%2Flearn%2Flesson&entry=AUX01&item=0-0&lang='+locale, wait_until='domcontentloaded', timeout=45000)
        ready()
        shape('reader')
        assert page.locator('#cap517chapter').input_value() == '0-0'
        assert page.locator('#cap517language').input_value() == locale
        assert not page.locator('#view > [data-cap-learn-block=other]:visible').count()
        body = page.locator('#cap517lesson article > section[lang='+locale+']')
        assert body.is_visible()
        assert page.locator('#cap517lesson').get_by_text('Scientific reading', exact=False).count() > 0
        if locale == 'hi':
            assert page.locator('#cap517lesson .uxc3-limits').count() == 1
        nav=page.locator('#capLearnBack').bounding_box()
        assert nav['y']>0 and nav['y']+nav['height']<height-55, nav
        shot('reader')

        # Same-tab notes and canonical answers survive returning to dashboard.
        note=page.locator('#cap517note')
        note.fill('SYNTHETIC सीखना')
        page.locator('#cap517mode').select_option('en')
        page.locator('#cap517CheckJump').click()
        page.locator('#cap517exam fieldset').last.locator('input[data-canonical="1"]').check()
        before=signature()
        assert len(before) >= 2
        page.locator('#capLearnBack').click()
        shape('dashboard')
        assert page.locator('#capLearnDashboardTitle').evaluate('e=>document.activeElement===e')
        assert first.get_attribute('data-cap-learn-chapter') == '0-0'
        assert 'Continue in this tab' in first.inner_text() or 'इस टैब में जारी रखें' in first.inner_text()
        assert dash.locator('#capLearnNextCaption').inner_text() == ('Last opened chapter' if locale=='en' else 'पिछला खोला गया अध्याय')
        first.click()
        shape('reader')
        assert note.input_value() == 'SYNTHETIC सीखना'
        assert before == signature()
        assert page.locator('#cap517mode').input_value() == 'en'
        page.locator('#capLearnBack').click()
        more_learning=dash.locator('#capLearnResources')
        more_learning.locator('summary').click()
        more_learning.get_by_role('button',name='Original classroom and advanced modules' if locale=='en' else 'मूल कक्षा और उन्नत विषय').click()
        shape('reference')
        assert page.locator('#cap517progress').is_visible() and page.locator('#cap55111-ch-0').count() == 1
        assert page.evaluate('!CAP_SYNTH_STORAGE.ready && CAP5515.release==="HOLD"')
        assert not unexpected and not errors,(unexpected,errors)
        print(json.dumps({'width':width,'height':height,'locale':locale,'theme':theme,'landing':geometry,'start':top,'noWrites':True}),flush=True)
    finally:
        ctx.close()


if __name__=='__main__':
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(PUBLIC)))
    thread=threading.Thread(target=server.serve_forever,daemon=True)
    thread.start()
    try:
        with sync_playwright() as p:
            opts={'executable_path':os.environ['CAP_TEST_CHROMIUM']} if os.getenv('CAP_TEST_CHROMIUM') else {}
            b=p.chromium.launch(**opts)
            for case_args in ((320,740,'en','light'),(320,740,'hi','dark'),(390,844,'en','dark'),(390,844,'hi','light'),(1440,960,'en','light'),(1440,960,'hi','dark')):
                case(b,'http://127.0.0.1:'+str(server.server_port),*case_args)
            b.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join()
