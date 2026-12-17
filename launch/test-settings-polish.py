"""Settings-only public release browser acceptance; no live accounts or record access."""
import asyncio
from contextlib import contextmanager
import functools
import http.server
import json
import os
from pathlib import Path
import threading
from urllib.parse import urlencode, parse_qs, urlparse
from playwright.async_api import async_playwright

ROOT=Path(__file__).resolve().parents[1]
PUBLIC=ROOT/'release-online/public'
OUT=Path(os.environ.get('CAP_SETTINGS_ARTIFACTS',str(ROOT/'artifacts-settings')))
OUT.mkdir(parents=True,exist_ok=True)

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

@contextmanager
def serve():
    server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(PUBLIC)))
    thread=threading.Thread(target=server.serve_forever,daemon=True)
    thread.start()
    try: yield f'http://127.0.0.1:{server.server_port}'
    finally:
        server.shutdown();server.server_close();thread.join()

async def viewport(browser,sem,origin,width,height,theme,locale):
  async with sem:
    tag=f'{width}-{theme}-{locale}'
    context=await browser.new_context(viewport={'width':width,'height':height},
        device_scale_factor=1,color_scheme=theme,is_mobile=(width<=390),has_touch=(width<=390),
        service_workers='block')
    errors=[]
    refresh=[]
    async def intercept(route):
        uri=urlparse(route.request.url)
        if route.request.url==origin+'/api/public-account':
            refresh.append(route.request.post_data_json)
            assert route.request.post_data_json=={'action':'refresh'},route.request.post_data_json
            assert not (await route.request.all_headers()).get('cookie')
            return await route.fulfill(status=503,content_type='application/json',body='{"error":"Public launch disabled"}')
        if route.request.url.startswith(origin+'/') and route.request.method in ('GET','HEAD'): return await route.continue_()
        return await route.abort()
    await context.route('**/*',intercept)
    page=await context.new_page()
    page.set_default_navigation_timeout(60000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    async def ready():
        await page.wait_for_function("""() => document.documentElement.dataset.capLaunch==='ready'
          && document.querySelector('#academyAccountButton:not(:disabled)')""",timeout=45000)
    def route(view,entry,lang=locale):
        return origin+'/?'+urlencode({'route':view,'entry':entry,'lang':lang})
    def asset(lang):
        return './online/privacy-hi.html' if lang=='hi' else './online/privacy.html'
    def name(en,hi,lang=locale):
        return hi if lang=='hi' else en
    async def appear():
        return await page.evaluate("""() => ['cap518Theme','cap518Reading','ux57Width','ux57Motion']
          .map(k=>document.documentElement.dataset[k])""")
    async def assert_trap(trigger,lang):
        await trigger.click()
        dialog=page.locator('#academyAccountDialog')
        assert await dialog.is_visible()
        assert await dialog.get_by_role('heading',name=name('Your account','आपका खाता',lang)).is_visible()
        assert await dialog.locator('form').is_hidden()
        assert await dialog.locator('#onlineStatus').is_visible()
        close=dialog.locator('.account-close')
        keep=dialog.locator('#uxc1ContinueGuest')
        policy=dialog.locator('#capGuestPrivacyLink')
        assert await policy.get_attribute('href')==asset(lang)
        assert await close.evaluate('(e)=>e===document.activeElement')
        for key,target in [('Shift+Tab',policy),('Tab',close),('Tab',keep),('Tab',policy),('Tab',close)]:
            await page.keyboard.press(key)
            assert await target.evaluate('(e)=>e===document.activeElement'),[tag,key]
        await page.keyboard.press('Escape')
        assert not await dialog.is_visible()
        assert await trigger.evaluate('(e)=>e===document.activeElement')

    try:
        await page.goto(route('/settings','R26'),wait_until='domcontentloaded')
        await ready()
        screen=page.locator('#view.capSettingsScreen')
        assert await screen.is_visible()
        assert await screen.get_by_role('heading',level=1,name=name('Settings','सेटिंग्स'),exact=True).count()==1
        assert await screen.get_by_role('heading',level=2).all_inner_texts()==[
          name('Display and reading','दिखावट और पठन'),
          name('Language','भाषा'),
          name('Account and privacy','खाता और गोपनीयता'),
          name('Related pages','संबंधित पृष्ठ')]
        controls=screen.locator('select')
        assert await controls.count()==4
        for i in range(4):
            assert await controls.nth(i).evaluate('(e)=>e.labels.length===1 && e.getBoundingClientRect().height>=44')
        assert await page.locator('#capSettingsPrivacyLink').get_attribute('href')==asset(locale)
        assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        original=await appear()
        assert original==[theme,'standard','standard','system'],[tag,original]
        assert not await page.evaluate("Object.keys(localStorage).some(k=>k.startsWith('capsicum'))")
        height_before=await page.evaluate('document.documentElement.scrollHeight')
        await page.evaluate('document.fonts.ready.then(()=>true)')
        await page.screenshot(path=str(OUT/(tag+'-settings.png')),full_page=True,animations='disabled')

        # Both reset scopes remain distinct: they do not change the other
        # reading controls, guest data, or language.
        flip='dark' if theme=='light' else 'light'
        await controls.nth(0).select_option(flip)
        await controls.nth(1).select_option('large')
        await controls.nth(2).select_option('focus')
        await controls.nth(3).select_option('reduce')
        assert await appear()==[flip,'large','focus','reduce']
        await screen.get_by_role('button',name=name('Reset theme and text size','थीम और पाठ का आकार रीसेट करें'),exact=True).click()
        assert await appear()==[theme,'standard','focus','reduce']
        await controls.nth(1).select_option('large')
        await screen.get_by_role('button',name=name('Reset reading width and motion','पठन की चौड़ाई और गति रीसेट करें'),exact=True).click()
        assert await appear()==[theme,'large','standard','system']
        await controls.nth(2).select_option('wide')
        assert await appear()==[theme,'large','wide','system']

        next_lang='hi' if locale=='en' else 'en'
        await page.locator('#capLocaleSwitch').click()
        assert await page.locator('html').get_attribute('lang')==next_lang
        assert await screen.get_by_role('heading',level=1,name=name('Settings','सेटिंग्स',next_lang),exact=True).count()==1
        assert await page.locator('#capSettingsPrivacyLink').get_attribute('href')==asset(next_lang)
        assert await appear()==[theme,'large','wide','system']
        assert await page.evaluate("Object.keys(localStorage)")==['capsicum-ui-language-v1']
        assert await page.evaluate("localStorage.getItem('capsicum-ui-language-v1')")==next_lang
        await page.reload(wait_until='domcontentloaded');await ready()
        assert await appear()==[theme,'standard','standard','system']
        assert await page.locator('html').get_attribute('lang')==next_lang
        # Return to the requested locale via a direct link, which does not
        # mutate the stored language preference.
        await page.goto(route('/settings','R26'),wait_until='domcontentloaded')
        await ready()
        assert await page.evaluate("localStorage.getItem('capsicum-ui-language-v1')")==next_lang

        icon=page.locator('#academyAccountButton')
        await assert_trap(icon,locale)
        await icon.click()
        await page.screenshot(path=str(OUT/(tag+'-guest-dialog.png')),full_page=True,animations='disabled')
        path_before=page.url
        await page.locator('#uxc1ContinueGuest').click()
        assert page.url==path_before
        assert await icon.evaluate('(e)=>e===document.activeElement')
        await page.locator('.capSettingsLinks button').click()
        assert parse_qs(urlparse(page.url).query)['entry']==['R27']
        assert await page.locator('#crumb').inner_text()==name('Account & data','खाता और डेटा')
        assert await page.locator('#capPrivacyPageLink').get_attribute('href')==asset(locale)
        await page.screenshot(path=str(OUT/(tag+'-account-data.png')),full_page=True,animations='disabled')
        await assert_trap(page.locator('#publicDataAccount'),locale)
        await page.goto(route('/settings','R26'),wait_until='domcontentloaded')
        await ready()
        assert await screen.is_visible()
        assert await page.locator('#view.capSettingsScreen select').count()==4
        await page.locator('#capLocaleReset').click()
        assert await page.locator('html').get_attribute('lang')=='en'
        assert not await page.evaluate("localStorage.getItem('capsicum-ui-language-v1')")
        assert not errors,errors
        assert len(refresh)>=1
        outcome={'variant':tag,'documentHeight':height_before,'refreshes':len(refresh),'width':width,'status':'PASS'}
        (OUT/(tag+'.json')).write_text(json.dumps(outcome,indent=2)+'\n')
        print(f'PASS Settings {tag}: four retained controls, separate resets, guest-only modal, localized notice; full page {height_before}px',flush=True)
    finally:
        await context.close()

async def main(origin):
    async with async_playwright() as p:
        executable=os.environ.get('CAP_TEST_CHROMIUM')
        flags={'executable_path':executable,'args':['--no-sandbox','--disable-dev-shm-usage']} if executable else {}
        b=await p.chromium.launch(**flags)
        sem=asyncio.Semaphore(1 if os.environ.get("CAP_SETTINGS_SERIAL")=="1" else 2)
        try:
            combos=[(390,844),(1280,890)]
            if os.environ.get('CAP_SETTINGS_QUICK')=='1':
                await viewport(b,sem,origin,390,844,'light','en')
            else:
                outcomes=await asyncio.gather(*(viewport(b,sem,origin,w,h,t,l) for w,h in combos for t in ['light','dark'] for l in ['en','hi']),return_exceptions=True)
                failures=[str(x) for x in outcomes if isinstance(x,Exception)]
                if failures: raise AssertionError('\n'.join(failures))
        finally:
            await b.close()

with serve() as origin:
    asyncio.run(main(origin))
