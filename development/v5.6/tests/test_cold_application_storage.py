"""Actual integrated Academy cold launch and additional writer acceptance."""
import json,pathlib,re,shutil,sys,tempfile
ROOT=pathlib.Path(__file__).resolve().parents[3]
sys.dont_write_bytecode=True
sys.path.insert(0,str(ROOT/'r4-lab'))
from async_application_storage import OriginalValidator,AsyncAppSession
from offline_application_storage import BoundedPolicy
from cold_application_storage import ColdServer,generate_cold_app
from test_application_storage import archive,static,start,stop,origin,context,page,doc,profile,connected,status,LEGACY
from test_offline_application_storage import browser_context,open_page,review_local,submit,reload_authority,notice
from playwright.sync_api import sync_playwright

BASE='7f42b373c5f5ba833fdb4773a4e478bb95cd02ab'
checks=[]
def check(label,condition):
    assert condition,label
    checks.append(label);print('PASS '+label,flush=True)
def rev(s,k):return status(s,k)['revision']
def payload(s,k):return status(s,k)['payload']
def fill(a,prefix,values):
    for key,value in values.items():a.locator('#'+prefix+key).fill(str(value))
def click(a,name):a.get_by_role('button',name=name,exact=True).click()
def committed(a,s,k,before,key):
    notice(a,'Synthetic revision '+str(before+1)+' saved.')
    check('actual writer commits '+key,rev(s,k)==before+1 and key in payload(s,k)['legacyState']['v5'])
def extra_writers(a,s,k):
    a.evaluate("cap5OpenMission('operate')")
    a.locator('#cap512-operating').wait_for()
    fill(a,'cap512',{'date':'2026-12-05','scope':'SYNTHETIC house','note':'SYNTHETIC inspection evidence'})
    a.locator('#cap512stage').select_option('6')
    a.locator('#cap512task0').check();a.locator('#cap512task4').check()
    before=rev(s,k);click(a,'Save inspection');committed(a,s,k,before,'operating512')
    a.locator('#cap512status').filter(has_text='2 / 5 reviewed').wait_for()
    a.evaluate("cap5OpenMission('lab')")
    a.locator('#cap514-lab').wait_for()
    fill(a,'cap514',{'ph':7.5,'ec':1,'na':45.9796,'ca':40.078,'mg':24.305,'alk':150,'hco':183.0504,'co':0})
    click(a,'Interpret water report')
    fill(a,'cap514',{'date':'2026-12-05','scope':'SYNTHETIC water zone','method':'SYNTHETIC report','note':'SYNTHETIC measured fixture'})
    before=rev(s,k);click(a,'Save actual lab observation');committed(a,s,k,before,'lab514')
    a.locator('#cap514saveOut').filter(has_text='saved locally').wait_for()
    click(a,'Save actual lab observation');a.locator('#cap514saveOut').filter(has_text='already saved').wait_for()
    check('actual lab duplicate is rejected without extra revision',rev(s,k)==before+1)
    a.evaluate("cap5OpenMission('research')")
    a.locator('#cap516-research').wait_for()
    today=a.evaluate("new Date(Date.now()+19800000).toISOString().slice(0,10)")
    fill(a,'cap516',{'name':'SYNTHETIC research','scope':'SYNTHETIC scope','cultivar':'SYNTHETIC cultivar','start':today,'end':today,'plotArea':10,'control':'SYNTHETIC A','treatment':'SYNTHETIC B','units':'Four synthetic independent pairs','stop':'SYNTHETIC stop'})
    click(a,'Randomize four paired blocks')
    a.locator('#cap516independent').check()
    before=rev(s,k);click(a,'Save pre-trial plan');committed(a,s,k,before,'research516')
    a.locator('#cap516planOut').filter(has_text='Plan saved locally').wait_for()
    a.evaluate("go('subsidy')")
    a.locator('#cap523-subsidy').wait_for()
    fill(a,'cap523',{'actual':1300000,'cultivation':200000,'area':1000,'eventDate':'2026-12-05','evidence':'SYNTHETIC enquiry'})
    a.locator('#cap523docland').check()
    before=rev(s,k);click(a,'Add evidence event');committed(a,s,k,before,'sub523')
    a.locator('#cap523events').filter(has_text='SYNTHETIC enquiry').wait_for()
    a.evaluate("go('equipment')")
    a.locator('#cap526-proc').wait_for()
    fill(a,'cap526',{'name':'SYNTHETIC purchase package','scope':'SYNTHETIC scope','need':'2026-12-10','budget':20000,'years':5,'discount':0})
    a.locator('#cap526category').select_option('Irrigation / fertigation')
    a.locator('#cap526bucket').select_option('irrigation')
    before=rev(s,k);click(a,'Save purchase package');committed(a,s,k,before,'proc526')
    fill(a,'cap526',{'item':'SYNTHETIC item','qty':100,'spec':'SYNTHETIC specification'})
    before=rev(s,k);click(a,'Add required item');committed(a,s,k,before,'proc526')
    check('actual procurement line linked to package',len(payload(s,k)['legacyState']['v5']['proc526']['plans'][0]['lines'])==1)
    a.evaluate("go('farm5')")
    a.locator('#cap527root').wait_for()
    fill(a,'cap527',{'taskScope':'SYNTHETIC zone','taskWorker':'SYNTHETIC worker','due':'2026-12-02','planned':2,'taskNote':'SYNTHETIC quality'})
    before=rev(s,k);click(a,'Assign task');committed(a,s,k,before,'ops527')
    fill(a,'cap527',{'doneDate':'2026-12-02','doneHours':2,'output':100,'outputUnit':'plants','doneEvidence':'SYNTHETIC complete'})
    before=rev(s,k);click(a,'Record task completion');committed(a,s,k,before,'ops527')
    check('actual task completion persists',payload(s,k)['legacyState']['v5']['ops527']['tasks'][0]['done'] is not None)

def cold_page(c,url,expected):
    a=c.new_page();a.on('dialog',lambda d:d.accept())
    response=a.goto(url,wait_until='domcontentloaded',timeout=60000)
    assert response and response.ok and response.from_service_worker
    a.wait_for_function('window.CAP_SYNTH_STORAGE?.ready&&CAP_SYNTH_STORAGE.offlineBoot',timeout=45000)
    a.locator('#syntheticStorageStatus').filter(has_text='Offline cached revision').wait_for()
    check('offline navigation served by verified worker with cached committed head',a.evaluate('CAP5_SNAPSHOT()')==expected and a.evaluate('!navigator.onLine'))
    return a

def run(acorn):
    prior=tempfile.tempdir
    with tempfile.TemporaryDirectory(prefix='cap-cold-app-') as tmp:
        root=pathlib.Path(tmp).resolve();tempfile.tempdir=str(root)
        try:
            original=root/'original';generated=root/'generated';legacy=root/'legacy'
            archive(BASE,original);archive(BASE,generated);archive(LEGACY,legacy)
            generate_cold_app(generated,acorn)
            check('checked-in R2 and worker bytes retained in generated archive',all((original/f).read_bytes()==(generated/f).read_bytes() for f in ('v5/r2-safety.js','sw.js','cloud/config530.js','cloud/sync530.js','v5/genetics5514.js','v5/validation550.js')))
            probe=(legacy/'archive/v1.0/index.html').read_bytes()
            osrv=static(original);ot=start(osrv);validator=None
            try:
                validator=OriginalValidator(origin(osrv))
                with sync_playwright() as p:
                    b=p.chromium.launch(executable_path=shutil.which('chromium') or None)
                    try:
                        ctx=context(b);a=page(ctx,origin(osrv)+'/?view=farm5');a.evaluate("go('farm5')");fresh=doc(a)
                        check('unchanged original still refuses save',a.evaluate('save()===false'));ctx.close()
                    finally:b.close()
                    s=AsyncAppSession(BoundedPolicy(fresh,validator));k=next(iter(s.registry['labs']))
                    srv=ColdServer(s,generated,probe);st=start(srv);port=srv.server_port;folder=root/'browser-profile';c=None
                    try:
                        url=srv.origin+'/?view=farm5'
                        c=browser_context(p,folder);a=open_page(c,url)
                        profile(a);notice(a,'Synthetic revision 2 saved.')
                        expected=payload(s,k);head=status(s,k)['head_hash']
                        click(a,'Prepare verified offline application')
                        a.locator('#syntheticStorageStatus').filter(has_text='Verified offline application assets ready.').wait_for(timeout=100000)
                        a.wait_for_function('!CAP_SYNTH_STORAGE.busy')
                        check('generated asset-only worker activated',a.evaluate("navigator.serviceWorker.controller.scriptURL.endsWith('/__synthetic_assets_worker.js')"))
                        keys=a.evaluate("""async n=>(await (await caches.open(n)).keys()).map(r=>new URL(r.url).pathname).sort()""",srv.cache_name)
                        check('complete exact manifest cached; no API, capability, original worker or legacy probe',keys==sorted(srv.manifest) and not any(x.startswith('/api/') or x in ('/__synthetic_capability','/sw.js','/__legacy_probe.html') for x in keys))
                        check('cached bridge has no capability token',srv.token not in a.evaluate("""async n=>await (await (await caches.open(n)).match('/__synthetic_storage_bridge.js')).text()""",srv.cache_name))
                        # Actual pinned v1 page writes its own legacy key on the same generated origin.
                        old=c.new_page();old.goto(srv.origin+'/__legacy_probe.html',wait_until='domcontentloaded')
                        old.wait_for_function("typeof state !== 'undefined' && typeof save === 'function'")
                        old.evaluate("()=>{state.notes.fixture='SYNTHETIC same-origin old writer';save()}")
                        check('real same-origin legacy writer changes legacy key, not new authority',old.evaluate("JSON.parse(localStorage.getItem('capsicum-academy-v1')).notes.fixture")=='SYNTHETIC same-origin old writer' and status(s,k)['head_hash']==head and a.evaluate('CAP5_SNAPSHOT()')==expected)
                        c.close();c=None;stop(srv,st);srv=None
                        # Actual server stopped and a new Chromium process launched in offline mode.
                        c=browser_context(p,folder);c.set_offline(True);a=cold_page(c,url,expected)
                        check('cold launch ignores same-origin old legacy state',a.evaluate("state.notes.fixture!=='SYNTHETIC same-origin old writer'"))
                        a.evaluate("go('education5')")
                        a.locator('#cap517-university').wait_for()
                        check('actual educational module available offline',a.locator('#cap517chapter').count()==1)
                        a.evaluate("go('farm5')");a.locator('#v5target').fill('43')
                        click(a,'Save profile and apply to DPR');notice(a,'Exact request retained locally.')
                        check('cold-launched app persists offline edit locally, not authority',rev(s,k)==2 and a.evaluate('CAP_SYNTH_STORAGE.uncertain'))
                        c.close();c=None;c=browser_context(p,folder);c.set_offline(True);a=cold_page(c,url,expected)
                        d=review_local(a,'request')
                        check('exact request survives second offline process restart',d['legacyState']['v38']['production50']['settings']['target']==43 and rev(s,k)==2)
                        srv=ColdServer(s,generated,probe,port=port);st=start(srv)
                        c.set_offline(False);submit(a);reload_authority(a)
                        check('reconnected exact request commits once, token obtained anew',rev(s,k)==3 and payload(s,k)['legacyState']['v38']['production50']['settings']['target']==43 and a.locator('#syntheticOutbox option').count()==0)
                        # Additional actual writer tests on the same integrated app.
                        extra_writers(a,s,k)
                        check('all added writer records survive app reload',a.reload(wait_until='domcontentloaded').ok)
                        connected(a);saved=payload(s,k)
                        check('reload reads entire latest combined model',a.evaluate('CAP5_SNAPSHOT()')==saved)
                        check('science and cloud HOLD unchanged',a.evaluate("""async()=>{let blocked=false;try{await CAP5_APPLY_SYNC({},{});}catch{blocked=true}return blocked&&!CAP530.validConfig({enabled:true,url:'https://example.invalid',publishableKey:'sb_publishable_syntheticfixture123456789'})&&CAP5494_LABELS.rows.filter(r=>r.operational.approved).length===0&&CAP5495_MATRIX.every(r=>r.intervalDays===null)&&CAP5514.cultivar==='HOLD'}"""))
                        # Corruption tests: never treat modified cached bytes as valid assets.
                        code=a.evaluate("""async n=>{const cache=await caches.open(n),key=location.origin+'/v3.js',original=await cache.match(key);await cache.put(key,new Response('tampered fixture',{headers:{'Content-Type':'text/javascript'}}));try{return (await fetch('/v3.js',{cache:'no-store'})).status}finally{await cache.put(key,original)}}""",srv.cache_name)
                        check('modified static asset rejected by worker hash check',code==503)
                        a.evaluate("""async()=>{await new Promise((resolve,reject)=>{const r=indexedDB.open('capsicum-synthetic-verified-snapshot-v1',1);r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,t=db.transaction('heads','readwrite'),o=t.objectStore('heads'),q=o.getAll();q.onsuccess=()=>{for(const v of q.result)o.put({...v,checksum:'0'.repeat(64)})};t.oncomplete=()=>{db.close();resolve()};t.onerror=()=>reject(t.error)}})}""")
                        c.close();c=None;stop(srv,st);srv=None
                        c=browser_context(p,folder);c.set_offline(True)
                        a=c.new_page();a.goto(url,wait_until='domcontentloaded')
                        a.wait_for_function("document.getElementById('saveStatus')?.textContent.includes('checksum mismatch')",timeout=45000)
                        check('corrupt cached snapshot fails closed without enabling storage',not a.evaluate('CAP_SYNTH_STORAGE.ready'))
                    finally:
                        if c is not None:c.close()
                        if srv is not None:stop(srv,st)
                        s.close()
            finally:
                if validator is not None:validator.close()
                stop(osrv,ot)
            print(json.dumps({'status':'PASS','checks':checks,'scope':'actual synthetic integrated app, same-origin legacy localStorage probe; not active old-worker or all writer fencing'},indent=2))
        finally:tempfile.tempdir=prior
if __name__=='__main__':run(pathlib.Path(sys.argv[1]).resolve())
