"""Generated public package, isolated synthetic browser. No production records or network."""
import functools,http.server,threading,pathlib,json
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(root/'release-online/public')))
th=threading.Thread(target=srv.serve_forever,daemon=True);th.start()
origin='http://127.0.0.1:'+str(srv.server_port)
report={'scope':'generated online package, guest, simulated account outage; not physical devices or real auth','routes':[],'journeys':[],'failures':[]}
flags=['wcag2a','wcag2aa','wcag21aa','wcag22aa']
def audit(page):
 return page.evaluate("""async flags=>{const a=await axe.run(document,{runOnly:{type:'tag',values:flags}});return a.violations.filter(x=>['serious','critical'].includes(x.impact)).map(x=>({id:x.id,targets:x.nodes.map(n=>n.target)}))}""",flags)
try:
 with sync_playwright() as p:
  b=p.chromium.launch()
  for width,height in [(320,740),(768,1024),(1536,960)]:
   for theme in ['light','dark']:
    c=b.new_context(viewport={'width':width,'height':height},color_scheme=theme,reduced_motion='reduce',service_workers='block')
    def route(r):
     if r.request.url==origin+'/api/public-account':r.fulfill(status=503,content_type='application/json',body='{"error":"Public launch disabled"}')
     elif r.request.url.startswith(origin+'/'):r.continue_()
     else:r.abort()
    c.route('**/*',route)
    page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(origin+'/',wait_until='domcontentloaded')
    page.wait_for_function("document.documentElement.dataset.capLaunch==='ready' && !document.querySelector('#academyAccountButton').disabled")
    page.add_script_tag(path=str(root/'node_modules/axe-core/axe.min.js'))
    ids=page.evaluate('Array.from(eval("ids"))')
    for id in ids:
     entry={'width':width,'theme':theme,'route':id,'errors':[]}
     try:
      errors.clear();page.evaluate('(id)=>{go(id);window.scrollTo(0,0)}',id)
      page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
      assert len(page.locator('#view').inner_text().strip())>30,'Missing page content'
      assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2'),'Horizontal overflow'
      assert page.locator('html').get_attribute('data-cap518-theme')==theme,'Theme mismatch'
      targets=page.evaluate("Array.from(document.querySelectorAll('.cap550-tools button,#nav3bottom button')).filter(b=>b.getBoundingClientRect().width>0).map(b=>[b.id,b.getBoundingClientRect().width,b.getBoundingClientRect().height])")
      assert all(w>=44 and h>=44 for _,w,h in targets),targets
      assert not errors,errors
      entry['violations']=audit(page)
      if entry['violations']:entry['errors'].append('Serious/critical accessibility violations')
      if id in ['home','education5','farm5','atlas','dpr','settings','cloud']:
       page.screenshot(path=str(root/f'candidate-public-{width}-{theme}-{id}.png'),animations='disabled')
     except Exception as e:entry['errors'].append(str(e))
     report['routes'].append(entry)
     if entry['errors']:report['failures'].append(entry)
     print('PUBLIC',width,theme,id,'PASS' if not entry['errors'] else entry['errors'],flush=True)
    try:
     page.locator('#cap550SettingsButton').click()
     assert 'Local-first farm learning' not in page.locator('#view').inner_text()
     page.locator('#cap518theme').select_option('dark' if theme=='light' else 'light')
     assert page.locator('html').get_attribute('data-cap518-theme')!=theme
     page.locator('#cap518reading').select_option('large')
     assert page.locator('html').get_attribute('data-cap518-reading')=='large'
     page.locator('#cap550ResetAppearance').click()
     assert page.locator('html').get_attribute('data-cap518-theme')==theme
     assert page.locator('html').get_attribute('data-cap518-reading')=='standard'
     page.evaluate("go('cloud')")
     assert page.locator('#publicDataAccount').is_visible()
     assert not page.locator('#cap530restoreTools').count()
     page.locator('#publicDataAccount').click()
     assert page.locator('#academyAccountDialog').is_visible()
     assert not audit(page),'Account dialog serious accessibility violation'
     page.keyboard.press('Escape')
     assert not page.locator('#academyAccountDialog').is_visible()
     assert page.evaluate("document.activeElement.id==='academyAccountButton'")
     page.evaluate("go('education5')")
     page.locator('#cap517language').select_option('hi')
     assert page.locator('#cap517lesson section[lang=hi]').is_visible()
     page.locator('#cap517language').select_option('both')
     assert page.locator('#cap517lesson section[lang=hi]').is_visible()
     assert page.evaluate('!CAP_SYNTH_STORAGE.ready')
     report['journeys'].append({'width':width,'theme':theme,'status':'PASS'})
     print('PUBLIC settings, account, Hindi journey PASS',width,theme,flush=True)
    except Exception as e:report['failures'].append({'width':width,'theme':theme,'journey':str(e)})
    c.close()
  b.close()
finally:
 srv.shutdown();srv.server_close();th.join()
 (root/'candidate-public-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
 print('PUBLIC matrix',len(report['routes']),len(report['journeys']),len(report['failures']),flush=True)
assert not report['failures'],report['failures']
