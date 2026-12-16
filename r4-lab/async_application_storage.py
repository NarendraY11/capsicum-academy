"""Asynchronous actual-app integration in the existing R4/R5 synthetic authority.
No CLI, live import, real browser profile, external network, or deployment.
"""
import copy, json, pathlib, queue, re, secrets, shutil, subprocess, threading, uuid
from application_storage import AppHandler, AppServer, AppSession, generate_app
from model_storage import GeneratedModelPolicy, ModelSession
from server import require
from lab import canon, digest, Hold, LIMIT

HERE=pathlib.Path(__file__).resolve().parent

class OriginalValidator:
    """Independent Chromium owner thread; only actual pinned R2 validators run."""
    def __init__(self,origin):
        require(re.fullmatch(r'http://127\.0\.0\.1:[0-9]+',origin),'Generated loopback validator required')
        self.origin=origin;self.jobs=queue.Queue(maxsize=1);self.started=queue.Queue(maxsize=1)
        self.thread=threading.Thread(target=self.run,daemon=True);self.thread.start()
        ok=self.started.get(timeout=45);require(ok is True,'Original validator failed to start: '+str(ok))
    def run(self):
        from playwright.sync_api import sync_playwright
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch(executable_path=shutil.which('chromium') or None)
                try:
                    ctx=browser.new_context(service_workers='block')
                    ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(self.origin+'/') else r.abort())
                    page=ctx.new_page();page.goto(self.origin+'/index.html',wait_until='domcontentloaded')
                    page.wait_for_function("window.CAP521_READY&&!document.querySelector('.shell').inert&&typeof CAP5_VALIDATE_BACKUP==='function'")
                    assert page.evaluate("Object.isFrozen(CAP_R2)&&!Object.getOwnPropertyDescriptor(window,'CAP_R2').writable")
                    self.started.put(True)
                    while True:
                        item=self.jobs.get()
                        if item is None:break
                        raw,reply=item
                        try:
                            result=page.evaluate("""raw=>{try{CAP5_VALIDATE_BACKUP(JSON.parse(raw));return {ok:true}}catch(e){return {ok:false,error:String(e.message||e)}}}""",raw)
                            reply.put(result)
                        except BaseException:
                            reply.put({'ok':False,'error':'Independent validator unavailable'})
                    ctx.close()
                finally:browser.close()
        except BaseException as e:
            if self.started.empty():
                try:self.started.put_nowait(str(e)[:300])
                except queue.Full:pass
    def validate(self,raw):
        require(self.thread.is_alive(),'Independent validator unavailable')
        reply=queue.Queue(maxsize=1)
        try:self.jobs.put((raw,reply),timeout=5);result=reply.get(timeout=15)
        except queue.Empty:raise Hold('Independent validator timed out; nothing approved')
        except queue.Full:raise Hold('Independent validator busy; nothing approved')
        require(result.get('ok') is True,'Actual application validator: '+result.get('error','rejected'))
    def close(self):
        if self.thread.is_alive():
            try:self.jobs.put(None,timeout=5)
            except queue.Full:return
            self.thread.join(timeout=20)

class RuntimeSyntheticPolicy(GeneratedModelPolicy):
    """Existing transaction engine with independent live validation of generated edits."""
    def __init__(self,fresh,validator):
        self.validator=validator;self.verified={}
        super().__init__({'fresh':fresh})
        self.catalog_digest=digest(['async-synthetic-runtime-only-v1',fresh])
        self.validate(fresh)
    def validate(self,payload):
        require(isinstance(payload,dict) and set(payload)=={'format','legacyState','structuredRecords'} and payload.get('format')=='capsicum-backup-v5','Only generated combined documents')
        raw=canon(payload)
        # Existing R4 HTTP body bound is smaller; enforce it rather than silently truncate.
        require(len(raw.encode())<=14000,'Generated document exceeds bounded integration size')
        key=digest(payload)
        if self.verified.get(key)!=raw:
            self.validator.validate(raw)
            if len(self.verified)>=512:self.verified.clear()
            self.verified[key]=raw
        return json.loads(raw)
    def change(self,payload,operation):
        self.validate(payload)
        require(isinstance(operation,dict) and set(operation)=={'kind','key','value'} and operation['kind']=='document' and operation['key']=='synthetic-ui','Only synthetic UI document operations')
        return self.validate(operation['value'])

class AsyncAppSession(AppSession):
    def action(self,a,p):
        with self.lock:
            if a in ('save-document','draft-document'):
                require(isinstance(p,dict) and set(p)=={'lab','revision','head_hash','request_id','document'},'Unexpected document fields')
                require(type(p['revision']) is int and p['revision']>0 and isinstance(p['request_id'],str),'Invalid base or replay ID')
                document=self.policy.validate(p['document'])
                q={k:v for k,v in p.items() if k!='document'}
                q['operation']={'kind':'document','key':'synthetic-ui','value':document}
                if a=='save-document':return ModelSession.action(self,'save',q)
                l=self.lab(q['lab']);i=l.draft(q['revision'],q['head_hash'],q['operation'],q['request_id'])
                d=next(x for x in l.status()['drafts'] if x['id']==i)
                return {'draft':i,'target_hash':d['target_hash'],'status':'DRAFT'}
            require(a in ('labs','status','finish','backup','recover'),'No raw operations, import, migration or cloud endpoints')
            return ModelSession.action(self,a,p)

def generate_async_app(root,acorn_path):
    # Reuse existing disposable actual application generation, not a separate UI.
    generate_app(root)
    subprocess.run(['node',str(HERE/'async_writer_transform.cjs'),str(root),str(acorn_path)],check=True,timeout=60)
    p=pathlib.Path(root)/'integration35/reader.js';s=p.read_text(encoding='utf-8')
    a='async function operation(type,arg){if(type==="getAll")return CAP_R2.rows();CAP_R2.block("legacy structured "+type,arg)}'
    b='async function operation(type,arg){if(window.CAP_SYNTH_STORAGE?.ready&&["getAll","put","delete"].includes(type))return CAP_SYNTH_STORAGE.structured(type,arg);if(type==="getAll")return CAP_R2.rows();CAP_R2.block("legacy structured "+type,arg)}'
    require(s.count(a)==1,'Pinned structured operation anchor changed')
    s=s.replace(a,b,1)
    p.write_text(s,encoding='utf-8')
    subprocess.run(['node','--check',str(p)],check=True)

class AsyncAppHandler(AppHandler):
    def do_GET(self):
        if self.path=='/__synthetic_storage_bridge.js':
            if not self.host_ok():return self.error(403,'Host rejected')
            config=json.dumps({'token':self.server.token,'origin':self.server.origin})
            src=(HERE/'async_storage_bridge.js').read_text(encoding='utf-8')
            return self.respond(200,('const CAP_SYNTH_CONFIG=Object.freeze('+config+');\n'+src).encode(),'text/javascript; charset=utf-8')
        return super().do_GET()

class AsyncAppServer(AppServer):
    def __init__(self,session,root):
        import http.server
        self.session=session;self.root=pathlib.Path(root).resolve();self.token=secrets.token_hex(32)
        http.server.ThreadingHTTPServer.__init__(self,('127.0.0.1',0),AsyncAppHandler)
        self.host=f'127.0.0.1:{self.server_port}';self.origin='http://'+self.host
