"""Actual online-only generated Academy UI. Mock HTTPS transport; never creates hosted users."""
import copy,functools,http.server,json,pathlib,re,threading,uuid
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/'dist-online'
A='11111111-1111-4111-8111-111111111111'
B='22222222-2222-4222-8222-222222222222'
heads={}; deletion_requests={}; checks=[]
def check(name,value):
    assert value,name
    checks.append(name);print('PASS '+name,flush=True)
class Static(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Static,directory=str(OUT)))
t=threading.Thread(target=server.serve_forever,daemon=True);t.start()
origin='http://127.0.0.1:'+str(server.server_port)
def ctx(browser,owner):
    c=browser.new_context(service_workers='block',viewport={'width':390,'height':844})
    def route(r):
        req=r.request;url=req.url
        def send(status,data):
            r.fulfill(status=status,content_type='application/json',body=json.dumps(data),headers={'access-control-allow-origin':origin})
        if url==origin+'/api/public-account':
            p=req.post_data_json
            if p['action']=='refresh':send(401,{'error':'Sign in required'})
            elif p['action']=='login':send(200,{'user':{'id':owner,'is_anonymous':False},'access_token':'synthetic-'+owner,'expires_in':3600})
            elif p['action'] in ('signup','recovery','reset'):send(200,{'ok':True})
            elif p['action']=='logout':r.fulfill(status=204)
            else:send(400,{'error':'Unsupported fixture'})
        elif url.startswith('https://ybvahrmdkyhofytiwtvn.supabase.co/rest/v1/cap_public_deletion_requests'):
            if req.method=='OPTIONS':
                r.fulfill(status=204,headers={'access-control-allow-origin':origin,'access-control-allow-methods':'GET,POST,OPTIONS','access-control-allow-headers':'authorization,apikey,content-type,prefer'});return
            if req.headers.get('authorization')!='Bearer synthetic-'+owner:send(403,{'error':'wrong token'});return
            if req.method=='GET':send(200,[deletion_requests[owner]] if owner in deletion_requests else [])
            elif req.method=='POST':
                if req.post_data_json!={'user_id':owner}:send(403,{})
                elif owner in deletion_requests:send(409,{})
                else:
                    deletion_requests[owner]={'user_id':owner,'requested_at':'2026-12-16T12:00:00Z'};send(201,[deletion_requests[owner]])
            else:send(405,{})
        elif url.startswith('https://ybvahrmdkyhofytiwtvn.supabase.co/rest/v1/cap_public_head'):
            if req.method=='OPTIONS':
                r.fulfill(status=204,headers={'access-control-allow-origin':origin,'access-control-allow-methods':'GET,POST,PATCH,OPTIONS','access-control-allow-headers':'authorization,apikey,content-type,prefer'});return
            if req.headers.get('authorization')!='Bearer synthetic-'+owner:send(403,{'error':'wrong token'});return
            from urllib.parse import urlsplit,parse_qs
            q=parse_qs(urlsplit(url).query)
            if req.method=='GET':send(200,[heads[owner]] if owner in heads else [])
            elif req.method=='POST':
                p=req.post_data_json
                if owner in heads or p['user_id']!=owner or p['revision']!=1:send(409,{})
                else:heads[owner]=copy.deepcopy(p);send(201,[p])
            elif req.method=='PATCH':
                p=req.post_data_json;h=heads[owner]
                if q.get('revision')!=['eq.'+str(h['revision'])]:send(200,[])
                elif p['revision']!=h['revision']+1:send(409,{})
                else:heads[owner]={**h,**p};send(200,[heads[owner]])
            else:send(405,{})
        elif url.startswith(origin+'/'):r.continue_()
        else:r.abort()
    c.route('**/*',route);return c
def open_page(c):
    p=c.new_page();p.on('dialog',lambda d:d.accept());p.goto(origin+'/?view=farm5',wait_until='domcontentloaded')
    p.locator('#onlineStatus').wait_for(state='attached')
    assert p.evaluate('navigator.onLine'), 'Synthetic network namespace must expose an online interface before disconnect test'
    p.locator('#onlineStatus').filter(has_text='Browse learning content or sign in').wait_for(state='attached')
    p.get_by_role('button',name='Sign in or sign up',exact=True).wait_for()
    return p
def account_panel(p):
    if not p.locator('#academyAccountDialog').is_visible():
        p.locator('#academyAccountButton').click()
    p.locator('#academyAccountDialog').wait_for()
def login(p):
    account_panel(p)
    p.get_by_label('Email',exact=True).fill('synthetic@example.invalid');p.get_by_label('Password',exact=True).fill('synthetic-test-password')
    p.get_by_role('button',name='Sign in',exact=True).click()
    p.locator('#onlineStatus').filter(has_text='online storage ready').wait_for()
    assert p.evaluate('CAP_SYNTH_STORAGE.ready')
def note(p,value):
    account_panel(p)
    p.evaluate("v=>{state.notes['synthetic-online']=v}",value)
    p.get_by_role('button',name='Save changes online',exact=True).click()
try:
 with sync_playwright() as pw:
    b=pw.chromium.launch()
    c=ctx(b,A);d=ctx(b,B)
    try:
      # A planted old browser record must never become part of the new online state.
      c.add_init_script("localStorage.setItem('capsicum-academy-v1',JSON.stringify({notes:{legacy:'OLD TEST'}}))")
      p=open_page(c);q=open_page(d);check('guest does not read old record',p.evaluate("!state.notes.legacy&&!CAP_SYNTH_STORAGE.ready"))
      check('guest account panel hidden and compact icon accessible',not p.locator('#academyAccountDialog').is_visible() and p.locator('#academyAccountButton').bounding_box()['width']<=48)
      account_panel(p)
      check('email-only account panel exposes registration and login, no Google',p.get_by_role('button',name='Sign in',exact=True).is_visible() and p.get_by_role('button',name='Create account',exact=True).is_visible() and p.get_by_role('button',name='Continue with Google',exact=True).count()==0)
      p.get_by_label('Email',exact=True).fill('synthetic@example.invalid');p.get_by_label('Password',exact=True).fill('synthetic-test-password')
      p.get_by_role('button',name='Create account',exact=True).click();p.locator('#onlineStatus').filter(has_text='Check your email to confirm').wait_for()
      check('registration UI reports verification required, not signed in',not p.evaluate('CAP_SYNTH_STORAGE.ready'))
      p.get_by_role('button',name='Forgot password',exact=True).click();p.locator('#onlineStatus').filter(has_text='check your email for recovery').wait_for()
      check('email recovery request reports email instructions',not p.evaluate('CAP_SYNTH_STORAGE.ready'))
      p.keyboard.press('Escape');p.locator('#academyAccountDialog').wait_for(state='hidden')
      p.wait_for_function("document.activeElement.id==='academyAccountButton'")
      check('account dialog keyboard dismissal restores header focus',p.evaluate("document.activeElement.id==='academyAccountButton'"))
      login(p);login(q)
      check('account includes authoritative export action',p.get_by_role('button',name='Export saved records',exact=True).is_visible())
      check('signed-in header icon opens account settings',p.locator('#academyAccountButton').get_attribute('aria-label')=='Account settings')
      check('fresh authenticated accounts have empty records',p.evaluate("!state.notes.legacy") and q.evaluate("!state.notes.legacy") and not heads)
      stale=open_page(c);login(stale)
      note(p,'SYNTHETIC A हिन्दी');p.locator('#onlineStatus').filter(has_text='Saved online · revision 1').wait_for()
      check('actual UI online save confirmed',heads[A]['payload']['legacyState']['notes']['synthetic-online']=='SYNTHETIC A हिन्दी')
      note(stale,'SYNTHETIC STALE');stale.locator('#onlineStatus').filter(has_text='newer revision').wait_for()
      check('stale tab cannot replace online head',heads[A]['revision']==1)
      note(q,'SYNTHETIC B');q.locator('#onlineStatus').filter(has_text='Saved online · revision 1').wait_for()
      check('second account independent',heads[A]['payload']['legacyState']['notes']['synthetic-online']!='SYNTHETIC B' and heads[B]['revision']==1)
      p.get_by_role('button',name='Sign out',exact=True).click();p.locator('#onlineStatus').filter(has_text='Signed out').wait_for()
      check('logout clears user data from application memory',p.evaluate("!state.notes['synthetic-online']&&!CAP_SYNTH_STORAGE.ready"))
      login(p);check('same account restores online data on sign-in',p.evaluate("state.notes['synthetic-online']")=='SYNTHETIC A हिन्दी')
      p.get_by_role('button',name='Close account',exact=True).click();p.locator('#academyAccountDialog').wait_for(state='hidden')
      p.evaluate("go('farm5')");p.locator('#v5area').fill('4000');p.locator('#v5target').fill('40');p.locator('#v5recovery').fill('90');p.locator('#v5marketable').check()
      p.get_by_role('button',name=re.compile(r'^Apply planning values(?: \/ योजना के मान लागू करें)?$')).click();p.locator('#onlineStatus').filter(has_text='Saved online · revision 2').wait_for(state='attached')
      account_panel(p)
      check('actual farm profile writer uses online authority',heads[A]['payload']['legacyState']['v3']['dpr']['area']==4000)
      c.set_offline(True);p.wait_for_function('!navigator.onLine');note(p,'SYNTHETIC disconnected');p.locator('#onlineStatus').filter(has_text='not confirmed').wait_for()
      check('disconnected save does not claim success',heads[A]['revision']==2)
      c.set_offline(False);p.wait_for_function('navigator.onLine')
      p.get_by_role('button',name='Retry unconfirmed save',exact=True).click();p.locator('#onlineStatus').filter(has_text='Saved online · revision 3').wait_for()
      check('reconnect explicitly retries exact pending save',heads[A]['revision']==3 and heads[A]['payload']['legacyState']['notes']['synthetic-online']=='SYNTHETIC disconnected')
      # Even when navigator.onLine reports true, real transport failure must fail closed.
      p.route('https://ybvahrmdkyhofytiwtvn.supabase.co/rest/v1/cap_public_head**',lambda r:r.abort('failed'),times=1)
      note(p,'SYNTHETIC transport failed');p.locator('#onlineStatus').filter(has_text='not confirmed').wait_for()
      check('transport failure while online does not mutate server',heads[A]['revision']==3)
      p.get_by_role('button',name='Retry unconfirmed save',exact=True).click();p.locator('#onlineStatus').filter(has_text='Saved online · revision 4').wait_for()
      check('transport retry commits exactly once',heads[A]['revision']==4)
      p.get_by_role('button',name='Check deletion request status',exact=True).click()
      p.locator('#onlineStatus').filter(has_text='No account deletion request').wait_for()
      p.get_by_role('button',name='Request account deletion',exact=True).click()
      p.locator('#onlineStatus').filter(has_text='pending administrator review').wait_for()
      check('account deletion request submitted, no immediate deletion',A in deletion_requests and heads[A]['revision']==4)
      p.get_by_role('button',name='Request account deletion',exact=True).click()
      p.locator('#onlineStatus').filter(has_text='Pending administrator review').wait_for()
      check('duplicate deletion request remains single row',len(deletion_requests)==1)
      q.get_by_role('button',name='Check deletion request status',exact=True).click()
      q.locator('#onlineStatus').filter(has_text='No account deletion request').wait_for()
      check('second account cannot see first request',B not in deletion_requests)
      with p.expect_download() as dl:
          p.evaluate('cap5Export()')
      exported=json.loads(pathlib.Path(dl.value.path()).read_text())
      with p.expect_download() as dl2:
          p.get_by_role('button',name='Export saved records',exact=True).click()
      check('visible export action returns authoritative records',json.loads(pathlib.Path(dl2.value.path()).read_text())==heads[A]['payload'])
      check('private account export contains committed own records',exported==heads[A]['payload'])
      privacy=p.get_by_role('link',name='Privacy and account data',exact=True)
      check('privacy notice accessible from account UI',privacy.count()==1 and p.request.get(origin+'/online/privacy.html').ok)
      # Test real learning and farm form writes using account B, after original exact-revision checks.
      a_before=copy.deepcopy(heads[A])
      def reveal(locator):
          locator.evaluate("""e=>{const parents=[];for(let n=e.parentElement;n;n=n.parentElement)if(n.tagName==='DETAILS'&&!n.open)parents.unshift(n);for(const n of parents)n.querySelector(':scope > summary')?.click()}""")
          return locator
      def wait_save(previous):
          q.locator('#onlineStatus').filter(has_text='Saved online · revision '+str(previous+1)).wait_for(state='attached')
          assert heads[B]['revision']==previous+1
      q.get_by_role('button',name='Close account',exact=True).click()
      q.locator('#academyAccountDialog').wait_for(state='hidden')
      q.evaluate("go('education5')")
      start=q.locator('#capLearnStart')
      if start.count(): start.click()
      reveal(q.locator('#cap517chapter')).select_option('0-0')
      reveal(q.locator('#cap517language')).select_option('hi')
      reveal(q.locator('#cap517note')).fill('SYNTHETIC PHASE C LEARNING')
      q.locator('#cap517read').check()
      rev=heads[B]['revision']
      reveal(q.get_by_role('button',name='Save learning and assignment',exact=True)).click()
      wait_save(rev)
      check('actual Hindi learning form committed online','SYNTHETIC PHASE C LEARNING' in json.dumps(heads[B]['payload']))
      rev=heads[B]['revision']
      q.locator('#cap517CheckJump').click()
      q.locator('#cap517exam fieldset input[data-canonical="0"]').first.check()
      q.locator('#cap517exam button[onclick="cap517Submit()"]').click()
      q.locator('#cap517Result').filter(has_text='1 / 1').wait_for()
      wait_save(rev)
      check('entitled Submit displays feedback and commits one result',heads[B]['payload']['legacyState']['v5']['university517']['0-0']['attempts'][-1]['answers']==[0])
      q.evaluate("go('farm5')")
      for k,v in {'taskScope':'SYNTHETIC PHASE C FARM','taskWorker':'SYNTHETIC WORKER','due':'2026-12-17','planned':'2','taskNote':'SYNTHETIC desk exercise'}.items():
          reveal(q.locator('#cap527'+k)).fill(v)
      rev=heads[B]['revision']
      reveal(q.get_by_role('button',name='Assign task',exact=True)).click()
      wait_save(rev)
      check('actual farm task form committed online','SYNTHETIC PHASE C FARM' in json.dumps(heads[B]['payload']))
      account_panel(q)
      q.get_by_role('button',name='Sign out',exact=True).click()
      q.locator('#onlineStatus').filter(has_text='Signed out').wait_for()
      login(q)
      check('learning and farm records survive sign-out and sign-in',q.evaluate("JSON.stringify(state).includes('SYNTHETIC PHASE C LEARNING')&&JSON.stringify(state).includes('SYNTHETIC PHASE C FARM')"))
      check('expanded B interactions do not change A records',heads[A]==a_before)
      check('science restrictions unchanged',p.evaluate("CAP5494_LABELS.rows.filter(r=>r.operational.approved).length===0&&CAP5495_MATRIX.every(r=>r.intervalDays===null)&&CAP5514.cultivar==='HOLD'"))
    finally:c.close();d.close();b.close()
finally:server.shutdown();server.server_close();t.join()
print(json.dumps({'status':'PASS','checks':checks,'scope':'actual app with mocked auth and REST transport; real hosted email and device testing separate'},ensure_ascii=False))
