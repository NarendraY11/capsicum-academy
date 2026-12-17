"""Generated public CSS acceptance. Isolated guest fixtures only."""
import functools,http.server,threading,pathlib,json
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(root/'release-online/public')))
th=threading.Thread(target=srv.serve_forever,daemon=True);th.start()
origin='http://127.0.0.1:'+str(srv.server_port)
report={'scope':'generated public UI; no real account, farm data or physical devices','routes':[],'contexts':[]}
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
    assert page.locator('link[href="./v5/ux/ux-c2.css"]').count()==1
    palette=page.evaluate("()=>{const r=getComputedStyle(document.documentElement);return Object.fromEntries(['canvas','panel','ink','muted','line','accent','radius','gap'].map(k=>[k,r.getPropertyValue('--c2-'+k).trim()]))}")
    assert palette['canvas']==('#000000' if theme=='dark' else '#f4f5f3'),palette
    assert page.evaluate("getComputedStyle(document.body).backgroundColor")==('rgb(0, 0, 0)' if theme=='dark' else 'rgb(244, 245, 243)')
    ids=page.evaluate('Array.from(eval("ids"))')
    for view in ids:
     page.evaluate('(v)=>{go(v);window.scrollTo(0,0)}',view)
     page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
     assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2'),(view,width,theme)
     assert not errors,errors
     if theme=='dark':
      assert page.evaluate("getComputedStyle(document.querySelector('#view')).getPropertyValue('--bg').trim()") in ['#000000','var(--c2-canvas)'],view
     page.screenshot(path=str(root/f'candidate-uxc2-{width}-{theme}-{view}.png'),animations='disabled')
     report['routes'].append({'width':width,'theme':theme,'view':view,'status':'PASS'})
    page.evaluate("go('education5')")
    search=page.locator('.ux56-learning input[type=search]')
    assert search.is_visible()
    search.focus()
    assert page.evaluate("getComputedStyle(document.activeElement).outlineStyle")!='none'
    search.fill('0-0')
    assert page.locator('.ux56-learning .ux56-chapter').count()>0
    open_settings(page)
    page.locator('#cap518reading').select_option('large')
    page.evaluate("go('education5')")
    start=page.locator('#capLearnStart')
    if start.count(): start.click()
    assert page.evaluate("parseFloat(getComputedStyle(document.querySelector('.cap517chapter p')).fontSize)")>=18
    open_settings(page)
    page.locator('#cap550ResetAppearance').click()
    assert page.evaluate("document.documentElement.dataset.cap518Theme")==theme
    page.locator('#academyAccountButton').click()
    assert page.locator('#uxc1ContinueGuest').is_visible()
    assert page.get_by_label('Email',exact=True).is_hidden()
    page.screenshot(path=str(root/f'candidate-uxc2-{width}-{theme}-account.png'),animations='disabled')
    page.keyboard.press('Escape')
    assert not page.locator('#academyAccountDialog').is_visible()
    assert page.evaluate("!CAP_SYNTH_STORAGE.ready && CAP5515.release==='HOLD' && CAP5514.cultivar==='HOLD'")
    assert not errors,errors
    report['contexts'].append({'width':width,'theme':theme,'palette':palette,'status':'PASS'})
    print('UX-C2 PASS',width,theme,len(ids),'destinations',flush=True)
    ctx.close()
  browser.close()
finally:
 srv.shutdown();srv.server_close();th.join()
 (root/'candidate-uxc2-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
assert len(report['contexts'])==6,report
assert len(report['routes'])==162,report
