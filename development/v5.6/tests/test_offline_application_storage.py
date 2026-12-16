"""Capacity, inline writer and offline outbox acceptance on the actual integrated app."""
import copy,json,pathlib,re,shutil,sqlite3,sys,tempfile,uuid
from urllib.request import Request,urlopen
from urllib.error import HTTPError
ROOT=pathlib.Path(__file__).resolve().parents[3]
sys.dont_write_bytecode=True
sys.path.insert(0,str(ROOT/'r4-lab'))
from async_application_storage import OriginalValidator,AsyncAppSession
from offline_application_storage import BoundedPolicy,BoundedServer,generate_offline_app,DOCUMENT_LIMIT,HTTP_LIMIT,DB_LIMIT
from test_application_storage import archive,static,start,stop,origin,context,page,doc,profile,connected,status,LEGACY
from lab import canon,Hold
from playwright.sync_api import sync_playwright

BASE='2aa8624081bab32ff0013615d5ecfe023cf55aca'
checks=[]
def check(label,condition):
    assert condition,label
    checks.append(label);print('PASS '+label,flush=True)
def notice(p,fragment):
    p.locator('#syntheticStorageStatus').filter(has_text=fragment).wait_for(timeout=45000)
    p.wait_for_function("CAP_SYNTH_STORAGE.ready&&!CAP_SYNTH_STORAGE.busy&&!CAP_SYNTH_STORAGE.staging")
def payload(s,k):return status(s,k)['payload']
def rev(s,k):return status(s,k)['revision']
def post(srv,a,p,raw=None,token=None,source=None):
    req=Request(srv.origin+'/api/'+a,method='POST',data=raw if raw is not None else json.dumps(p,ensure_ascii=False,separators=(',',':')).encode(),headers={'Content-Type':'application/json','Origin':source or srv.origin,'X-R4-Token':token or srv.token})
    try:
        with urlopen(req,timeout=45) as response:return response.status,json.load(response)
    except HTTPError as e:return e.code,json.load(e)
def request(st,document):
    return dict(lab=st['lab'],revision=st['revision'],head_hash=st['head_hash'],request_id=uuid.uuid4().hex,document=document)
def browser_context(p,folder):
    c=p.chromium.launch_persistent_context(str(folder),executable_path=shutil.which('chromium') or None,viewport={'width':390,'height':844},service_workers='allow')
    c.route(re.compile(r'^https?://(?!127\.0\.0\.1:)'),lambda r:r.abort())
    return c
def open_page(c,url):
    a=page(c,url);connected(a);return a
def review_local(a,kind):
    a.get_by_role('button',name='List retained local synthetic requests',exact=True).click();notice(a,'Local synthetic outbox listed.')
    opt=a.locator('#syntheticOutbox option').filter(has_text=kind+' · revision')
    assert opt.count()==1,(kind,a.locator('#syntheticOutbox').inner_text())
    a.locator('#syntheticOutbox').select_option(opt.get_attribute('value'))
    a.get_by_role('button',name='Review selected local synthetic request',exact=True).click();notice(a,'Exact local request displayed')
    return json.loads(a.locator('#syntheticOutboxPreview').inner_text())
def submit(a):
    a.get_by_role('button',name='Submit reviewed local synthetic request',exact=True).click()
    a.wait_for_function("!CAP_SYNTH_STORAGE.busy&&!CAP_SYNTH_STORAGE.uncertain",timeout=45000)
def reload_authority(a):
    a.get_by_role('button',name='Reload committed synthetic state',exact=True).click();notice(a,'Committed synthetic revision loaded.')
def run(acorn):
    prior=tempfile.tempdir
    with tempfile.TemporaryDirectory(prefix='cap-offline-app-') as tmp:
        root=pathlib.Path(tmp).resolve();tempfile.tempdir=str(root)
        try:
            original=root/'original';generated=root/'generated';legacy=root/'legacy'
            archive(BASE,original);archive(BASE,generated);archive(LEGACY,legacy)
            generate_offline_app(generated,acorn)
            inv=json.loads((generated/'__synthetic_writer_inventory.json').read_text())
            check('seven inline controls and two calculator input handlers bound',inv['inlineBound']==7 and inv['calculatorInputBound']==2)
            check('original R2 worker cloud and scientific sources unchanged',all((original/f).read_bytes()==(generated/f).read_bytes() for f in ('v5/r2-safety.js','sw.js','cloud/config530.js','cloud/sync530.js','v5/genetics5514.js','v5/validation550.js')))
            osrv=static(original);ot=start(osrv);lsrv=static(legacy);lt=start(lsrv);validator=None
            try:
                validator=OriginalValidator(origin(osrv))
                with sync_playwright() as p:
                    b=p.chromium.launch(executable_path=shutil.which('chromium') or None)
                    try:
                        c0=context(b);held=page(c0,origin(osrv)+'/?view=farm5');held.evaluate("go('farm5')");fresh=doc(held)
                        check('original held application remains read-only',held.evaluate('save()===false'));c0.close()
                    finally:b.close()
                    policy=BoundedPolicy(fresh,validator);s=AsyncAppSession(policy);k=next(iter(s.registry['labs']))
                    srv=BoundedServer(s,generated);st=start(srv);c=None
                    try:
                        url=srv.origin+'/?view=farm5';folder=root/'browser-profile'
                        c=browser_context(p,folder);a=open_page(c,url)
                        check('generated app still uses R2 global save fallback',a.evaluate('save()===false') and rev(s,k)==1)
                        profile(a);a.locator('#v5profileStatus').filter(has_text='Profile and DPR assumptions saved.').wait_for();notice(a,'Synthetic revision 2 saved.')
                        # Genuine browser-offline mode; no network request can commit.
                        c.set_offline(True)
                        a.evaluate("go('farm5')");a.locator('#v5target').fill('43')
                        a.get_by_role('button',name='Save profile and apply to DPR').click()
                        notice(a,'Exact request retained locally.')
                        check('offline save retains exact request without claiming committed',rev(s,k)==2 and a.evaluate('CAP_SYNTH_STORAGE.uncertain') and 'Not persisted' in a.locator('#v5profileStatus').inner_text())
                        c.close();c=None
                        # New Chromium process, same generated disk profile, network restored.
                        c=browser_context(p,folder);a=open_page(c,url)
                        d=review_local(a,'request')
                        check('offline request survives browser process restart',d['legacyState']['v38']['production50']['settings']['target']==43 and rev(s,k)==2)
                        submit(a)
                        check('explicit replay commits original offline request once',rev(s,k)==3 and payload(s,k)['legacyState']['v38']['production50']['settings']['target']==43)
                        reload_authority(a)
                        check('verified terminal replay clears exact local request',a.locator('#syntheticOutbox option').count()==0)
                        # Actual inline controls retain a browser-local draft without network.
                        c.set_offline(True);a.evaluate("go('plan')")
                        field=a.locator('input[onchange*="state.start"]');field.fill('2026-12-01')
                        notice(a,'Synthetic edit retained locally')
                        check('actual inline timetable edit stages offline without server commit',rev(s,k)==3)
                        c.close();c=None;c=browser_context(p,folder);a=open_page(c,url)
                        d=review_local(a,'stage');check('inline staged edit survives browser restart',d['legacyState']['start']=='2026-12-01')
                        submit(a);check('reviewed inline stage commits exact original document',rev(s,k)==4 and payload(s,k)['legacyState']['start']=='2026-12-01')
                        reload_authority(a)
                        # Synchronous calculator rendering is preserved, but no hidden save.
                        before=rev(s,k);a.evaluate("go('dpr')")
                        check('calculator rendering does not trigger a write',rev(s,k)==before)
                        a.locator('#d_price').fill('61');notice(a,'Synthetic edit retained locally')
                        a.get_by_role('button',name='Save staged synthetic state',exact=True).click();notice(a,'Synthetic revision '+str(before+1)+' saved.')
                        check('calculator edit explicit commit persists original assumptions',payload(s,k)['legacyState']['v3']['dpr']['price']==61)
                        # An offline request must not overwrite a competing committed tab.
                        before=rev(s,k);c.set_offline(True)
                        a.evaluate("go('farm5')");a.locator('#v5target').fill('44')
                        a.get_by_role('button',name='Save profile and apply to DPR').click();notice(a,'Exact request retained locally.')
                        c.close();c=None
                        other=browser_context(p,root/'competing-profile')
                        try:
                            x=open_page(other,url);x.locator('#v5target').fill('45')
                            x.get_by_role('button',name='Save profile and apply to DPR').click();notice(x,'Synthetic revision '+str(before+1)+' saved.')
                        finally:other.close()
                        c=browser_context(p,folder);a=open_page(c,url);d=review_local(a,'request')
                        check('retained offline request preserves original base after competing commit',d['legacyState']['v38']['production50']['settings']['target']==44 and rev(s,k)==before+1)
                        submit(a);notice(a,'Stale synthetic draft retained.')
                        check('offline stale replay cannot overwrite competing commit',rev(s,k)==before+1 and payload(s,k)['legacyState']['v38']['production50']['settings']['target']==45 and any(x['committed_rev'] is None and json.loads(x['target'])==d for x in status(s,k)['drafts']))
                        reload_authority(a)
                        # Dynamic large document via the real generated application save.
                        before=rev(s,k)
                        a.evaluate("()=>{state.notes['synthetic-capacity']='S'.repeat(500000)}")
                        a.get_by_role('button',name='Save staged synthetic state',exact=True).click();notice(a,'Synthetic revision '+str(before+1)+' saved.')
                        check('actual browser save exceeds old limit and preserves 500 KB',len(payload(s,k)['legacyState']['notes']['synthetic-capacity'])==500000)
                        # Exact canonical boundary through authenticated existing HTTP interface.
                        st0=status(s,k);big=copy.deepcopy(st0['payload']);big['legacyState']['notes']['synthetic-capacity']=''
                        big['legacyState']['notes']['synthetic-capacity']='X'*(DOCUMENT_LIMIT-len(canon(big).encode()))
                        assert len(canon(big).encode())==DOCUMENT_LIMIT
                        q=request(st0,big);code,reply=post(srv,'save-document',q)
                        check('exact 1 MB document accepted via bounded gateway',code==200 and reply['result']['status']=='SAVED' and payload(s,k)==big)
                        code,reply2=post(srv,'save-document',q)
                        check('large request exact retry does not duplicate revision',code==200 and reply2==reply and rev(s,k)==st0['revision']+1)
                        too=copy.deepcopy(big);too['legacyState']['notes']['synthetic-capacity']+='Y';st1=status(s,k)
                        code,_=post(srv,'save-document',request(st1,too))
                        check('document limit plus one byte rejected without mutation',code==422 and status(s,k)['head_hash']==st1['head_hash'])
                        code,_=post(srv,'save-document',{},raw=b'x'*(HTTP_LIMIT+1))
                        check('HTTP capacity rejects oversized request before parsing',code==413 and status(s,k)['head_hash']==st1['head_hash'])
                        code,_=post(srv,'status',{'lab':k},token='wrong')
                        code2,_=post(srv,'status',{'lab':k},source='http://example.invalid')
                        check('larger gateway retains token and origin authorization',code==403 and code2==403)
                        check('validation cache bounded by bytes and count',policy.cache_bytes<=8_000_000 and len(policy.verified)<=512)
                        # Verify the larger authority remains recoverable under the unchanged engine backup ceiling.
                        bk=s.action('backup',{'lab':k,'confirm':'CREATE SYNTHETIC RECOVERY COPY'})
                        check('large database backup verified within bounded limit',bk['manifest']['bytes']<=DB_LIMIT)
                        rk=s.action('recover',{'lab':k,'backup':bk['backup'],'confirm':'RECOVER TO NEW SYNTHETIC LAB'})['lab']
                        check('large verified recovery preserves all data and original authority',payload(s,rk)==big and status(s,rk)['head_hash']==st1['head_hash'] and status(s,k)['head_hash']==st1['head_hash'])
                        # Force a tiny separate generated database budget to exercise hard page limit.
                        quota_policy=BoundedPolicy(fresh,validator);quota_policy.Lab.max_db_bytes=300000
                        qs=AsyncAppSession(quota_policy);qk=next(iter(qs.registry['labs']))
                        try:
                            qst=status(qs,qk);qd=copy.deepcopy(qst['payload']);qd['legacyState']['notes']['synthetic-quota']='Z'*400000
                            try:qs.action('save-document',request(qst,qd));raise AssertionError('quota exceeded without rejection')
                            except (sqlite3.Error,Hold):pass
                            check('database capacity failure rolls back and preserves prior head',status(qs,qk)['head_hash']==qst['head_hash'])
                        finally:qs.close()
                        check('legacy store and cloud remain held in integrated browser',a.evaluate("""async()=>{let blocked=false;try{await CAP5_APPLY_SYNC({},{});}catch{blocked=true}return blocked&&localStorage.getItem('capsicum-academy-v1')===null&&!navigator.serviceWorker.controller&&!CAP530.validConfig({enabled:true,url:'https://ybvahrmdkyhofytiwtvn.supabase.co',publishableKey:'sb_publishable_syntheticfixture123456789'})}"""))
                        check('scientific HOLD unchanged',a.evaluate("CAP5494_LABELS.rows.filter(r=>r.operational.approved).length===0&&CAP5495_MATRIX.every(r=>r.intervalDays===null)&&CAP5514.cultivar==='HOLD'"))
                    finally:
                        if c is not None:c.close()
                        stop(srv,st);s.close()
            finally:
                if validator is not None:validator.close()
                stop(osrv,ot);stop(lsrv,lt)
            print(json.dumps({'status':'PASS','checks':checks,'document_limit':DOCUMENT_LIMIT,'http_limit':HTTP_LIMIT,'db_limit':DB_LIMIT,'scope':'generated actual app, offline outbox recovery after reconnect; no offline cold-launch or production cutover'},indent=2))
        finally:tempfile.tempdir=prior
if __name__=='__main__':run(pathlib.Path(sys.argv[1]).resolve())
