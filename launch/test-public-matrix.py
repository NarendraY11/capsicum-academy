"""Generated public package, isolated synthetic browser. No production records or network."""
import functools,http.server,threading,pathlib,json,re,traceback
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(root/'release-online/public')))
th=threading.Thread(target=srv.serve_forever,daemon=True);th.start()
origin='http://127.0.0.1:'+str(srv.server_port)
report={'scope':'generated online package, guest, simulated account outage; not physical devices or real auth','routes':[],'journeys':[],'features':[],'failures':[]}
flags=['wcag2a','wcag2aa','wcag21aa','wcag22aa']
def audit(page):
 return page.evaluate("""async flags=>{const a=await axe.run(document,{runOnly:{type:'tag',values:flags}});return a.violations.filter(x=>['serious','critical'].includes(x.impact)).map(x=>({id:x.id,targets:x.nodes.map(n=>n.target),details:x.nodes.map(n=>n.failureSummary)}))}""",flags)
def open_learning_entry(page, name):
    # Default Learn is a short dashboard; exercise the old reader/resources through
    # their actual public entry, leaving all original acceptance assertions intact.
    entry=page.locator('#capLearn'+name)
    if not entry.count(): return
    if name=='Resources':
     entry.locator(':scope > summary').click()
     entry.get_by_role('button',name=re.compile(r'^(Original classroom and advanced modules|मूल कक्षा और उन्नत विषय)$')).click()
    else:
     entry.click()

def open_settings(page):
 direct=page.locator('#cap550SettingsButton')
 if direct.is_visible():
  direct.click()
  return
 page.locator('#cap550MenuButton').click()
 page.locator('#cap550Menu .capGuestUtilities [data-go=settings]').click()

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
    stage='settings entry'
    try:
     open_settings(page)
     assert 'Local-first farm learning' not in page.locator('#view').inner_text()
     stage='theme change'
     page.locator('#cap518theme').select_option('dark' if theme=='light' else 'light')
     assert page.locator('html').get_attribute('data-cap518-theme')!=theme
     stage='reading size change'
     page.locator('#cap518reading').select_option('large')
     assert page.locator('html').get_attribute('data-cap518-reading')=='large'
     stage='reset appearance'
     page.locator('#cap550ResetAppearance').click()
     assert page.locator('html').get_attribute('data-cap518-theme')==theme
     assert page.locator('html').get_attribute('data-cap518-reading')=='standard'
     stage='account page'
     page.evaluate("go('cloud')")
     assert page.locator('#publicDataAccount').is_visible()
     assert not page.locator('#cap530restoreTools').count()
     stage='open account dialog'
     page.locator('#publicDataAccount').click()
     assert page.locator('#academyAccountDialog').is_visible()
     page.screenshot(path=str(root/f'candidate-public-{width}-{theme}-account.png'),animations='disabled')
     stage='account accessibility'
     violations=audit(page)
     assert not violations, f'Account dialog serious accessibility violation: {violations}'
     stage='Escape and focus restoration'
     page.keyboard.press('Escape')
     page.locator('#academyAccountDialog').wait_for(state='hidden')
     page.wait_for_function("document.activeElement.id==='publicDataAccount'",timeout=3000)
     assert page.evaluate("document.activeElement.id==='publicDataAccount'"),'Focus must return to the actual account trigger'
     stage='Hindi reader'
     page.evaluate("go('education5')")
     open_learning_entry(page,'Start')
     page.locator('#cap517language').select_option('hi')
     assert page.locator('#cap517lesson > article > section[lang=hi], #cap517lesson > article > .ux56-parallel > section[lang=hi]').is_visible()
     page.evaluate("history.pushState({}, '', '/?route=%2Flearn%2Flesson&entry=AUX01&item=0-0&lang=bi'); dispatchEvent(new PopStateEvent('popstate'))")
     assert page.locator('#cap517lesson > article > section[lang=hi], #cap517lesson > article > .ux56-parallel > section[lang=hi]').is_visible()
     assert page.locator('#cap517lesson > article > section[lang=en], #cap517lesson > article > .ux56-parallel > section[lang=en]').is_visible()
     stage='guest remains unauthenticated'
     assert page.evaluate('!CAP_SYNTH_STORAGE.ready')
     report['journeys'].append({'width':width,'theme':theme,'status':'PASS'})
     print('PUBLIC settings, account, Hindi journey PASS',width,theme,flush=True)
    except Exception as e:
     detail={'width':width,'theme':theme,'journey':stage,'error':repr(e),'traceback':traceback.format_exc(),'focus':page.evaluate('document.activeElement?.id'),'runtimeErrors':errors}
     report['failures'].append(detail);print('JOURNEY FAIL',json.dumps(detail),flush=True)
     page.screenshot(path=str(root/f'candidate-public-{width}-{theme}-journey-failure.png'),animations='disabled')
    if (width,theme) in [(320,'dark'),(1536,'light')]:
     def feature(name,fn):
      try:
       errors.clear();fn();assert not errors,errors
       report['features'].append({'width':width,'theme':theme,'name':name,'status':'PASS'})
       print('FEATURE',width,theme,name,'PASS',flush=True)
      except Exception as e:
       report['failures'].append({'width':width,'theme':theme,'feature':name,'error':str(e)})
       print('FEATURE',width,theme,name,'FAIL',str(e),flush=True)
     def navigate(id):
      if page.locator('#academyAccountDialog').is_visible():page.keyboard.press('Escape')
      page.evaluate('(id)=>go(id)',id)
     def reveal(locator):
      locator.evaluate("""e=>{const parents=[];for(let n=e.parentElement;n;n=n.parentElement)if(n.tagName==='DETAILS'&&!n.open)parents.unshift(n);for(const n of parents)n.querySelector(':scope > summary')?.click()}""")
      return locator
     def click(name):
      reveal(page.get_by_role('button',name=name,exact=True)).click(timeout=7000)
     def onboarding():
      navigate('home')
      page.get_by_role('button',name='Understand the basics',exact=False).click()
      assert page.locator('#cap517-university').is_visible()
      assert page.locator('#cap517chapter').input_value()=='0-0'
     def catalogue():
      navigate('education5')
      wrap=page.locator('.ux56-learning')
      wrap.locator('summary').first.click()
      search=wrap.locator('input[type=search]')
      search.fill('zzzz-no-such-topic-1234')
      assert wrap.get_by_text('No topics found.',exact=False).is_visible()
      wrap.get_by_role('button',name='Clear filters / फ़िल्टर हटाएँ').click()
      assert wrap.locator('.ux56-chapter').count()==24
      wrap.get_by_role('button',name='Show more / और देखें').click()
      assert wrap.locator('.ux56-chapter').count()==48
      search.fill('0-0')
      assert wrap.locator('.ux56-chapter').count()>0
      wrap.get_by_role('button',name='Open existing chapter',exact=True).first.click()
      assert page.locator('#cap517lesson').is_visible()
     def yield_math():
      navigate('education5')
      open_learning_entry(page,'Resources')
      click('Calculate scenario')
      assert '58.82 t' in page.locator('#cap51yieldOut').inner_text()
      reveal(page.locator('#cap51du')).fill(' '.join(['100']*12))
      click('Calculate uniformity')
      assert '100.0%' in page.locator('#cap51duOut').inner_text()
     def clinic():
      navigate('atlas')
      reveal(page.locator('#cap513search')).fill('थ्रिप्स')
      assert page.locator('#cap513profiles .cap513profile:visible').count()==1
      page.locator('#cap513search').fill('')
      reveal(page.locator('#cap513compare')).select_option('2')
      im=page.locator('#cap513compareOut img')
      assert im.count()==1
      page.wait_for_function("document.querySelector('#cap513compareOut img')?.naturalWidth>0")
     def business():
      navigate('dpr')
      reveal(page.locator('#cap521gross')).fill('40')
      page.locator('#cap521price').fill('50')
      click('Calculate advanced DPR')
      assert '36 t' in page.locator('#cap521out').inner_text()
      navigate('equipment')
      click('Calculate engineering plan')
      assert 'Plant positions' in page.locator('#cap522out').inner_text()
     def exam_validation():
      navigate('education5')
      open_learning_entry(page,'Start')
      reveal(page.locator('#cap517chapter')).select_option('0-0')
      reveal(page.locator('#cap517language')).select_option('hi')
      click('Start or resume chapter exam')
      click('Submit chapter exam')
      assert 'Answer every question' in page.locator('#cap517examOut').inner_text()
      assert page.evaluate('!CAP_SYNTH_STORAGE.ready')
     def subsidy():
      navigate('subsidy')
      reveal(page.locator('#cap523actual')).fill('1300000')
      reveal(page.locator('#cap523cultivation')).fill('200000')
      click('Calculate subsidy illustration')
      assert '5,25,000' in page.locator('#cap523out').inner_text()
      page.locator('#cap523area').fill('2501')
      click('Calculate subsidy illustration')
      assert 'Historical table not applied' in page.locator('#cap523out').inner_text()
     def hold():
      navigate('pesticides')
      reveal(page.locator('#cap5495-product')).select_option('flonicamid')
      page.locator('#cap5495-agent').select_option('orius')
      assert 'HOLD' in page.locator('#cap5495-out').inner_text()
      assert page.evaluate("CAP5494_LABELS.rows.filter(r=>r.operational.approved).length===0 && CAP5495_MATRIX.every(r=>r.intervalDays===null) && CAP5514.cultivar==='HOLD' && CAP5515.release==='HOLD'")
     for name,fn in [('beginner chapter',onboarding),('curriculum search pagination',catalogue),('yield and uniformity',yield_math),('Hindi clinic search and image',clinic),('DPR and engineering',business),('Hindi exam incomplete validation',exam_validation),('subsidy boundary',subsidy),('scientific HOLD',hold)]:feature(name,fn)
    c.close()
  b.close()
finally:
 srv.shutdown();srv.server_close();th.join()
 (root/'candidate-public-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
 print('PUBLIC matrix',len(report['routes']),len(report['journeys']),len(report['failures']),flush=True)
assert not report['failures'],report['failures']
