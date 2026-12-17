import functools,http.server,threading,pathlib,json
from playwright.sync_api import sync_playwright
root=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(root/'release-online/public')))
t=threading.Thread(target=srv.serve_forever,daemon=True);t.start()
try:
 with sync_playwright() as p:
  b=p.chromium.launch()
  for width,height in [(390,844),(1280,800)]:
   c=b.new_context(viewport={'width':width,'height':height})
   page=c.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.route('**/api/public-account',lambda r:r.fulfill(status=503,content_type='application/json',body='{"error":"Public launch disabled"}'))
   page.goto('http://127.0.0.1:'+str(srv.server_port)+'/',wait_until='domcontentloaded')
   icon=page.locator('#academyAccountButton');icon.wait_for();page.wait_for_function("!document.querySelector('#academyAccountButton').disabled")
   assert page.locator('#saveStatus').inner_text()=='Guest access'
   assert page.locator('#onlineStatus').text_content()=='Account access is not activated yet. The learning library is available.'
   assert icon.is_visible() and page.evaluate("document.querySelector('.cap550-tools').contains(document.querySelector('#academyAccountButton'))")
   assert not page.get_by_text('Phase A HOLD · draft-only · no release or scientific authorization',exact=True).count()
   assert page.evaluate('typeof CAP5515==="object" && CAP5515.release==="HOLD"')
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+2'), 'Horizontal overflow'
   rect=icon.bounding_box();assert rect and rect['x']>=0 and rect['x']+rect['width']<=width+1 and rect['y']<120,rect
   page.screenshot(path=str(root/('candidate-'+str(width)+'-initial.png')))
   page.wait_for_timeout(10000)
   page.screenshot(path=str(root/('candidate-'+str(width)+'-10s.png')))
   assert icon.is_visible() and not errors, errors
   assert page.locator('#saveStatus').inner_text()=='Guest access'
   icon.click();assert page.get_by_role('button',name='Sign in',exact=True,include_hidden=True).is_hidden()
   assert page.get_by_role('button',name='Create account',exact=True,include_hidden=True).is_hidden()
   assert page.locator('#uxc1ContinueGuest').is_visible()
   assert page.get_by_role('button',name='Continue with Google',exact=True).count()==0
   page.screenshot(path=str(root/('candidate-'+str(width)+'-account.png')))
   print('PASS combined candidate, '+str(width)+'px, same-page 10s stability, read-only gated guest account and quality HOLD',flush=True);c.close()
  b.close()
finally:srv.shutdown();srv.server_close();t.join()
