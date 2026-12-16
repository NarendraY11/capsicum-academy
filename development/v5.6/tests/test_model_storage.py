"""Real application model validation and isolated whole-document storage acceptance."""
import copy, functools, http.server, json, pathlib, shutil, sys, tempfile, threading, uuid
from unittest.mock import patch
ROOT=pathlib.Path(__file__).resolve().parents[3]
sys.dont_write_bytecode=True
sys.path.insert(0,str(ROOT/'r4-lab'))
from model_storage import GeneratedModelPolicy,ModelSession,ModelServer
from lab import Hold, digest, fixture as original_fixture
from capture_model_fixtures import capture
from playwright.sync_api import sync_playwright

checks=[]
def check(label,condition):
    assert condition,label
    checks.append(label);print('PASS '+label,flush=True)
def reject(fn):
    try:fn()
    except Hold:return True
    return False
def serve(server):
    t=threading.Thread(target=server.serve_forever,daemon=True);t.start();return t
def stop(server,t):
    server.shutdown();server.server_close();t.join(timeout=5)
class Static(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
    def do_GET(self):
        if self.path.startswith('/api/'):self.send_error(404);return
        super().do_GET()
    def do_POST(self):self.send_error(405)

MODULES={'operating512','lab514','ipm515','research516','university517','econ521','eng522','sub523','market524','crm525','proc526','ops527'}
KINDS={'zone','batch','task','observation','irrigation','harvest','labour','inventory','expense','sale','payment'}
DETAILS={'irrigation','scouting','harvest','labour','inventory','maintenance','purchase','expense','sale','payment'}
def generated(out):
    fresh={'format':'capsicum-backup-v5','legacyState':dict(done={},answers={},notes={},checks={},start='',log=[]),'structuredRecords':dict(version=1,records=[])}
    pages=json.loads((out/'page-fixture.json').read_text())
    ops=json.loads((out/'operations-fixture.json').read_text())
    check('all twelve explicitly validated v5 submodels present in actual generated snapshot',MODULES<=set(pages['legacyState']['v5']))
    # Coverage for the actual base row kinds and typed ledger details, using only labelled test data.
    ledger=copy.deepcopy(fresh);rows=ledger['structuredRecords']['records']
    def row(id,kind,detail=None,zone='synthetic-zone',batch='synthetic-batch'):
        r=dict(id=id,kind=kind,date='2026-12-01',name='SYNTHETIC '+id,note='SYNTHETIC fixture only',zone=zone,batch=batch,quantity=None,unit='',status='recorded')
        if detail is not None:r['detail']=detail
        rows.append(r)
    row('synthetic-zone','zone',zone='',batch='')
    row('synthetic-batch','batch',batch='')
    row('synthetic-task','task')
    row('synthetic-irrigation','irrigation',dict(type='irrigation',litres=1,minutes=1,pressure=1))
    row('synthetic-scouting','observation',dict(type='scouting',pest='SYNTHETIC',plants=2,affected=1,action='TEST observation'))
    row('synthetic-harvest','harvest',dict(type='harvest',gross=10,accepted=9,color='TEST',reject='TEST'))
    row('synthetic-labour','labour',dict(type='labour',worker='SYNTHETIC',days=1,rate=10,paid=10))
    row('synthetic-inventory','inventory',dict(type='inventory',item='SYNTHETIC',unit='kg',direction='receipt',qty=1))
    row('synthetic-maintenance','observation',dict(type='maintenance',equipment='SYNTHETIC',work='TEST',next='2026-12-02'))
    row('synthetic-purchase','expense',dict(type='purchase',vendor='SYNTHETIC',reference='TEST',amount=1))
    row('synthetic-expense','expense',dict(type='expense',category='TEST',amount=1))
    row('synthetic-sale','sale',dict(type='sale',buyer='SYNTHETIC',invoice='TEST-CLEAN-MODEL',kg=2,price=10,due='2026-12-02'))
    row('synthetic-payment','payment',dict(type='payment',invoiceId='synthetic-sale',amount=5,reference='TEST-CLEAN-RECEIPT'))
    check('all eleven base record kinds and ten typed detail kinds generated',KINDS=={r['kind'] for r in rows} and DETAILS=={r['detail']['type'] for r in rows if 'detail' in r})
    edited=copy.deepcopy(pages);edited['legacyState']['notes']['synthetic-model-roundtrip']='SYNTHETIC हिन्दी — exact Unicode and nested fields'
    shell=copy.deepcopy(fresh)
    for k in ('v3','v32','v33','v35','v37','v38','v5'):shell['legacyState'][k]={}
    return {'fresh':fresh,'page-fixture':pages,'operations-fixture':ops,'all-ledger-types':ledger,'page-note-edit':edited,'module-shells':shell}

def validate_in_app(page,cases):
    page.wait_for_function("window.CAP521_READY && !document.querySelector('.shell').inert && typeof CAP5_VALIDATE_BACKUP==='function'")
    def valid(p):
        return page.evaluate("p=>{try{CAP5_VALIDATE_BACKUP(p);return {ok:true}}catch(e){return {ok:false,error:String(e.message||e)}}}",p)
    for name,p in cases.items():
        v=valid(p);check('actual candidate combined validator accepts '+name,v['ok'] or (_ for _ in ()).throw(AssertionError(name+': '+v.get('error',''))))
    src=cases['all-ledger-types'];bad=[]
    p=copy.deepcopy(src);p['structuredRecords']['records'].append(copy.deepcopy(p['structuredRecords']['records'][0]));bad.append(('duplicate ID',p))
    p=copy.deepcopy(src);next(r for r in p['structuredRecords']['records'] if r['kind']=='harvest')['detail']['accepted']=11;bad.append(('impossible packout',p))
    p=copy.deepcopy(src);next(r for r in p['structuredRecords']['records'] if r['kind']=='payment')['detail']['amount']=21;bad.append(('overpayment',p))
    p=copy.deepcopy(src);next(r for r in p['structuredRecords']['records'] if r['kind']=='harvest')['zone']='missing';bad.append(('broken zone reference',p))
    p=copy.deepcopy(src);p['legacyState']['constructor']={};bad.append(('unsafe key',p))
    p=copy.deepcopy(cases['page-fixture']);p['legacyState']['v5']['operating512']={'broken':{}};bad.append(('invalid operating record',p))
    for name,p in bad:check('actual candidate validator rejects '+name,not valid(p)['ok'])

def op(st,case,req=None):
    return dict(lab=st['lab'],revision=st['revision'],head_hash=st['head_hash'],request_id=req or uuid.uuid4().hex,operation=dict(kind='snapshot',key='generated-case',value=case))
def status(s,k):return s.action('status',{'lab':k})
def direct(policy,cases):
    s=ModelSession(policy);sid=s.sid;k=next(iter(s.registry['labs']))
    try:
        fresh=status(s,k);check('fresh authority starts with complete empty combined document',fresh['revision']==1 and fresh['payload']==cases['fresh'])
        initial=fresh
        for i,name in enumerate(('page-fixture','operations-fixture','all-ledger-types','page-note-edit','module-shells'),start=2):
            req=op(status(s,k),name);result=s.action('save',req);again=s.action('save',req);st=status(s,k)
            check('exact full document round-trip and retry '+name,result==again and result['status']=='SAVED' and st['revision']==i and st['payload']==cases[name] and digest(st['payload'])==digest(cases[name]))
        stale=s.action('save',op(initial,'page-fixture'));st=status(s,k)
        check('stale full-document save leaves current head and retains exact draft',stale['status']=='CONFLICT' and st['revision']==6 and any(d['id']==stale['draft'] and json.loads(d['target'])==cases['page-fixture'] and d['committed_rev'] is None for d in st['drafts']))
        check('unapproved case and raw document operation rejected',reject(lambda:s.action('save',op(st,'unknown'))) and reject(lambda:s.action('save',{**op(st,'fresh'),'operation':{'kind':'snapshot','key':'generated-case','value':cases['fresh']}})))
        tamper=copy.deepcopy(cases['fresh']);tamper['legacyState']['notes']['unknown']='unapproved'
        check('unknown raw payload rejected by private engine policy',reject(lambda:policy.validate(tamper)))
        check('original R3 fixture policy remains unchanged',original_fixture()['legacyState']['r3Fixture']=='capsicum-r3-synthetic-lab-v1')
        pending=op(st,'page-note-edit')
        with patch.object(policy.Lab,'commit',side_effect=RuntimeError('synthetic interruption')):
            try:s.action('save',pending);raise AssertionError('interruption not reached')
            except RuntimeError as e:assert str(e)=='synthetic interruption'
        before=status(s,k);d=next(d for d in before['drafts'] if d['id']=='draft-'+pending['request_id'])
        check('interrupted full document save retains exact target and prior head',before['head_hash']==st['head_hash'] and d['committed_rev'] is None and json.loads(d['target'])==cases['page-note-edit'])
    finally:s.close()
    s=ModelSession(policy,sid)
    try:
        check('restart preserves full document head and durable drafts',status(s,k)['drafts']==before['drafts'] and status(s,k)['head_hash']==before['head_hash'])
        x=s.action('finish',{'lab':k,'id':d['id'],'target_hash':d['target_hash'],'confirm':'FINISH REVIEWED SYNTHETIC DRAFT'})
        check('reviewed full-model draft finishes once',x==s.action('save',pending) and status(s,k)['payload']==cases['page-note-edit'])
        b=s.action('backup',{'lab':k,'confirm':'CREATE SYNTHETIC RECOVERY COPY'})
        original=status(s,k);new=s.action('recover',{'lab':k,'backup':b['backup'],'confirm':'RECOVER TO NEW SYNTHETIC LAB'})['lab']
        restored=status(s,new)
        check('whole-model verified backup recovers exact head payload and drafts',new!=k and restored['head_hash']==original['head_hash'] and restored['payload']==original['payload'] and restored['drafts']==original['drafts'])
        s.action('save',op(restored,'all-ledger-types'))
        check('separate recovery authority cannot overwrite original',status(s,k)['head_hash']==original['head_hash'])
    finally:s.close()

def browser(browser,policy,cases,legacy_origin):
    s=ModelSession(policy);k=next(iter(s.registry['labs']));srv=ModelServer(s);t=serve(srv)
    try:
        context=browser.new_context(service_workers='block')
        context.route('**/*',lambda r:r.continue_() if r.request.url.startswith((srv.origin+'/',legacy_origin+'/')) else r.abort())
        a=context.new_page();b=context.new_page()
        for page in (a,b):page.goto(srv.origin+'/')
        def post(page,action,p):
            return page.evaluate("""async ({action,p,token})=>{const r=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-R4-Token':token},body:JSON.stringify(p),credentials:'omit'});return {code:r.status,...await r.json()}}""",{'action':action,'p':p,'token':srv.token})
        base=post(a,'status',{'lab':k})['result'];req=op(base,'page-fixture')
        one=post(a,'save',req);two=post(a,'save',req);after=post(a,'status',{'lab':k})['result']
        check('real browser whole-model save and idempotent retry',one==two and one['result']['status']=='SAVED' and after['payload']==cases['page-fixture'])
        stale=post(b,'save',op(base,'operations-fixture'))
        check('real second browser rejects stale whole-model save',stale['result']['status']=='CONFLICT' and status(s,k)['head_hash']==after['head_hash'])
        check('browser gateway rejects raw import route',post(a,'import',{'lab':k,'payload':cases['fresh']})['code']==422)
        old=context.new_page();old.on('dialog',lambda d:d.dismiss())
        old.goto(legacy_origin+'/index.html',wait_until='domcontentloaded')
        old.wait_for_function("typeof state !== 'undefined' && typeof save === 'function'")
        old.evaluate("()=>{state.notes.fixture='synthetic-model-old-write';save()}")
        check('actual legacy writer cannot alter new full-model authority',old.evaluate("JSON.parse(localStorage.getItem('capsicum-academy-v1')).notes.fixture")=='synthetic-model-old-write' and status(s,k)['head_hash']==after['head_hash'])
        a.reload();check('real browser reload retains complete document',post(a,'status',{'lab':k})['result']['payload']==cases['page-fixture'])
        context.close()
    finally:stop(srv,t);s.close()

def run(checkout):
    previous=tempfile.tempdir
    with tempfile.TemporaryDirectory(prefix='capsicum-model-acceptance-') as tmp:
        root=pathlib.Path(tmp).resolve();tempfile.tempdir=str(root)
        try:
            capture(checkout,root)
            cases=generated(root)
            app=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Static,directory=str(ROOT)));at=serve(app);app_origin=f'http://127.0.0.1:{app.server_port}'
            legacy=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Static,directory=str(checkout)));lt=serve(legacy);legacy_origin=f'http://127.0.0.1:{legacy.server_port}'
            try:
                with sync_playwright() as p:
                    b=p.chromium.launch(executable_path=shutil.which('chromium') or None)
                    try:
                        c=b.new_context(service_workers='block');c.route('**/*',lambda r:r.continue_() if r.request.url.startswith(app_origin+'/') else r.abort())
                        page=c.new_page();page.goto(app_origin+'/index.html',wait_until='domcontentloaded');validate_in_app(page,cases);c.close()
                        policy=GeneratedModelPolicy(cases);direct(policy,cases);browser(b,policy,cases,legacy_origin)
                    finally:b.close()
            finally:stop(app,at);stop(legacy,lt)
            print(json.dumps({'status':'PASS','checks':checks,'coverage':{'explicit_v5_validators':sorted(MODULES),'base_record_kinds':sorted(KINDS),'typed_detail_kinds':sorted(DETAILS),'generated_cases':{k:{'legacy_keys':sorted(v['legacyState']),'v5_keys':sorted(v['legacyState'].get('v5',{})),'records':len(v['structuredRecords']['records'])} for k,v in cases.items()}},'scope':'generated full combined documents; not all UI writers, browser storage cutover or production CR27 closure'},ensure_ascii=False,indent=2))
        finally:tempfile.tempdir=previous

if __name__=='__main__':
    run(pathlib.Path(sys.argv[1]).resolve())
