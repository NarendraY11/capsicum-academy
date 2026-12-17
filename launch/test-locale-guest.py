"""Capsicum Academy guest-localization acceptance using an isolated release directory."""
import functools
import http.server
import json
import os
from pathlib import Path
import threading
from urllib.parse import urlencode, urlparse, parse_qs
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
PUBLIC=ROOT/'release-online/public'
ROUTES=json.loads((ROOT/'v5/ux/routes.json').read_text())
DESTINATIONS=[r for r in ROUTES if r['id'].startswith('R')]
assert len(DESTINATIONS)==27

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(PUBLIC)))
origin=f'http://127.0.0.1:{server.server_port}'
thread=threading.Thread(target=server.serve_forever,daemon=True)
thread.start()

def route_query(row,language):
    return origin+'/?'+urlencode({'route':row['path'],'entry':row['id'],'lang':language})
def guarded_context(browser,width):
    context=browser.new_context(viewport={'width':width,'height':844})
    def intercept(route):
        if route.request.url==origin+'/api/public-account':
            assert route.request.post_data_json=={'action':'refresh'}
            route.fulfill(status=503,content_type='application/json',body='{"error":"Public launch disabled"}')
        elif route.request.url.startswith(origin+'/'): route.continue_()
        else: route.abort()
    context.route('**/*',intercept)
    return context
def ready(page):
    page.wait_for_function("document.documentElement.dataset.capLaunch==='ready' && !document.querySelector('#academyAccountButton')?.disabled")
    assert page.locator('#capLocaleSwitch').count()==1
def locale(page,language):
    assert page.locator('html').get_attribute('lang')==language
    assert page.evaluate('CAP_LOCALE.get()')==language

def assert_tab_loop(page,trigger):
    trigger.click()
    close=page.locator('#academyAccountDialog .account-close')
    continue_guest=page.locator('#uxc1ContinueGuest')
    privacy=page.locator('#capGuestPrivacyLink')
    for key,expected in [('Shift+Tab',privacy),('Tab',close),('Tab',continue_guest),('Tab',privacy),('Tab',close)]:
        page.keyboard.press(key)
        assert expected.evaluate('(el)=>document.activeElement===el'),key
    page.keyboard.press('Escape')
    assert not page.locator('#academyAccountDialog').is_visible()
    assert trigger.evaluate('(el)=>document.activeElement===el')

try:
    with sync_playwright() as p:
        override=os.environ.get('CAP_TEST_CHROMIUM')
        b=p.chromium.launch(**({'executable_path':override,'args':['--no-sandbox','--disable-dev-shm-usage']} if override else {}))
        c=guarded_context(b,390)
        page=c.new_page()
        errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(origin+'/',wait_until='domcontentloaded')
        ready(page)
        locale(page,'en')
        switch=page.locator('#capLocaleSwitch')
        switch.focus()
        switch.press('Enter')
        locale(page,'hi')
        assert switch.evaluate('(e)=>document.activeElement===e')
        assert switch.get_attribute('aria-label')=='अंग्रेज़ी में बदलें'
        assert page.evaluate("localStorage.getItem('capsicum-ui-language-v1')")=='hi'
        assert page.locator('.ux56-primary .ux56-nav').all_text_contents()==['घर','अध्ययन','खेत','पौध स्वास्थ्य','व्यवसाय']
        page.reload(wait_until='domcontentloaded')
        ready(page)
        locale(page,'hi')
        account=page.locator('#academyAccountButton')
        assert_tab_loop(page,account)
        account.click()
        info=page.locator('#uxc1GuestInfo')
        assert info.is_visible() and 'पंजीकरण, लॉगिन और ऑनलाइन सहेजना उपलब्ध नहीं' in info.inner_text()
        assert page.locator('#academyAccountDialog form').is_hidden()
        with c.expect_page() as p_notice: page.locator('#capGuestPrivacyLink').click()
        notice=p_notice.value
        notice.wait_for_load_state('domcontentloaded')
        assert notice.url.endswith('/online/privacy-hi.html')
        assert notice.locator('html').get_attribute('lang')=='hi'
        assert notice.locator('form,input,script,iframe').count()==0
        assert 'संचालक की मंज़ूरी अभी बाकी है' in notice.locator('main').inner_text()
        notice.close()
        page.keyboard.press('Escape')
        assert not page.locator('#academyAccountDialog').is_visible()
        assert account.evaluate('(e)=>document.activeElement===e')
        page.goto(route_query(DESTINATIONS[0],'en'),wait_until='domcontentloaded')
        ready(page)
        locale(page,'en')
        assert page.evaluate("localStorage.getItem('capsicum-ui-language-v1')")=='hi'
        assert_tab_loop(page,page.locator('#academyAccountButton'))
        page.goto(route_query(DESTINATIONS[-1],'en'),wait_until='domcontentloaded')
        ready(page)
        assert_tab_loop(page,page.locator('#publicDataAccount'))
        page.goto(route_query(DESTINATIONS[0],'bi'),wait_until='domcontentloaded')
        ready(page)
        locale(page,'hi')
        page.goto(route_query(DESTINATIONS[-1],'hi'),wait_until='domcontentloaded')
        ready(page)
        account_page=page.locator('#publicDataAccount')
        assert_tab_loop(page,account_page)
        area=next(r for r in DESTINATIONS if r['id']=='R16')
        page.goto(route_query(area,'en'),wait_until='domcontentloaded')
        ready(page)
        locale(page,'en')
        assert page.get_by_role('heading',name='06 / Area converter',exact=True).is_visible()
        acres=page.get_by_role('spinbutton',name='Acres',exact=True)
        assert acres.get_attribute('id')=='acre'
        acres.fill('1')
        result=page.locator('#areas')
        prior=result.inner_text()
        assert '4,046.86 m²' in prior and 'hectares' in prior
        assert result.get_attribute('lang')=='en'
        page.locator('#capLocaleSwitch').click()
        locale(page,'hi')
        assert page.get_by_role('heading',name='06 / क्षेत्रफल रूपांतरण',exact=True).is_visible()
        hindi=page.get_by_role('spinbutton',name='एकड़',exact=True)
        assert hindi.get_attribute('id')=='acre' and hindi.input_value()=='1'
        assert hindi.locator('..').inner_text().strip()=='एकड़'
        assert result.inner_text()==prior
        assert page.get_by_text('बीघा का माप जगह के अनुसार बदलता है।',exact=False).is_visible()
        calculator_titles=(
            ('01 / Air VPD','01 / वायु का वाष्प दाब घाटा (VPD)'),
            ('02 / Plant population','02 / पौधों की अनुमानित संख्या'),
            ('03 / Irrigation volume','03 / सिंचाई जल की मात्रा'),
            ('04 / Drip uniformity','04 / ड्रिप सिंचाई की एकरूपता'),
            ('05 / Crop economics','05 / फसल का अनुमानित हिसाब'),
        )
        calculator_fields=(
            ('temp','Air temperature °C','हवा का तापमान °C'),
            ('rh','Relative humidity %','सापेक्ष आर्द्रता %'),
            ('area','Covered area m²','ढका क्षेत्रफल m²'),
            ('use','Effective planted area %','रोपाई में इस्तेमाल होने वाला क्षेत्र %'),
            ('row','Row spacing cm','पंक्तियों की दूरी cm'),
            ('space','Plant spacing cm','पौधों की दूरी cm'),
            ('plants','Plants','पौधों की संख्या'),
            ('emit','Emitters per plant','प्रति पौधा ड्रिपर'),
            ('flow','Actual flow L/hour','वास्तविक प्रवाह L/hour'),
            ('mins','Minutes per pulse','एक बार की सिंचाई (मिनट)'),
            ('pulses','Pulses per day','प्रतिदिन सिंचाई चक्र'),
            ('bizarea','Covered area m²','ढका क्षेत्रफल m²'),
            ('yield','Gross yield kg/m²','कुल उपज kg/m²'),
            ('loss','Rejected / unsold %','अस्वीकृत या नहीं बिकी उपज %'),
            ('price','Net realized ₹/kg','शुद्ध प्राप्त भाव ₹/kg'),
            ('cost','Total allocated crop cost ₹','फसल के हिस्से की कुल लागत ₹'),
            ('duInput','Volumes in mL, comma separated','पानी की मात्रा mL में, अल्पविराम से अलग करें'),
        )
        def check_calculator_labels(mode):
            for names in calculator_titles:
                assert page.get_by_role('heading',name=names[mode],exact=True).is_visible()
            for field_id,en,hi in calculator_fields:
                name=(en,hi)[mode]
                control=page.locator('#'+field_id)
                assert control.and_(page.get_by_label(name,exact=True)).is_visible()
                assert control.locator('..').inner_text().strip()==name
            for field_id in ('vpd','pop','water','du','biz','areas'):
                assert page.locator('#'+field_id).get_attribute('lang')=='en'
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
        check_calculator_labels(1)
        page.locator('#capLocaleSwitch').click()
        locale(page,'en')
        check_calculator_labels(0)
        assert acres.input_value()=='1' and result.inner_text()==prior

        farm=next(r for r in DESTINATIONS if r['id']=='R11')
        page.goto(route_query(farm,'en'),wait_until='domcontentloaded')
        ready(page)
        locale(page,'en')
        farm_fields=(
            ('v5area','Covered area m²','ढका क्षेत्रफल m²'),
            ('v5target','Target tonnes','उपज लक्ष्य (टन)'),
            ('v5recovery','Accepted recovery %','स्वीकृत उपज %'),
            ('v5marketable','Target is accepted rather than gross','लक्ष्य स्वीकृत उपज का है, कुल कटाई का नहीं'),
        )
        def check_farm_labels(mode):
            for field_id,en,hi in farm_fields:
                name=(en,hi)[mode]
                control=page.locator('#'+field_id)
                assert control.and_(page.get_by_label(name,exact=True)).is_visible()
                assert control.locator('..').inner_text().strip()==name
        check_farm_labels(0)
        page.locator('#v5area').fill('4000')
        before=page.locator('#v5marketable').is_checked()
        page.locator('#capLocaleSwitch').click()
        locale(page,'hi')
        check_farm_labels(1)
        assert page.locator('#v5area').input_value()=='4000'
        assert page.locator('#v5marketable').is_checked()==before
        assert not page.evaluate('CAP_SYNTH_STORAGE.ready')
        print('PASS 6 calculator cards, native EN/HI input names, unchanged numeric result and Farm planning fields',flush=True)
        settings=next(r for r in DESTINATIONS if r['id']=='R26')
        page.goto(route_query(settings,'hi'),wait_until='domcontentloaded')
        ready(page)
        page.locator('#capLocaleReset').click()
        locale(page,'en')
        assert page.evaluate("localStorage.getItem('capsicum-ui-language-v1')") is None
        assert parse_qs(urlparse(page.url).query).get('lang')==['en']

        # Explicit old links deliberately ask to compare originals. Only this
        # lesson view keeps two panes, and one header tap leaves compare.
        lesson=next(r for r in ROUTES if r['id']=='AUX01')
        path=origin+'/?'+urlencode({'route':lesson['path'],'entry':'AUX01','item':'0-4','lang':'bi'})
        page.goto(path,wait_until='domcontentloaded')
        ready(page)
        locale(page,'en')
        text_en=page.locator('#cap517lesson > article > section[lang="en"], #cap517lesson > article > .ux56-parallel > section[lang="en"]')
        text_hi=page.locator('#cap517lesson > article > section[lang="hi"], #cap517lesson > article > .ux56-parallel > section[lang="hi"]')
        assert text_en.is_visible() and text_hi.is_visible()
        note=page.locator('#cap517note')
        note.fill('fixture note, preserve while switching')
        page.locator('#capLocaleSwitch').click()
        locale(page,'hi')
        assert text_en.count()==0 and text_hi.is_visible()
        assert note.input_value()=='fixture note, preserve while switching'
        q=parse_qs(urlparse(page.url).query)
        assert q.get('lang')==['hi'] and q.get('item')==['0-4']
        # Clear the synthetic draft before navigation; don't waive beforeunload.
        note.clear()
        assert not errors,errors
        print('PASS toggle, keyboard focus, reload, canonical and legacy locale, Hindi privacy, guest modal return and reset',flush=True)
        results={}
        for language in ('en','hi'):
            for row in DESTINATIONS:
                page.goto(route_query(row,language),wait_until='domcontentloaded')
                ready(page)
                locale(page,language)
                title=page.locator('#crumb').inner_text().strip()
                assert title, row
                results.setdefault(row['id'],{})[language]=title
                assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2'),page.url
        assert all(v['en']!=v['hi'] for v in results.values()),results
        assert not errors,errors
        print('PASS 54 route-title locale/overflow assertions; content itself may include labelled fallback',flush=True)
        b.close()
finally:
    server.shutdown()
    server.server_close()
    thread.join()
