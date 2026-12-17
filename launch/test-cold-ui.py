"""Cold-launch visual regression: capture frames before final UI initialization."""
import functools,http.server,threading,pathlib,time,json
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(root/'release-online/public')))
th=threading.Thread(target=srv.serve_forever,daemon=True);th.start()
origin='http://127.0.0.1:'+str(srv.server_port)+'/'
probe="""() => {window.__startupFrames=[];function frame(){const root=document.documentElement,shell=document.querySelector('.shell'),icon=document.querySelector('#academyAccountButton');if(shell){const visible=getComputedStyle(shell).visibility==='visible';window.__startupFrames.push({stage:root.dataset.capLaunch,visible,theme:root.dataset.cap518Theme,icon:!!icon,legacy:document.body.innerText.includes('Grow smarter. Build a better farm.')});}if(window.__startupFrames.length<1800)requestAnimationFrame(frame)}requestAnimationFrame(frame)}"""
try:
 with sync_playwright() as p:
  b=p.chromium.launch()
  for mode in ['dark','light']:
   c=b.new_context(viewport={'width':1280,'height':800},color_scheme=mode)
   c.add_init_script('('+probe+')()')
   page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.route('**/api/public-account',lambda r:r.fulfill(status=503,content_type='application/json',body='{"error":"Public launch disabled"}'))
   def slow(r):
    time.sleep(1.8)
    r.continue_()
   page.route('**/v5/shell.js',slow)
   page.goto(origin+'?utm_source=chatgpt.com&utm_medium=referral',wait_until='domcontentloaded')
   page.wait_for_function("document.documentElement.dataset.capLaunch==='ready'")
   page.wait_for_function("!document.querySelector('#academyAccountButton').disabled")
   page.wait_for_timeout(250)
   frames=page.evaluate('window.__startupFrames')
   assert any(x['stage']=='loading' and not x['visible'] for x in frames),frames[:10]
   assert any(x['visible'] for x in frames)
   assert all(x['theme']==mode for x in frames),frames[:10]
   assert all(not x['visible'] or (x['stage']=='ready' and x['icon'] and not x['legacy']) for x in frames),frames[:10]
   assert not page.get_by_text('This link could not be resolved.',exact=False).count()
   assert page.get_by_text('Your learning journey',exact=False).count()
   assert not errors,errors
   page.screenshot(path=str(root/f'candidate-cold-{mode}.png'))
   print('PASS cold first-paint '+mode+', delayed final UI, tracked entry link, '+str(len(frames))+' sampled frames',flush=True)
   page.goto(origin+'?view=cloud&recovery=1',wait_until='domcontentloaded')
   page.wait_for_function("document.documentElement.dataset.capLaunch==='ready'")
   assert not page.get_by_text('This link could not be resolved.',exact=False).count()
   assert page.evaluate("new URLSearchParams(location.search).get('recovery')==='1'")
   page.goto(origin+'?view=cloud&recovery=1&code=synthetic-reset',wait_until='domcontentloaded')
   page.locator('#academyAccountDialog').wait_for(state='visible')
   assert page.get_by_role('heading',name='Reset your password',exact=True).is_visible()
   assert page.get_by_label('New password',exact=True).get_attribute('autocomplete')=='new-password'
   assert not page.get_by_role('button',name='Sign in',exact=True).is_visible()
   assert not page.get_by_role('button',name='Create account',exact=True).is_visible()
   assert page.get_by_role('button',name='Set new password',exact=True).is_visible()
   page.get_by_label('New password',exact=True).fill('short')
   page.get_by_role('button',name='Set new password',exact=True).click()
   assert 'at least 12' in page.locator('#onlineStatus').inner_text()
   page.goto(origin+'?unknown-route=bad',wait_until='domcontentloaded')
   page.wait_for_function("document.documentElement.dataset.capLaunch==='ready'")
   assert page.get_by_text('This link could not be resolved.',exact=False).count()==1
   page.goto(origin+'?view=home&entry=%ZZ',wait_until='domcontentloaded')
   page.wait_for_function("document.documentElement.dataset.capLaunch==='ready'")
   assert page.get_by_text('This link could not be resolved.',exact=False).count()==1
   print('PASS auth callback metadata preserved and invalid/malformed route still rejected',flush=True)
   c.close()
  b.close()
finally:srv.shutdown();srv.server_close();th.join()
