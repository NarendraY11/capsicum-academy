"""R5 real-browser acceptance runner. Uses only generated loopback origins and a fresh disposable context. Stop on admin block; never bypass."""
import sys,pathlib,json,threading,shutil,zipfile,tempfile,http.server,functools,os
ROOT=pathlib.Path(__file__).resolve().parent.parent;sys.dont_write_bytecode=True
sys.path.insert(0,str(ROOT/'candidate'/'r4-lab'))
from server import Session,Server
from lab import fixture, digest
from playwright.sync_api import sync_playwright,Error
s=Session();srv=Server(s);thread=threading.Thread(target=srv.serve_forever,daemon=True);thread.start();results=[];result={'status':'NOT_RUN','tests':results}
# Only pinned original source ZIP, never user/browser profile or farm backup.
legacy_dir=pathlib.Path(tempfile.mkdtemp(prefix='capsicum-r5-browser-baseline-'))
with zipfile.ZipFile(ROOT/'inputs/pinned_original_source.zip') as z:
    for i in z.infolist():
        if i.is_dir():continue
        p=pathlib.Path(i.filename);assert not p.is_absolute() and '..' not in p.parts
        dst=legacy_dir/pathlib.Path(*p.parts[1:]);dst.parent.mkdir(parents=True,exist_ok=True);dst.write_bytes(z.read(i))
class LegacyHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
    def do_POST(self):self.send_error(405)
    def do_GET(self):
        if self.path.startswith('/api/'):self.send_error(404);return
        return super().do_GET()
legacy=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(LegacyHandler,directory=str(legacy_dir)));legacy.daemon_threads=True
legacy_thread=threading.Thread(target=legacy.serve_forever,daemon=True);legacy_thread.start();legacy_origin=f'http://127.0.0.1:{legacy.server_port}'

try:
    with sync_playwright() as p:
        b=p.chromium.launch(executable_path=shutil.which('chromium') or None)
        try:
            c=b.new_context(viewport={'width':390,'height':844},service_workers='block')
            c.route('**/*',lambda r:r.continue_() if r.request.url.startswith((srv.origin+'/',legacy_origin+'/')) else r.abort())
            a=c.new_page();a.on('dialog',lambda d:d.accept())
            url=srv.origin+'/#'+srv.token
            try:a.goto(url,wait_until='domcontentloaded',timeout=10000)
            except Error as e:
                result.update(status='BLOCKED' if 'ERR_BLOCKED_BY_ADMINISTRATOR' in str(e) else 'ERROR',reason=str(e).replace(srv.token,'[redacted]'));raise
            a.get_by_text('Connected to synthetic lab.',exact=True).wait_for(timeout=10000);results.append('local UI loads')
            a.locator('#prepare').click();a.get_by_text('Prepared exact synthetic source digest. Review before approval.',exact=True).wait_for();a.locator('#migrate').click();a.get_by_text('Synthetic migration committed.',exact=True).wait_for();assert a.locator('#revision').inner_text()=='1';results.append('explicit migration')
            # Real browser transport failure after server accepted draft; no auto retry.
            def drop_reply(route):
                response=route.fetch();assert response.ok;route.abort('failed')
            a.locator('#value').fill('synthetic-browser-lost-reply');a.route('**/api/draft',drop_reply,times=1);a.locator('#save-draft').click();a.get_by_text('Uncertain draft request',exact=False).wait_for();assert a.locator('#value').input_value()=='synthetic-browser-lost-reply';assert a.locator('#save-draft').is_disabled();a.locator('#refresh').click();a.get_by_text('State refreshed.',exact=True).wait_for();assert a.locator('#pending').inner_text()=='1';a.locator('#retry-pending').click();a.get_by_text('Durable draft saved:',exact=False).wait_for();assert a.locator('#pending').inner_text()=='1';results.append('real browser interrupted draft response and exact retry')
            a.get_by_role('button',name='Commit reviewed draft').click();a.get_by_text('Draft committed.',exact=True).wait_for();assert a.locator('#revision').inner_text()=='2';results.append('recovered browser draft committed once')
            d=c.new_page();d.on('dialog',lambda x:x.accept());d.goto(url);d.get_by_text('Connected to synthetic lab.',exact=True).wait_for()
            a.locator('#value').fill('synthetic-first-tab');d.locator('#value').fill('synthetic-second-tab');a.locator('#save-draft').click();a.get_by_text('Pending · current base',exact=True).wait_for();a.get_by_role('button',name='Commit reviewed draft').click();a.get_by_text('Draft committed.',exact=True).wait_for();d.locator('#refresh').click();d.get_by_text('State refreshed.',exact=True).wait_for();assert 'newer head detected' in d.locator('#base').inner_text();d.locator('#save-draft').click();d.get_by_text('Pending · stale base',exact=True).wait_for();d.get_by_role('button',name='Commit reviewed draft').click();d.locator('#status.error').wait_for();assert 'Stale draft retained' in d.locator('#status').inner_text();results.append('two real tabs retain stale draft and reject commit')
            d.reload();d.get_by_text('Pending · stale base',exact=True).wait_for();assert d.locator('#pending').inner_text()=='1';results.append('durable draft survives reload')
            d.locator('#old-value').fill('synthetic-legacy-tab');d.locator('#old-write').click();d.get_by_text('Legacy fixture changed independently of authority.',exact=True).wait_for();d.locator('#observe').click();d.get_by_text('Legacy divergence observed; no automatic merge.',exact=True).wait_for();assert d.locator('#revision').inner_text()=='3';results.append('legacy simulator divergence and protected head')
            d.get_by_role('button',name='Preview revision').last.click();d.get_by_text('Historical payload previewed.',exact=True).wait_for();d.locator('#rollback').click();d.get_by_text('Rollback appended as new revision.',exact=True).wait_for();assert d.locator('#revision').inner_text()=='4';results.append('append-only rollback')
            d.locator('#backup').click();d.get_by_role('button',name='Recover into new lab').wait_for();d.get_by_role('button',name='Recover into new lab').click();d.get_by_text('Recovered into a separate lab. Original remains available.',exact=True).wait_for();assert d.locator('#lab option').count()==2 and d.locator('#revision').inner_text()=='4';results.append('recovery creates new lab')
            assert d.evaluate('document.documentElement.scrollWidth<=innerWidth');results.append('390px viewport no document overflow')
            # Run actual pinned legacy pages in the SAME disposable browser context, on the
            # separate generated legacy origin. Direct writer invocation uses only synthetic data.
            # This is separate-origin isolation acceptance, NOT same-origin production upgrade acceptance.
            before=s.lab(next(iter(s.registry['labs']))).status();seed=fixture()['legacyState']
            c.add_init_script(script=f"if(location.origin==={json.dumps(legacy_origin)} && !localStorage.getItem('r5-synthetic-seeded')){{localStorage.setItem('capsicum-academy-v1',JSON.stringify({json.dumps(seed)}));localStorage.setItem('r5-synthetic-seeded','1')}}")
            for i,path in enumerate(['/archive/v1.0/index.html','/archive/v2.0/index.html','/index.html']):
                old=c.new_page();old.on('dialog',lambda x:x.dismiss());old.goto(legacy_origin+path,wait_until='domcontentloaded',timeout=20000);old.wait_for_function("typeof state !== 'undefined' && typeof save === 'function'")
                v='synthetic-real-old-'+str(i);old.evaluate("v=>{state.notes.fixture=v;save()}",v);assert old.evaluate("JSON.parse(localStorage.getItem('capsicum-academy-v1')).notes.fixture")==v
                after=s.lab(next(iter(s.registry['labs']))).status();assert after['head_hash']==before['head_hash'] and after['payload']==before['payload'];old.close();results.append('actual pinned page writer isolated: '+path)
            d.locator('#refresh').click();d.get_by_text('State refreshed.',exact=True).wait_for();assert d.locator('#revision').inner_text()=='4';results.append('new lab remains reachable after actual legacy writes')
            result['status']='PASS';c.close()
        finally:b.close()
except Exception as e:
    if result['status']=='NOT_RUN':result.update(status='ERROR',reason=str(e).replace(srv.token,'[redacted]'))
finally:
    srv.shutdown();srv.server_close();s.close();legacy.shutdown();legacy.server_close();shutil.rmtree(legacy_dir)
    for k in s.registry['labs']:shutil.rmtree(s.lab(k).root)
    shutil.rmtree(s.path)
    print(json.dumps(result,indent=2))
sys.exit(0 if result["status"]=="PASS" else 2 if result["status"]=="BLOCKED" else 1)
