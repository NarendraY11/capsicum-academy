"""Actual application handlers wired to the existing model authority in a disposable build."""
import copy, functools, http.server, json, pathlib, re, shutil, subprocess, sys, tarfile, tempfile, threading
ROOT=pathlib.Path(__file__).resolve().parents[3]
sys.dont_write_bytecode=True
sys.path.insert(0,str(ROOT/'r4-lab'))
from model_storage import GeneratedModelPolicy
from application_storage import AppSession,AppServer,generate_app
from playwright.sync_api import sync_playwright
from lab import digest,Hold

BASE='2c34a1330cc8838d9e84ed86d327ee2326f2bf3e'
LEGACY='3340c75f498ce5ea60452a9bf662ac1ddef314d1'
checks=[]
def check(label,condition):
    assert condition,label
    checks.append(label);print('PASS '+label,flush=True)
def archive(commit,root):
    root.mkdir()
    data=subprocess.check_output(['git','-C',str(ROOT),'archive','--format=tar',commit])
    import io
    with tarfile.open(fileobj=io.BytesIO(data)) as f:f.extractall(root,filter='data')
class Static(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_GET(self):
        if self.path.startswith('/api/'):self.send_error(404);return
        super().do_GET()
    def do_POST(self):self.send_error(405)
def static(root):return http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Static,directory=str(root)))
def start(s):
    t=threading.Thread(target=s.serve_forever,daemon=True);t.start();return t
def stop(s,t):s.shutdown();s.server_close();t.join(timeout=5)
def origin(s):return f'http://127.0.0.1:{s.server_port}'
def context(b):
    c=b.new_context(viewport={'width':390,'height':844},service_workers='allow')
    c.route(re.compile(r'^https?://(?!127\.0\.0\.1:)'),lambda r:r.abort())
    return c
def page(c,url):
    p=c.new_page();p.on('dialog',lambda d:d.accept());p.goto(url,wait_until='domcontentloaded')
    p.wait_for_function("window.CAP521_READY&&!document.querySelector('.shell').inert")
    return p
def doc(p,rows=None):
    return p.evaluate("""rows=>{const b={format:'capsicum-backup-v5',legacyState:JSON.parse(JSON.stringify(state)),structuredRecords:{version:1,records:rows}};CAP5_VALIDATE_BACKUP(b);return b}""",rows or [])
def captured(p):
    return p.evaluate("""async()=>{const r=await CAP_R2.recovery(state);const v=JSON.parse(r.legacyDrafts.at(-1).json);const b={format:'capsicum-backup-v5',legacyState:v,structuredRecords:{version:1,records:[]}};CAP5_VALIDATE_BACKUP(b);return b}""")
def profile(p):
    p.evaluate("go('farm5')")
    p.locator('#v5area').fill('4000');p.locator('#v5target').fill('40')
    p.locator('#v5recovery').fill('90');p.locator('#v5marketable').set_checked(True)
    p.get_by_role('button',name='Save profile and apply to DPR').click()
def journal(p):
    p.evaluate("go('journal')")
    p.locator('#logDate').fill('2026-12-01')
    p.locator('#logType').select_option('Scouting')
    p.locator('#logZone').fill('SYNTHETIC ZONE')
    p.locator('#logText').fill('SYNTHETIC journal observation')
    p.get_by_role('button',name='Save journal entry').click()
ROW=dict(id='synthetic-integration-zone',kind='zone',date='2026-12-01',name='SYNTHETIC integration zone',zone='',batch='',quantity=None,unit='',note='SYNTHETIC only',status='recorded')
def capture(b,url):
    c=context(b);p=page(c,url+'/?view=farm5')
    p.evaluate("go('farm5')")
    fresh=doc(p)
    profile(p)
    check('actual R2 source still refuses profile persistence','Not persisted' in p.locator('#v5profileStatus').inner_text())
    prof=captured(p)
    journal(p);jr=captured(p)
    # Rendering may add module defaults; use the actual live state at structured entry.
    row=doc(p,[ROW])
    draft=copy.deepcopy(row);draft['legacyState']['notes']['synthetic-integration']='SYNTHETIC retained draft हिन्दी'
    p.evaluate("p=>CAP5_VALIDATE_BACKUP(p)",draft)
    cases={'fresh':fresh,'profile':prof,'journal':jr,'structured':row,'draft':draft}
    check('generated cases stay inside the actual gateway body bound',all(len(json.dumps(v,ensure_ascii=False).encode())<14000 for v in cases.values()))
    check('actual held source generated five validated application documents',len(cases)==5 and prof['legacyState']['v3']['dpr']['area']==4000 and jr['legacyState']['log'][-1]['text']=='SYNTHETIC journal observation')
    check('held source browser never persisted generated farm data',p.evaluate("localStorage.getItem('capsicum-academy-v1')===null"))
    c.close();return cases
def status(s,k):return s.action('status',{'lab':k})
def connected(p):p.wait_for_function("window.CAP_SYNTH_STORAGE?.ready===true");p.locator('#syntheticStorageStatus').filter(has_text='Synthetic storage connected at revision').wait_for()
def main():
    previous=tempfile.tempdir
    with tempfile.TemporaryDirectory(prefix='capsicum-app-storage-') as tmp:
        root=pathlib.Path(tmp).resolve();tempfile.tempdir=str(root)
        try:
            original=root/'original';generated=root/'generated';legacy=root/'legacy'
            archive(BASE,original);archive(BASE,generated);archive(LEGACY,legacy)
            generate_app(generated)
            original_server=static(original);ot=start(original_server)
            old_server=static(legacy);lt=start(old_server)
            try:
                with sync_playwright() as p:
                    b=p.chromium.launch(executable_path=shutil.which('chromium') or None)
                    try:
                        cases=capture(b,origin(original_server))
                        policy=GeneratedModelPolicy(cases);s=AppSession(policy);k=next(iter(s.registry['labs']))
                        app=AppServer(s,generated);at=start(app)
                        try:
                            c=context(b);url=app.origin+'/?view=farm5'
                            a=page(c,url);connected(a);stale=page(c,url);connected(stale)
                            check('actual generated app connected to fresh authority and R2 object unchanged',status(s,k)['revision']==1 and a.evaluate("Object.isFrozen(CAP_R2)&&!Object.getOwnPropertyDescriptor(window,'CAP_R2').writable"))
                            profile(a)
                            check('original profile UI reports saved only after committed revision',a.locator('#v5profileStatus').inner_text().startswith('Profile and DPR assumptions saved.') and status(s,k)['revision']==2 and status(s,k)['payload']==cases['profile'])
                            profile(stale)
                            check('actual stale tab cannot overwrite; durable conflict retained','Not persisted' in stale.locator('#v5profileStatus').inner_text() and status(s,k)['revision']==2 and any(d['committed_rev'] is None for d in status(s,k)['drafts']))
                            journal(a)
                            check('original journal UI save commits complete document',status(s,k)['revision']==3 and status(s,k)['payload']==cases['journal'])
                            a.evaluate("r=>CAP5_ADD_ROW(r)",ROW)
                            check('actual structured add/read entrypoints use new authority',status(s,k)['revision']==4 and status(s,k)['payload']==cases['structured'] and a.evaluate('CAP5_ROWS()')==[ROW])
                            check('actual snapshot entrypoint reads committed combined data',a.evaluate('CAP5_SNAPSHOT()')==cases['structured'])
                            a.evaluate("()=>{state.notes['synthetic-integration']='SYNTHETIC retained draft हिन्दी'}")
                            a.get_by_role('button',name='Retain synthetic draft',exact=True).click()
                            a.locator('#syntheticStorageStatus').filter(has_text='Synthetic draft retained. Not committed.').wait_for()
                            check('actual application state retained as durable draft without advancing head',status(s,k)['revision']==4 and any(d['committed_rev'] is None and json.loads(d['target'])==cases['draft'] for d in status(s,k)['drafts']))
                            a.reload(wait_until='domcontentloaded');connected(a)
                            check('actual reload reads committed authority not unsaved draft',a.evaluate('CAP5_SNAPSHOT()')==cases['structured'])
                            a.get_by_role('button',name='Review current retained synthetic draft',exact=True).click()
                            check('exact retained draft review survives reload','SYNTHETIC retained draft' in a.locator('#syntheticDraftPreview').inner_text())
                            a.get_by_role('button',name='Finish reviewed synthetic draft',exact=True).click()
                            a.locator('#syntheticStorageStatus').filter(has_text='Reviewed synthetic draft committed.').wait_for()
                            check('actual reviewed draft commit preserves Unicode and complete payload',status(s,k)['revision']==5 and status(s,k)['payload']==cases['draft'])
                            a.evaluate('cap5Export()')
                            check('actual backup entrypoint creates verified recovery copy',len(status(s,k)['backups'])==1)
                            original_head=status(s,k)['head_hash']
                            a.get_by_role('button',name='Recover into separate synthetic workspace',exact=True).click()
                            a.locator('#syntheticStorageStatus').filter(has_text='Recovered separate synthetic workspace; original retained.').wait_for()
                            check('recovery uses separate authority and exact same committed payload',len(s.registry['labs'])==2 and status(s,k)['head_hash']==original_head and a.evaluate('CAP5_SNAPSHOT()')==cases['draft'])
                            old=page(c,origin(old_server)+'/index.html')
                            old.evaluate("()=>{state.notes.fixture='synthetic-old-integration';save()}")
                            check('actual historical writer cannot modify new authority',old.evaluate("JSON.parse(localStorage.getItem('capsicum-academy-v1')).notes.fixture")=='synthetic-old-integration' and status(s,k)['head_hash']==original_head)
                            check('generated app does not write legacy browser store',a.evaluate("localStorage.getItem('capsicum-academy-v1')===null"))
                            check('cloud and arbitrary restore entrypoints remain held',a.evaluate("""async()=>{let blocked=false;try{await CAP5_APPLY_SYNC({},{});}catch{blocked=true}return blocked&&!CAP530.validConfig({enabled:true,url:'https://ybvahrmdkyhofytiwtvn.supabase.co',publishableKey:'sb_publishable_syntheticfixture123456789'})&&!navigator.serviceWorker.controller}"""))
                            check('scientific operational HOLD remains unchanged',a.evaluate("CAP5494_LABELS.rows.filter(r=>r.operational.approved).length===0&&CAP5495_MATRIX.every(r=>r.intervalDays===null)&&CAP5514.cultivar==='HOLD'"))
                            c.close()
                        finally:stop(app,at);s.close()
                    finally:b.close()
            finally:stop(original_server,ot);stop(old_server,lt)
            print(json.dumps({'status':'PASS','checks':checks,'scope':'actual generated Build 04 UI handlers with closed synthetic cases, not full runtime cutover or CR27 closure'},indent=2))
        finally:tempfile.tempdir=previous
if __name__=='__main__':main()
