import json,hashlib,pathlib,time
from playwright.sync_api import sync_playwright
url='https://capsicum-academy.vercel.app/'
root=pathlib.Path.cwd()
with sync_playwright() as p:
 b=p.chromium.launch()
 for w,h in [(390,844),(1280,800)]:
  c=b.new_context(viewport={'width':w,'height':h},color_scheme='dark' if w==1280 else 'light');c.add_init_script("window.__frames=[];function probe(){let s=document.querySelector('.shell');if(s)window.__frames.push({visible:getComputedStyle(s).visibility==='visible',stage:document.documentElement.dataset.capLaunch,icon:!!document.querySelector('#academyAccountButton'),theme:document.documentElement.dataset.cap518Theme});if(window.__frames.length<1800)requestAnimationFrame(probe)}requestAnimationFrame(probe)");page=c.new_page()
  errors=[];bad=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.on('response',lambda r:bad.append({'url':r.url.split('?')[0],'status':r.status}) if r.url.startswith(url) and r.status>=400 and '/api/public-account' not in r.url else None)
  response=page.goto(url+'?utm_source=chatgpt.com&utm_medium=referral',wait_until='domcontentloaded',timeout=45000)
  assert response and response.ok and page.url.startswith(url),page.url
  icon=page.locator('#academyAccountButton');icon.wait_for(timeout=30000)
  page.wait_for_function("!document.querySelector('#academyAccountButton').disabled",timeout=30000)
  assert page.locator('#saveStatus').inner_text()=='Guest access'
  assert not page.get_by_text('This link could not be resolved.',exact=False).count()
  frames=page.evaluate('window.__frames');assert frames and all(not f['visible'] or (f['stage']=='ready' and f['icon']) for f in frames),frames[:10]
  layout0=page.locator('h1').first.bounding_box() if page.locator('h1').count() else page.locator('#crumb').bounding_box()
  first=root/f'live-{w}-initial.png';second=root/f'live-{w}-10s.png'
  page.screenshot(path=str(first));start=time.monotonic();page.wait_for_timeout(10000);page.screenshot(path=str(second));elapsed=time.monotonic()-start
  assert elapsed>=10
  stable=hashlib.sha256(first.read_bytes()).hexdigest()==hashlib.sha256(second.read_bytes()).hexdigest()
  assert icon.is_visible()
  assert page.locator('#saveStatus').inner_text()=='Guest access'
  layout1=page.locator('h1').first.bounding_box() if page.locator('h1').count() else page.locator('#crumb').bounding_box()
  assert layout0==layout1,(layout0,layout1)
  rect=icon.bounding_box();assert rect and rect['x']>=0 and rect['x']+rect['width']<=w+1 and rect['y']<120,rect
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2')
  assert page.evaluate('typeof CAP5515==="object"&&CAP5515.release==="HOLD"')
  icon.click()
  assert page.locator('#onlineStatus').inner_text()=='Account access is not activated yet. The learning library is available.'
  assert page.get_by_role('button',name='Sign in',exact=True).is_visible() and page.get_by_role('button',name='Create account',exact=True).is_visible()
  page.screenshot(path=str(root/f'live-{w}-account.png'))
  print(json.dumps(dict(viewport=w,elapsed=elapsed,unchanged_pixels=stable,layout_unchanged=layout0==layout1,cold_frames=len(frames),legacy_visible_frames=0,account_icon=rect,quality_hold=True,errors=errors,failed_resources=bad)),flush=True)
  assert not errors and not bad,(errors,bad)
  c.close()
 b.close()
