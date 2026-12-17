"""Additive Master planning pilot: test real canonical controls with guest-only fixtures."""
import functools
import http.server
import json
import os
import pathlib
import threading
from urllib.parse import parse_qs, urlparse

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'release-online' / 'public'
META = json.loads((ROOT / 'launch/curriculum-overlay.json').read_text())
PATHS = {p['id']: p for p in META['paths']}
R1 = {'grower': 'Commercial grower', 'science': 'Scientific'}


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass


def case(browser, origin, width, height, locale, theme):
    context = browser.new_context(viewport={'width': width, 'height': height},
                                  is_mobile=width <= 500, has_touch=width <= 500,
                                  color_scheme=theme, reduced_motion='reduce',
                                  service_workers='block', device_scale_factor=1)
    writes, errors = [], []

    def guard(route):
        r = route.request
        if r.url == origin + '/api/public-account' and r.post_data_json == {'action': 'refresh'}:
            return route.fulfill(status=503, content_type='application/json',
                                 body='{"error":"Public launch disabled"}')
        if not r.url.startswith(origin+'/') or r.method not in {'GET','HEAD'}:
            writes.append(r.method)
            return route.abort()
        return route.continue_()

    context.route('**/*', guard)
    pg = context.new_page()
    pg.set_default_timeout(15000)
    pg.on('pageerror', lambda e: errors.append(str(e)))
    paths = pg.locator('#capLearnGuided')
    select = paths.locator('#capLearnGuidedPath')
    detail = paths.locator('#capLearnPathDetail')
    choose = detail.locator('#capLearnGuideNext')
    drawer = paths.locator(':scope > summary')
    back = pg.locator('#capLearnBack')
    first = pg.locator('#capLearnStart')
    cue = pg.locator('#capLearnGuideReader')
    survey = {}

    def open_paths():
        if paths.get_attribute('open') is None:
            drawer.click()
        assert paths.get_attribute('open') is not None

    def open_highlight(key):
        if key not in R1:
            return
        extra=paths.locator('#capLearnGuidedHighlight')
        if extra.get_attribute('open') is None:
            extra.locator('summary').click()
        assert extra.get_attribute('open') is not None

    def native(ch):
        query = parse_qs(urlparse(pg.url).query)
        assert query.get('route')==['/learn/lesson'] and query.get('entry')==['AUX01'], query
        assert query.get('item')==[ch] and query.get('lang')==[locale], query
        assert pg.locator('#cap517chapter').input_value()==ch
        pg.locator('#cap517lesson article > h3').wait_for()
        assert pg.locator('#cap517lesson article > h3').evaluate('e=>e===document.activeElement')
        assert cue.is_visible()

    def step_button(ch):
        return detail.locator('[data-cap-learn-path-step="'+ch+'"]')

    def snapshot(k):
        pg.screenshot(path=str(ROOT / ('candidate-study-paths-%s-%s-%s-%s.png' % (width,locale,theme,k))),
                      animations='disabled')

    try:
        pg.goto(origin+'/?view=education5',wait_until='domcontentloaded',timeout=60000)
        pg.wait_for_function("document.documentElement.dataset.capLaunch==='ready'&&document.querySelector('#academyAccountButton')&&!document.querySelector('#academyAccountButton').disabled",timeout=45000)
        if locale=='hi':
            pg.locator('#capLocaleSwitch').click()
        assert pg.locator('html').get_attribute('lang')==locale
        assert paths.is_visible() and paths.get_attribute('open') is None
        geometry=pg.evaluate("""()=>({page:document.documentElement.scrollHeight,
            extra:document.documentElement.scrollWidth-innerWidth,
            first:Math.round(document.querySelector('#capLearnStart').getBoundingClientRect().y)})""")
        assert geometry['extra']<=2 and geometry['page']<=height*3 and 0<geometry['first']<height-100,geometry
        assert pg.locator('#capLearnTopicSearch').is_visible()
        open_paths()
        assert paths.locator('select').count()==1
        assert select.evaluate("e=>[...e.options].map(o=>o.value)")==list(R1.values())+[k for k in PATHS if k not in R1]
        total=paths.locator('#capLearnGuidedStatus')
        original=paths.locator('#capLearnGuidedItems [data-cap-guided-key]')
        assert total.get_attribute('data-total')=='55' and original.count()==6
        assert original.first.get_attribute('data-cap-guided-key')=='0-0'
        paths.locator('#capLearnGuidedNext').click()
        assert original.count()==6 and original.first.get_attribute('data-cap-guided-key')=='10-2'
        open_highlight('grower')
        assert paths.locator('#capLearnGuideBoundary').evaluate('e=>e.lang')==locale
        selected=PATHS['grower']['steps'][0]['id']
        step_button(selected).click()
        native(selected)
        back.click();open_paths()
        assert select.input_value()=='Commercial grower'
        assert original.count()==6 and original.first.get_attribute('data-cap-guided-key')=='10-2'
        paths.locator('#capLearnGuidedPrev').click()
        assert original.first.get_attribute('data-cap-guided-key')=='0-0'
        select.select_option('Scientific')
        assert total.get_attribute('data-total')=='30' and original.count()==6

        # All seven menus render real verified native resources, while progress
        # remains ordinal suggestion only; the selected alternate opens without a gate.
        for key,p in PATHS.items():
            select.select_option(R1.get(key,key))
            open_highlight(key)
            assert total.is_visible() == (key in R1)
            if key in R1:
                assert total.get_attribute('data-total')==('55' if key=='grower' else '30')
                assert original.count()==6
            expected=[s['id'] for s in p['steps']]
            assert detail.locator('[data-cap-learn-path-step]').evaluate_all("xs=>xs.map(x=>x.dataset.capLearnPathStep)")==expected
            assert detail.locator('h3').inner_text()==p['title'][locale]
            if key in ['independent','seasonal']:
                assert choose.count()==0
            else:
                assert choose.get_attribute('data-cap-learn-path-action')==expected[0]
            if width==390 or key in ['science','independent','seasonal']:
                step_button(expected[-1]).click()
                native(expected[-1])
                assert pg.locator('#cap517lesson .ux56-readerbar').count()==1
                assert pg.locator('#cap517lesson article > section[lang="'+locale+'"]').is_visible()
                back.click()
                open_paths()
                assert select.input_value()==R1.get(key,key)
            survey[key]=len(expected)
        select.select_option('beginner')
        assert choose.get_attribute('data-cap-learn-path-action')=='0-0'
        snapshot('dashboard')
        choose.click()
        native('0-0')
        assert pg.locator('#capLearnGuideReaderNext').get_attribute('data-cap-learn-path-action')=='0-4'
        snapshot('reader')

        # Native quick check uses the existing scoring and adds a separate
        # guided next link without saving or reclassifying competence.
        pg.locator('#cap517CheckJump').click()
        pg.locator('#cap517exam fieldset').first.locator('input[data-canonical="1"]').check()
        pg.locator('#cap517exam button[onclick="cap517Submit()"]').click()
        assert '0 / 1' in pg.locator('#cap517Result').inner_text()
        pg.locator('#capLearnGuideResultNext').click()
        native('0-4')
        optional=pg.locator('#capLearnGuideReaderNext')
        assert optional.get_attribute('data-cap-learn-path-action')=='0-1'
        optional.click()
        native('0-1')
        assert pg.locator('#capLearnGuideReaderNext').get_attribute('data-cap-learn-path-action')=='0-2'
        back.click();open_paths()
        assert choose.get_attribute('data-cap-learn-path-action')=='0-1'

        # Separate latest independent view from the explicitly continued guide.
        select.select_option('independent')
        step_button('12-1').click()
        native('12-1')
        assert pg.locator('#capLearnGuideReaderNext').count()==0
        back.click();open_paths();select.select_option('beginner')
        assert first.get_attribute('data-cap-learn-chapter')=='12-1'
        assert pg.locator('#capLearnNextCaption').inner_text()==('Last opened chapter' if locale=='en' else 'पिछला खोला गया अध्याय')
        assert choose.get_attribute('data-cap-learn-path-action')=='0-1'
        assert pg.locator('#capLearnTopicSearch').is_visible()
        assert not errors and not writes,(errors,writes)
        assert pg.evaluate('!CAP_SYNTH_STORAGE.ready&&CAP5515.release==="HOLD"')
        print(json.dumps({'width':width,'locale':locale,'theme':theme,'paths':survey,
                          'compactDashboard':geometry,'independentResume':'12-1','guidedNext':'0-1',
                          'unexpectedWrites':writes}),flush=True)
    finally:
        context.close()


if __name__=='__main__':
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(PUBLIC)))
    th=threading.Thread(target=server.serve_forever,daemon=True);th.start()
    try:
        with sync_playwright() as p:
            chromium=os.getenv('CAP_TEST_CHROMIUM')
            b=p.chromium.launch(**({'executable_path':chromium} if chromium else {}))
            for args in [(390,844,'en','light'),(320,740,'hi','dark')]:
                case(b,f'http://127.0.0.1:{server.server_port}',*args)
            b.close()
    finally:
        server.shutdown();server.server_close();th.join()
