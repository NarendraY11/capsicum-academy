"""Additive candidate safety acceptance; never replaces the four historical gates.
Run only on a disposable loopback browser, with the exact pinned Git checkout.
"""
import functools
import http.server
import json
from pathlib import Path
import shutil
import subprocess
import tarfile
import tempfile
import threading
from playwright.sync_api import sync_playwright

BASE = 'dda07fe3a2275c9cd3cfcfb69a8dce9712eb3866'
LEGACY = '3340c75f498ce5ea60452a9bf662ac1ddef314d1'
REPO = Path(__file__).resolve().parents[3]
KEY = 'capsicum-academy-v1'
SEED = {'done': {}, 'answers': {}, 'notes': {'fixture': 'synthetic-original'}, 'checks': {}, 'start': '', 'log': []}
FIXTURE = {'enabled': True, 'previewOnly': True, 'automatic': True, 'current': True, 'sessionMode': True,
           'url': 'https://ybvahrmdkyhofytiwtvn.supabase.co', 'publishableKey': 'sb_publishable_syntheticfixture123456789'}

def git(*args):
    return subprocess.check_output(['git', '-C', str(REPO), *args])

def extract(commit, target, archive):
    archive.write_bytes(git('archive', '--format=tar', commit))
    target.mkdir()
    with tarfile.open(archive) as tf:
        tf.extractall(target, filter='data')

class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass
    def do_POST(self):
        self.send_error(405)
    def do_GET(self):
        if '/api/' in self.path:
            self.send_error(403)
        else:
            super().do_GET()

def run():
    head = git('rev-parse', 'HEAD').decode().strip()
    # Accept the pinned worktree or a descendant; only overlay the intended file.
    subprocess.run(['git', '-C', str(REPO), 'merge-base', '--is-ancestor', BASE, head], check=True)
    with tempfile.TemporaryDirectory(prefix='cap-build04-synthetic-') as d:
        root = Path(d)
        extract(head, root/'candidate', root/'candidate.tar')
        extract(LEGACY, root/'legacy', root/'legacy.tar')
        shutil.copyfile(REPO/'cloud/sync530.js', root/'candidate/cloud/sync530.js')
        # Independent synthetic probe, not a modified copy of the application.
        # Its only purpose is to exercise the unchanged worker implementation.
        (root/'candidate/__synthetic-worker-probe.html').write_text('<!doctype html><title>Synthetic worker lifecycle probe</title>',encoding='utf-8')
        server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(root)))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        origin = f'http://127.0.0.1:{server.server_port}'
        results = []
        api_attempts = []
        def check(label, condition):
            assert condition, label
            results.append(label)
        def routes(route):
            u = route.request.url
            if not u.startswith(origin + '/') or '/api/' in u or route.request.method != 'GET':
                if '/api/' in u or 'ybvahrmdkyhofytiwtvn.supabase.co' in u:
                    api_attempts.append(u.split('?')[0])
                return route.abort()
            if u.split('?')[0] == origin+'/candidate/cloud/config530.js':
                return route.fulfill(content_type='application/javascript', body='window.CAP530_CONFIG=Object.freeze('+json.dumps(FIXTURE)+');')
            return route.continue_()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=shutil.which('chromium') or None)
                try:
                    c = browser.new_context(service_workers='block', accept_downloads=True, viewport={'width':390,'height':844})
                    c.route('**/*', routes)
                    c.add_init_script(script=f"if(location.origin==={json.dumps(origin)} && !localStorage.getItem('cap-synthetic-seeded')){{localStorage.setItem({json.dumps(KEY)},JSON.stringify({json.dumps(SEED)}));localStorage.setItem('cap-synthetic-seeded','1')}}")
                    new = c.new_page()
                    new.on('dialog', lambda d:d.accept())
                    new.goto(origin+'/candidate/index.html?view=farm5',wait_until='domcontentloaded')
                    new.wait_for_function("window.CAP521_READY && !document.querySelector('.shell').inert")
                    read = lambda page: page.evaluate(f'localStorage.getItem({json.dumps(KEY)})')
                    original = read(new)
                    check('fixture seed observed',json.loads(original)==SEED)
                    new.locator('#v5area').fill('4000');new.locator('#v5target').fill('40')
                    new.get_by_role('button',name='Save profile and apply to DPR').click()
                    status = new.locator('#v5profileStatus').inner_text()
                    check('profile explicitly not persisted','Not persisted' in status)
                    check('profile did not overwrite legacy record',read(new)==original)
                    check('DPR draft still available',new.evaluate('state.v3.dpr.area')==4000)
                    # Direct API assertions cover existing entrypoints without granting write permission.
                    rejected = new.evaluate("""async () => {const row={id:'synthetic-row',kind:'zone',name:'synthetic',date:'2026-12-15'};const ops=[()=>CAP5_ADD_ROW(row),()=>CAP5_APPLY_SYNC({},{}),()=>CAP519_REPLACE_LEGACY({}),()=>CAP5_SNAPSHOT()];return Promise.all(ops.map(async f=>{try{await f();return false}catch{return true}}))}""")
                    check('structured add, sync apply, replace and snapshot all reject',all(rejected))
                    check('structured store not created',(new.evaluate('CAP_R2.observeRows()'))['status']=='ABSENT')
                    old = c.new_page();old.on('dialog',lambda d:d.accept())
                    old.goto(origin+'/legacy/index.html',wait_until='domcontentloaded')
                    old.wait_for_function("typeof state !== 'undefined' && typeof save === 'function'")
                    check('actual old and new app share origin',old.evaluate('location.origin')==new.evaluate('location.origin'))
                    old.evaluate("() => {state.notes.fixture='synthetic-old-tab-write';save()}")
                    changed = read(old)
                    check('uncooperative legacy writer still writes',json.loads(changed)['notes']['fixture']=='synthetic-old-tab-write')
                    check('candidate sees shared storage',read(new)==changed)
                    check('candidate save rejected after old writer changed source',new.evaluate("() => {state.notes.fixture='synthetic-new-draft';return save()}") is False)
                    check('candidate cannot overwrite old writer',read(new)==changed)
                    recovery = new.evaluate('CAP_R2.recovery(state)')
                    check('recovery is explicitly non-atomic and non-restorable',recovery['atomic'] is False and recovery['restorable'] is False)
                    check('recovery preserves both observed old write and unsaved new draft',json.loads(recovery['legacyBeforeReads']['value'])['notes']['fixture']=='synthetic-old-tab-write' and json.loads(recovery['currentDraft'])['notes']['fixture']=='synthetic-new-draft')
                    check('recovery did not overwrite old writer',read(new)==changed)
                    # Deliberately simulate a misconfigured client. No credentials or network.
                    check('cloud remains disabled under forced configuration',new.evaluate('(c)=>!CAP530.validConfig(c)',FIXTURE))
                    check('direct cloud client cannot be constructed',new.evaluate("""c=>{try{CAP530.createClient(c,()=>{throw Error('transport called')});return false}catch(e){return /not enabled/.test(e.message)}}""",FIXTURE))
                    new.evaluate("go('cloud')")
                    check('forced configuration exposes no login control',new.locator('#cap530root [data-login]').count()==0)
                    new.evaluate('CAP530.start()')
                    check('no cloud network or API attempted',not api_attempts)
                    c.close()
                    # Layer 1: actual application CSP must forbid both operations.
                    w = browser.new_context(service_workers='allow')
                    w.route('**/*', routes)
                    page = w.new_page()
                    page.goto(origin+'/candidate/index.html',wait_until='domcontentloaded')
                    url = origin+'/candidate/sw.js'
                    policy = page.evaluate("""async u=>{const violations=[];document.addEventListener('securitypolicyviolation',e=>violations.push({directive:e.effectiveDirective,blocked:e.blockedURI,disposition:e.disposition}));let fetchRejected=false,workerRejected=false;try{await fetch(u,{cache:'no-store'})}catch{fetchRejected=true}try{await navigator.serviceWorker.register(u)}catch{workerRejected=true}await new Promise(r=>setTimeout(r,500));return {fetchRejected,workerRejected,violations,registrations:(await navigator.serviceWorker.getRegistrations()).length,controller:!!navigator.serviceWorker.controller,cache:await caches.keys()}}""",url)
                    print('Actual application CSP diagnostic:',json.dumps(policy),flush=True)
                    check('actual application fetch denied by enforced connect-src',policy['fetchRejected'] and any(v['directive']=='connect-src' and v['disposition']=='enforce' for v in policy['violations']))
                    check('actual application worker denied by enforced worker-src',policy['workerRejected'] and any(v['directive']=='worker-src' and v['disposition']=='enforce' for v in policy['violations']))
                    check('actual application no worker registration or cache',not policy['registrations'] and not policy['controller'] and not any(k.startswith('capsicum-') for k in policy['cache']))
                    w.close()
                    # Layer 2: separate fresh context and independent synthetic document.
                    # Never remove, bypass or alter the application's CSP.
                    w = browser.new_context(service_workers='allow')
                    w.route('**/*', routes)
                    page = w.new_page()
                    cdp = w.new_cdp_session(page)
                    versions = []
                    worker_errors = []
                    cdp.on('ServiceWorker.workerVersionUpdated', lambda e: versions.extend(e['versions']))
                    cdp.on('ServiceWorker.workerErrorReported', lambda e: worker_errors.append(e['errorMessage']))
                    cdp.send('ServiceWorker.enable')
                    page.goto(origin+'/candidate/__synthetic-worker-probe.html',wait_until='domcontentloaded')
                    expected = (root/'candidate/sw.js').read_text(encoding='utf-8')
                    check('actual pinned R2 worker script served unchanged',page.evaluate("async u=>{const r=await fetch(u,{cache:'no-store'});if(!r.ok)throw Error('worker HTTP '+r.status);return r.text()}",url)==expected)
                    page.evaluate("""u=>{window.__holdControllerChanges=0;navigator.serviceWorker.addEventListener('controllerchange',()=>window.__holdControllerChanges++);window.__holdRegistration='pending';navigator.serviceWorker.register(u).then(()=>window.__holdRegistration='resolved',e=>window.__holdRegistration='rejected: '+String(e));}""",url)
                    # Require positive evidence of attempted installation and terminal rejection.
                    # A generic network error or absence of a controller cannot pass.
                    for _ in range(150):
                        states = [v.get('status') for v in versions if v.get('scriptURL')==url]
                        if 'redundant' in states and ('installing' in states or any('R2 HOLD' in str(e) for e in worker_errors)):
                            break
                        page.wait_for_timeout(100)
                    worker = page.evaluate("""async()=>{const regs=await navigator.serviceWorker.getRegistrations();return {registration:window.__holdRegistration,active:regs.some(r=>!!r.active),waiting:regs.some(r=>!!r.waiting),controller:!!navigator.serviceWorker.controller,controllerChanges:window.__holdControllerChanges,cache:await caches.keys()}}""")
                    states = [v.get('status') for v in versions if v.get('scriptURL')==url]
                    print('R2 worker lifecycle diagnostic:',json.dumps({'states':states,'errors':worker_errors,'observation':worker}),flush=True)
                    check('R2 worker actually attempted installation','installing' in states or any('R2 HOLD' in str(e) for e in worker_errors))
                    check('R2 worker became redundant','redundant' in states)
                    check('R2 worker never activated',not worker['active'] and not worker['waiting'] and not worker['controller'] and worker['controllerChanges']==0 and not any(s in ('installed','activating','activated') for s in states))
                    check('no release cache created',not any(k.startswith('capsicum-') for k in worker['cache']))
                    check('no cloud network or API attempted including worker phase',not api_attempts)
                    cdp.detach()
                    w.close()
                finally:
                    browser.close()
        finally:
            server.shutdown();server.server_close()
        print(json.dumps({'status':'PASS','checks':results,'scope':'candidate hold only; not CR27 full same-origin certification or historical write-enabled acceptance'},indent=2))

if __name__=='__main__':
    run()
