"""Actual generated Academy: async writer integration and failure acceptance."""
import copy, json, pathlib, shutil, sys, tempfile, threading, uuid
ROOT=pathlib.Path(__file__).resolve().parents[3]
sys.dont_write_bytecode=True
sys.path.insert(0,str(ROOT/'r4-lab'))
from async_application_storage import OriginalValidator,RuntimeSyntheticPolicy,AsyncAppSession,AsyncAppServer,generate_async_app
from test_application_storage import archive,static,start,stop,origin,context,page,doc,profile,journal,connected,status,ROW,LEGACY
from lab import Hold
from playwright.sync_api import sync_playwright

BASE='d31f5ac9baf1454564dfb28687da9752bc1e3fe8'
checks=[]
def check(label,condition):
    assert condition,label
    checks.append(label);print('PASS '+label,flush=True)
def wait_idle(p):
    p.wait_for_function("CAP_SYNTH_STORAGE.ready&&!CAP_SYNTH_STORAGE.busy")
def notice(p,text):
    p.locator('#syntheticStorageStatus').filter(has_text=text).wait_for(timeout=30000)
    wait_idle(p)
def data(s,k):return status(s,k)['payload']
def rev(s,k):return status(s,k)['revision']
def request(st,payload):
    return dict(lab=st['lab'],revision=st['revision'],head_hash=st['head_hash'],request_id=uuid.uuid4().hex,document=payload)
class DelayedSession(AsyncAppSession):
    def __init__(self,*a):
        self.delay_next=False;self.arrived=threading.Event();self.release=threading.Event()
        super().__init__(*a)
    def action(self,a,p):
        if a=='save-document' and self.delay_next:
            self.delay_next=False;self.arrived.set()
            if not self.release.wait(15):raise Hold('Synthetic acceptance gate timed out')
        return super().action(a,p)

def run(acorn_path):
    prior=tempfile.tempdir
    with tempfile.TemporaryDirectory(prefix='cap-async-app-') as tmp:
        root=pathlib.Path(tmp).resolve();tempfile.tempdir=str(root)
        try:
            original=root/'original';generated=root/'generated';legacy=root/'legacy'
            archive(BASE,original);archive(BASE,generated);archive(LEGACY,legacy)
            generate_async_app(generated,acorn_path)
            inventory=json.loads((generated/'__synthetic_writer_inventory.json').read_text())
            check('named actual application handlers converted in generated copy',len(inventory['converted'])>=50)
            check('unbound source save paths explicitly reported and remain held',len(inventory['held'])>0 and len(inventory['directInlineHeld'])>0)
            check('original R2 and scientific source byte-identical',all((generated/f).read_bytes()==(original/f).read_bytes() for f in ('v5/r2-safety.js','sw.js','cloud/config530.js','cloud/sync530.js','v5/genetics5514.js','v5/validation550.js')))
            osrv=static(original);ot=start(osrv);lsrv=static(legacy);lt=start(lsrv)
            validator=None
            try:
                validator=OriginalValidator(origin(osrv))
                with sync_playwright() as p:
                    browser=p.chromium.launch(executable_path=shutil.which('chromium') or None)
                    try:
                        c0=context(browser);held=page(c0,origin(osrv)+'/?view=farm5')
                        held.evaluate("go('farm5')");fresh=doc(held)
                        profile(held);check('original R2 profile write still held','Not persisted' in held.locator('#v5profileStatus').inner_text())
                        c0.close()
                        policy=RuntimeSyntheticPolicy(fresh,validator);s=DelayedSession(policy);k=next(iter(s.registry['labs']))
                        srv=AsyncAppServer(s,generated);st=start(srv)
                        try:
                            c=context(browser);url=srv.origin+'/?view=farm5'
                            a=page(c,url);connected(a);stale=page(c,url);connected(stale)
                            check('unconverted global save still returns false under R2',a.evaluate("save()===false") and rev(s,k)==1)
                            # Hold a real save request open; the event loop must remain live and
                            # the old success status must not appear before acknowledgement.
                            s.delay_next=True
                            a.evaluate("window.__ticks=0;window.__tickTimer=setInterval(()=>window.__ticks++,20)")
                            profile(a)
                            a.wait_for_function("CAP_SYNTH_STORAGE.busy&&window.__ticks>=5")
                            check('pending async save does not report success before commit',s.arrived.wait(3) and rev(s,k)==1 and 'saved.' not in a.locator('#v5profileStatus').inner_text().lower())
                            n=a.evaluate('window.__ticks');a.wait_for_function('n=>window.__ticks>n+3',arg=n)
                            check('browser event loop responsive during held request',a.evaluate("CAP_SYNTH_STORAGE.busy&&document.querySelector('.shell').inert"))
                            s.release.set()
                            a.locator('#v5profileStatus').filter(has_text='Profile and DPR assumptions saved.').wait_for();wait_idle(a)
                            a.evaluate('clearInterval(window.__tickTimer)')
                            check('original profile UI awaits committed acknowledgement',rev(s,k)==2 and data(s,k)['legacyState']['v3']['dpr']['area']==4000)
                            profile(stale);notice(stale,'Stale synthetic draft retained')
                            stale.locator('#v5profileStatus').filter(has_text='Not persisted').wait_for()
                            check('stale actual profile rejects and preserves durable draft',rev(s,k)==2 and any(d['committed_rev'] is None for d in status(s,k)['drafts']))
                            journal(a);notice(a,'Synthetic revision 3 saved.')
                            check('actual journal writes dynamic full document',data(s,k)['legacyState']['log'][-1]['text']=='SYNTHETIC journal observation')
                            # Drop the response after the real authority commits.
                            a.evaluate("go('farm5')");a.locator('#v5target').fill('41')
                            def lost(route):
                                response=route.fetch();assert response.ok and response.json()['result']['status']=='SAVED';route.abort('failed')
                            a.route('**/api/save-document',lost,times=1)
                            a.get_by_role('button',name='Save profile and apply to DPR').click()
                            notice(a,'Uncertain synthetic response')
                            check('lost reply retains request and refuses false success',a.evaluate('CAP_SYNTH_STORAGE.uncertain') and rev(s,k)==4 and 'Not persisted' in a.locator('#v5profileStatus').inner_text())
                            a.get_by_role('button',name='Retry exact synthetic request').click();notice(a,'Synthetic revision 4 saved.')
                            check('async exact retry commits no duplicate revision',rev(s,k)==4 and not a.evaluate('CAP_SYNTH_STORAGE.uncertain'))
                            a.evaluate('r=>CAP5_ADD_ROW(r)',ROW)
                            check('actual structured add/read uses same async authority',rev(s,k)==5 and a.evaluate('CAP5_ROWS()')==[ROW])
                            # Original structured task UI, including completion and deletion.
                            a.evaluate("cap35Go('records')")
                            a.get_by_role('button',name='Save record',exact=True).wait_for()
                            a.evaluate("cap35Kind('task');cap35Zone('synthetic-integration-zone')")
                            a.locator('#i35date').fill('2026-12-01');a.locator('#i35name').fill('SYNTHETIC task')
                            a.get_by_role('button',name='Save record',exact=True).click()
                            a.get_by_text('SYNTHETIC task',exact=True).wait_for();wait_idle(a)
                            task=next(r for r in data(s,k)['structuredRecords']['records'] if r['kind']=='task')
                            check('actual legacy structured form creates dynamic task',rev(s,k)==6 and task['status']=='open')
                            a.get_by_role('button',name='Mark complete',exact=True).click()
                            a.get_by_role('button',name='Reopen task',exact=True).wait_for();wait_idle(a)
                            check('actual task completion is persisted',rev(s,k)==7 and next(r for r in data(s,k)['structuredRecords']['records'] if r['id']==task['id'])['status']=='done')
                            a.evaluate("id=>cap35Delete(id)",ROW['id'])
                            check('dependent zone deletion rejected',rev(s,k)==7 and any(r['id']==ROW['id'] for r in data(s,k)['structuredRecords']['records']))
                            a.evaluate("id=>cap35Delete(id)",task['id'])
                            check('actual structured delete commits only selected row',rev(s,k)==8 and a.evaluate('CAP5_ROWS()')==[ROW])
                            # Exercise actual module writers using their existing UI, not canned snapshots.
                            a.evaluate("go('education5')")
                            a.locator('#cap517chapter').select_option('0-0')
                            a.locator('#cap517note').fill('SYNTHETIC learning evidence हिन्दी');a.locator('#cap517read').check()
                            a.get_by_role('button',name='Save learning and assignment',exact=True).click()
                            a.locator('#cap517learnOut').filter(has_text='saved locally').wait_for();wait_idle(a)
                            check('university helper and caller await actual persistence',data(s,k)['legacyState']['v5']['university517']['0-0']['note']=='SYNTHETIC learning evidence हिन्दी')
                            a.evaluate("go('dpr')")
                            a.locator('#cap521gross').fill('40');a.locator('#cap521price').fill('50')
                            a.get_by_role('button',name='Calculate advanced DPR',exact=True).click()
                            a.get_by_role('button',name='Save DPR assumptions',exact=True).click()
                            a.locator('#cap521status').filter(has_text='saved locally').wait_for();wait_idle(a)
                            check('advanced DPR actual writer acknowledges save',data(s,k)['legacyState']['v5']['econ521']['gross']==40)
                            a.evaluate("go('equipment')")
                            a.get_by_role('button',name='Calculate engineering plan',exact=True).click()
                            a.get_by_role('button',name='Save engineering plan',exact=True).click()
                            a.locator('#cap522status').filter(has_text='saved locally').wait_for();wait_idle(a)
                            check('engineering planning writer persists original validated model','eng522' in data(s,k)['legacyState']['v5'])
                            a.evaluate("go('market')")
                            a.locator('#cap524date').fill('2026-12-01');a.locator('#cap524market').fill('SYNTHETIC buyer')
                            a.locator('#cap524colour').select_option('red');a.locator('#cap524kind').select_option('buyer-quote')
                            a.locator('#cap524price').fill('80');a.locator('#cap524source').fill('SYNTHETIC written quote')
                            a.get_by_role('button',name='Save market observation',exact=True).click()
                            a.locator('#cap524count').filter(has_text='1 saved').wait_for();wait_idle(a)
                            check('market helper chain awaits original validated save',len(data(s,k)['legacyState']['v5']['market524'])==1)
                            a.locator('#cap525name').fill('SYNTHETIC CRM buyer');a.locator('#cap525source').fill('SYNTHETIC contact source');a.locator('#cap525date').fill('2026-12-01')
                            a.get_by_role('button',name='Save CRM contact',exact=True).click()
                            a.locator('#cap525count').filter(has_text='1 contacts').wait_for();wait_idle(a)
                            check('CRM helper chain awaits dynamically generated record',len(data(s,k)['legacyState']['v5']['crm525']['parties'])==1)
                            before=status(s,k)
                            bad=copy.deepcopy(before['payload']);bad['structuredRecords']['records'].append(copy.deepcopy(ROW))
                            try:s.action('save-document',request(before,bad));raise AssertionError('invalid document accepted')
                            except Hold as e:check('server-side independent application validator rejects duplicate rows','validator' in str(e) and status(s,k)['head_hash']==before['head_hash'])
                            # Real UI draft and recovery, including reload before review.
                            a.evaluate("()=>{state.notes['synthetic-async-draft']='SYNTHETIC retained draft हिन्दी'}")
                            a.get_by_role('button',name='Retain synthetic draft',exact=True).click();notice(a,'Synthetic draft retained. Not committed.')
                            check('async draft retained without changing head',status(s,k)['head_hash']==before['head_hash'] and any('synthetic-async-draft' in d['target'] and d['committed_rev'] is None for d in status(s,k)['drafts']))
                            a.reload(wait_until='domcontentloaded');connected(a)
                            a.get_by_role('button',name='Review current retained synthetic draft',exact=True).click();notice(a,'Exact retained synthetic draft displayed')
                            a.get_by_role('button',name='Finish reviewed synthetic draft',exact=True).click();notice(a,'Reviewed synthetic draft committed.')
                            check('reviewed async draft survives reload and commits Unicode',data(s,k)['legacyState']['notes']['synthetic-async-draft']=='SYNTHETIC retained draft हिन्दी')
                            a.evaluate('cap5Export()');notice(a,'Verified synthetic recovery copy created.')
                            saved=status(s,k)
                            a.get_by_role('button',name='Recover into separate synthetic workspace',exact=True).click();notice(a,'Recovered separate synthetic workspace')
                            check('async recovery preserves separate original authority',len(s.registry['labs'])==2 and status(s,k)['head_hash']==saved['head_hash'] and a.evaluate('CAP5_SNAPSHOT()')==saved['payload'])
                            old=page(c,origin(lsrv)+'/index.html');old.evaluate("()=>{state.notes.fixture='synthetic-async-old';save()}")
                            check('real old writer cannot modify async authority',old.evaluate("JSON.parse(localStorage.getItem('capsicum-academy-v1')).notes.fixture")=='synthetic-async-old' and status(s,k)['head_hash']==saved['head_hash'])
                            check('no legacy writes, cloud activation or worker controller',a.evaluate("""async()=>{let blocked=false;try{await CAP5_APPLY_SYNC({},{});}catch{blocked=true}return blocked&&localStorage.getItem('capsicum-academy-v1')===null&&!navigator.serviceWorker.controller&&!CAP530.validConfig({enabled:true,url:'https://ybvahrmdkyhofytiwtvn.supabase.co',publishableKey:'sb_publishable_syntheticfixture123456789'})}"""))
                            check('operational science restrictions preserved',a.evaluate("CAP5494_LABELS.rows.filter(r=>r.operational.approved).length===0&&CAP5495_MATRIX.every(r=>r.intervalDays===null)&&CAP5514.cultivar==='HOLD'"))
                            c.close()
                        finally:s.release.set();stop(srv,st);s.close()
                    finally:browser.close()
            finally:
                if validator is not None:validator.close()
                stop(osrv,ot);stop(lsrv,lt)
            print(json.dumps({'status':'PASS','checks':checks,'writer_inventory':inventory,'scope':'named generated application writers only, not offline cutover or production CR27 closure'},ensure_ascii=False,indent=2))
        finally:tempfile.tempdir=prior
if __name__=='__main__':run(pathlib.Path(sys.argv[1]).resolve())
