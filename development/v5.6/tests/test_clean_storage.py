"""Independent clean-start acceptance. Actual R3/R4 authority and Chromium, generated records only."""
import functools, http.server, json, pathlib, shutil, subprocess, sys, tarfile, tempfile, threading, uuid
from unittest.mock import patch
from urllib.request import Request, urlopen
from urllib.error import HTTPError

ROOT=pathlib.Path(__file__).resolve().parents[3]
sys.dont_write_bytecode=True
sys.path.insert(0,str(ROOT/'r4-lab'))
from clean_storage import CleanSession,CleanServer
from lab import Lab,Hold,fixture
from playwright.sync_api import sync_playwright

checks=[]
def check(name,condition):
    assert condition,name
    checks.append(name)
    print('PASS '+name,flush=True)
def fail(fn):
    try:fn()
    except Hold:return True
    return False
def body(st,key,value):
    return dict(lab=st['lab'],revision=st['revision'],head_hash=st['head_hash'],request_id=uuid.uuid4().hex,operation=dict(kind='note' if key=='fixture' else 'record',key=key,value=value))
def get(s,k):return s.action('status',{'lab':k})
def start(s):
    srv=CleanServer(s);t=threading.Thread(target=srv.serve_forever,daemon=True);t.start();return srv,t
def stop(srv,t):
    srv.shutdown();srv.server_close();t.join(timeout=5)
def http_post(srv,action,data,origin=None,token=None):
    req=Request(srv.origin+'/api/'+action,method='POST',data=json.dumps(data).encode(),headers={'Content-Type':'application/json','Origin':origin or srv.origin,'X-R4-Token':token or srv.token})
    try:
        with urlopen(req,timeout=5) as r:return r.status,json.load(r)
    except HTTPError as e:return e.code,json.load(e)

def direct():
    s=CleanSession();k=next(iter(s.registry['labs']));sid=s.sid
    try:
        initial=get(s,k)
        check('fresh generated fixture only; no import or manual migration',initial['revision']==1 and initial['payload']==fixture())
        q=body(initial,'fixture','synthetic-first')
        x=s.action('save',q);y=s.action('save',q)
        check('one save and identical retry produce one revision',x['status']=='SAVED' and x==y and get(s,k)['revision']==2)
        wrong={**q,'operation':{**q['operation'],'value':'synthetic-other'}}
        check('conflicting replay rejected',fail(lambda:s.action('save',wrong)))
        stale=body(initial,'synthetic-zone','synthetic-stale')
        z=s.action('save',stale);st=get(s,k)
        check('stale request retains exact draft and leaves head unchanged',z['status']=='CONFLICT' and st['revision']==2 and any(d['id']==z['draft'] and d['committed_rev'] is None for d in st['drafts']))
        check('arbitrary non-fixture input rejected',fail(lambda:s.action('save',body(st,'fixture','real-data'))))
        check('arbitrary keys and import/migration/legacy-write routes rejected',fail(lambda:s.action('save',body(st,'not-a-fixture','synthetic-x'))) and all(fail(lambda a=a:s.action(a,{'lab':k})) for a in ('import','prepare','migrate','legacy-edit','observe')))
        q2=body(st,'synthetic-batch','synthetic-interrupted')
        with patch.object(Lab,'commit',side_effect=RuntimeError('synthetic interruption after draft')):
            try:s.action('save',q2);raise AssertionError('interruption not reached')
            except RuntimeError as e:assert str(e)=='synthetic interruption after draft'
        before=get(s,k)
        d=next(d for d in before['drafts'] if d['id']=='draft-'+q2['request_id'])
        check('interruption preserves durable draft without head change',before['revision']==2 and d['committed_rev'] is None)
    finally:s.close()
    s=CleanSession(sid)
    try:
        check('restart preserves exact head and pending drafts',get(s,k)['head_hash']==before['head_hash'] and get(s,k)['drafts']==before['drafts'])
        f={'lab':k,'id':d['id'],'target_hash':d['target_hash'],'confirm':'FINISH REVIEWED SYNTHETIC DRAFT'}
        a=s.action('finish',f);b=s.action('save',q2)
        check('explicit recovery finishes same draft once',a['status']=='SAVED' and a==b and get(s,k)['revision']==3)
        original=get(s,k);backup=s.action('backup',{'lab':k,'confirm':'CREATE SYNTHETIC RECOVERY COPY'})
        new=s.action('recover',{'lab':k,'backup':backup['backup'],'confirm':'RECOVER TO NEW SYNTHETIC LAB'})['lab']
        recovered=get(s,new)
        check('verified recovery creates separate equal authority',new!=k and recovered['head_hash']==original['head_hash'] and recovered['payload']==original['payload'] and recovered['drafts']==original['drafts'])
        s.action('save',body(recovered,'fixture','synthetic-recovered-only'))
        check('recovered edits do not change original authority',get(s,k)['head_hash']==original['head_hash'])
        srv,t=start(s)
        try:
            check('gateway rejects wrong token and cross-origin',http_post(srv,'status',{'lab':k},token='invalid')[0]==403 and http_post(srv,'status',{'lab':k},origin='http://example.invalid')[0]==403)
            check('gateway has no import or legacy write endpoint',all(http_post(srv,a,{'lab':k})[0]==422 for a in ('import','migrate','legacy-edit')))
            try:urlopen(srv.origin+'/index.html',timeout=5);raise AssertionError('unexpected file served')
            except HTTPError as e:check('static asset allowlist excludes application files',e.code==404)
        finally:stop(srv,t)
    finally:s.close()

class LegacyHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_POST(self):self.send_error(405)
    def do_GET(self):
        if self.path.startswith('/api/'):self.send_error(404);return
        return super().do_GET()

def browser(root):
    baseline='3340c75f498ce5ea60452a9bf662ac1ddef314d1'
    archive=root/'baseline.tar'
    with archive.open('wb') as f:subprocess.run(['git','-C',str(ROOT),'archive','--format=tar',baseline],stdout=f,check=True)
    old_dir=root/'old';old_dir.mkdir()
    with tarfile.open(archive) as f:f.extractall(old_dir,filter='data')
    old=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(LegacyHandler,directory=str(old_dir)))
    ot=threading.Thread(target=old.serve_forever,daemon=True);ot.start()
    old_origin=f'http://127.0.0.1:{old.server_port}'
    s=CleanSession();sid=s.sid;k=next(iter(s.registry['labs']));srv,t=start(s)
    try:
        with sync_playwright() as p:
            b=p.chromium.launch(executable_path=shutil.which('chromium') or None)
            try:
                c=b.new_context(viewport={'width':390,'height':844},service_workers='block')
                allowed=[srv.origin+'/',old_origin+'/']
                c.route('**/*',lambda route:route.continue_() if route.request.url.startswith(tuple(allowed)) else route.abort())
                url=srv.origin+'/#'+srv.token
                a=c.new_page();d=c.new_page()
                for page in (a,d):
                    page.goto(url,wait_until='domcontentloaded');page.get_by_text('Connected to clean synthetic storage.',exact=True).wait_for()
                    assert page.locator('#revision').inner_text()=='1'
                check('two real browser tabs load fresh clean workspace',True)
                a.locator('#value').fill('synthetic-first-tab')
                a.locator('#save').click();a.get_by_text('Saved successfully.',exact=True).wait_for()
                check('single Save commits one revision',a.locator('#revision').inner_text()=='2')
                d.locator('#key').select_option('synthetic-zone');d.locator('#value').fill('synthetic-stale-tab')
                d.locator('#save').click();d.get_by_text('Stale draft retained. Refresh and review before new save.',exact=True).wait_for()
                check('stale tab cannot overwrite and pending draft visible',d.locator('#revision').inner_text()=='2' and 'synthetic-stale-tab' in d.locator('#drafts').inner_text() and d.locator('#save').is_disabled())
                d.reload();d.get_by_text('Connected to clean synthetic storage.',exact=True).wait_for()
                check('stale draft survives real reload','synthetic-stale-tab' in d.locator('#drafts').inner_text())
                def lost(route):
                    response=route.fetch();assert response.ok;assert response.json()['result']['status']=='SAVED';route.abort('failed')
                a.locator('#key').select_option('synthetic-batch');a.locator('#value').fill('synthetic-lost-reply')
                a.route('**/api/save',lost,times=1);a.locator('#save').click()
                a.get_by_text('Uncertain save. Retry the exact request; saved drafts are retained.',exact=True).wait_for()
                check('lost reply leaves exact retry available',not a.locator('#retry').is_disabled() and get(s,k)['revision']==3)
                a.locator('#retry').click();a.get_by_text('Saved successfully.',exact=True).wait_for()
                check('actual browser retry is idempotent',a.locator('#revision').inner_text()=='3' and get(s,k)['revision']==3)
                before=get(s,k)
                seed=fixture()['legacyState']
                c.add_init_script(script=f"if(location.origin==={json.dumps(old_origin)}&&!localStorage.getItem('clean-synthetic-seeded')){{localStorage.setItem('capsicum-academy-v1',JSON.stringify({json.dumps(seed)}));localStorage.setItem('clean-synthetic-seeded','1')}}")
                for i,path in enumerate(('/archive/v1.0/index.html','/archive/v2.0/index.html','/index.html')):
                    legacy=c.new_page();legacy.on('dialog',lambda x:x.dismiss())
                    legacy.goto(old_origin+path,wait_until='domcontentloaded',timeout=20000)
                    legacy.wait_for_function("typeof state !== 'undefined' && typeof save === 'function'")
                    val='synthetic-old-writer-'+str(i)
                    legacy.evaluate("v=>{state.notes.fixture=v;save()}",val)
                    check('actual legacy page writes only its own origin '+path,legacy.evaluate("JSON.parse(localStorage.getItem('capsicum-academy-v1')).notes.fixture")==val and get(s,k)['head_hash']==before['head_hash'] and get(s,k)['payload']==before['payload'])
                    legacy.close()
                a.locator('#backup').click();a.get_by_text('Recovery copy created.',exact=True).wait_for()
                a.get_by_role('button',name='Recover into new workspace').click();a.get_by_text('Recovered into separate workspace. Original retained.',exact=True).wait_for()
                check('browser recovery retains separate original workspace',a.locator('#lab option').count()==2 and a.locator('#revision').inner_text()=='3' and get(s,k)['head_hash']==before['head_hash'])
                c.close()
                stop(srv,t);s.close();srv=None;s=None
                s=CleanSession(sid);srv,t=start(s);allowed.append(srv.origin+'/')
                fresh=b.new_context(service_workers='block');fresh.route('**/*',lambda route:route.continue_() if route.request.url.startswith(srv.origin+'/') else route.abort())
                page=fresh.new_page();page.goto(srv.origin+'/#'+srv.token);page.get_by_text('Connected to clean synthetic storage.',exact=True).wait_for()
                check('restart and fresh browser recover durable revision and draft',get(s,k)['head_hash']==before['head_hash'] and get(s,k)['drafts']==before['drafts'] and page.locator('#revision').inner_text()=='3')
                fresh.close()
            finally:b.close()
    finally:
        if srv is not None:stop(srv,t)
        if s is not None:s.close()
        old.shutdown();old.server_close();ot.join(timeout=5)

if __name__=='__main__':
    prior=tempfile.tempdir
    with tempfile.TemporaryDirectory(prefix='cap-clean-acceptance-') as tmp:
        root=pathlib.Path(tmp).resolve();tempfile.tempdir=str(root)
        try:
            direct();browser(root)
            print(json.dumps({'status':'PASS','checks':checks,'scope':'generated isolated fixture only; not production integration or CR27 closure'},indent=2))
        finally:tempfile.tempdir=prior
