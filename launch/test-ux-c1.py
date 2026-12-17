"""C1 generated public presentation, synthetic guest only. No external network."""
import functools,http.server,threading,pathlib,json
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(root/'release-online/public')))
th=threading.Thread(target=srv.serve_forever,daemon=True);th.start()
origin='http://127.0.0.1:'+str(srv.server_port)
report=[]
def open_settings(page):
 direct=page.locator('#cap550SettingsButton')
 if direct.is_visible():
  direct.click()
  return
 page.locator('#cap550MenuButton').click()
 page.locator('#cap550Menu .capGuestUtilities [data-go=settings]').click()

try:
 with sync_playwright() as p:
  browser=p.chromium.launch()
  for width,height in [(320,740),(768,1024),(1536,960)]:
   for theme in ['light','dark']:
    ctx=browser.new_context(viewport={'width':width,'height':height},color_scheme=theme,reduced_motion='reduce',service_workers='block')
    def route(r):
     if r.request.url==origin+'/api/public-account':r.fulfill(status=503,content_type='application/json',body='{"error":"Public launch disabled"}')
     elif r.request.url.startswith(origin+'/'):r.continue_()
     else:r.abort()
    ctx.route('**/*',route)
    page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(origin+'/',wait_until='domcontentloaded')
    page.wait_for_function("document.documentElement.dataset.capLaunch==='ready' && !document.querySelector('#academyAccountButton').disabled")
    def go(view):
     page.evaluate('(v)=>{go(v);window.scrollTo(0,0)}',view)
     page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
     assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2'),view
    for view in ['home','education5','farm5','atlas','dpr','plan','tools','pesticides','equipment','settings','cloud']:
     go(view)
     assert not page.locator('#view .ux56-heading').filter(has_text='Page shortcuts').count(),view
     assert not page.locator('#view details.ux58-page-tools[open]').count(),view
     page.screenshot(path=str(root/f'candidate-uxc1-{width}-{theme}-{view}.png'),animations='disabled')
    go('home')
    assert page.locator('#uxc1ScenarioNotice').is_visible()
    page.get_by_role('button',name='Understand the basics',exact=False).click()
    assert page.locator('#cap517chapter').input_value()=='0-0'
    go('education5')
    wrap=page.locator('.ux56-learning')
    search=wrap.locator('input[type=search]')
    assert search.is_visible()
    scope=page.locator('#uxc1CurriculumScope')
    drawer=wrap.locator('details.uxc1-catalogue-results')
    assert not drawer.evaluate('(e)=>e.open')
    relocated=page.locator('#capLearnDashboard').is_visible()
    if relocated: drawer.locator(':scope > summary').click()
    assert scope.is_visible()
    assert '598' in scope.inner_text()
    if relocated: drawer.locator(':scope > summary').click()
    assert not drawer.evaluate('(e)=>e.open')
    search.fill('zzzz-no-such-topic-1234')
    assert wrap.get_by_text('No topics found.',exact=False).is_visible()
    wrap.get_by_role('button',name='Clear filters / फ़िल्टर हटाएँ').click()
    assert wrap.locator('.ux56-chapter').count()==24
    wrap.get_by_role('button',name='Show more / और देखें').click()
    assert wrap.locator('.ux56-chapter').count()==48
    search.fill('0-0')
    wrap.get_by_role('button',name='Open existing chapter',exact=True).first.click()
    assert page.locator('#cap517lesson').is_visible()
    assert not page.locator('#nav .ux56-subitem').filter(has_text='Settings').count()
    open_settings(page)
    assert page.locator('#cap518theme').is_visible()
    page.locator('#academyAccountButton').click()
    assert page.locator('#uxc1GuestInfo').is_visible()
    assert page.get_by_role('button',name='Sign in',exact=True,include_hidden=True).is_hidden()
    assert page.get_by_role('button',name='Create account',exact=True,include_hidden=True).is_hidden()
    assert page.get_by_label('Email',exact=True).is_hidden()
    assert page.locator('#uxc1ContinueGuest').is_visible()
    page.screenshot(path=str(root/f'candidate-uxc1-{width}-{theme}-account.png'),animations='disabled')
    page.locator('#uxc1ContinueGuest').click()
    assert not page.locator('#academyAccountDialog').is_visible()
    assert page.evaluate("!CAP_SYNTH_STORAGE.ready && CAP5515.release==='HOLD' && CAP5514.cultivar==='HOLD'")
    assert not errors,errors
    report.append({'width':width,'theme':theme,'status':'PASS','views':11})
    print('UX-C1 PASS',width,theme,flush=True)
    ctx.close()
  browser.close()
finally:
 srv.shutdown();srv.server_close();th.join()
 (root/'candidate-uxc1-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
assert len(report)==6,report
