"""Full combined-document policy for the existing R3/R4/R5 transaction engine.
Synthetic fixture catalog only; no import, live data, or production storage access.
"""
import copy, http.server, importlib.util, json, pathlib, re, secrets, tempfile, threading, uuid
from clean_storage import CleanSession
from server import Handler, session_path, private_dir, require, atomic_json, LABNAME, ID, BACKUP
from lab import Hold, Conflict, canon, digest, LIMIT

ROOT=pathlib.Path(__file__).resolve().parents[1]
MARKER='capsicum-clean-combined-model-synthetic-v1'
CASE=re.compile(r'^[a-z][a-z0-9-]{0,63}$')

class GeneratedModelPolicy:
    """Private engine namespace; original R3 module and existing lab never mutated.
    Cases must come from the trusted local acceptance generator and original app validator.
    This is a closed test catalog, not a general backup importer.
    """
    def __init__(self,catalog):
        require(type(catalog) is dict and 'fresh' in catalog and 1<=len(catalog)<=128,'Generated catalog required')
        self.cases={}
        for key,payload in catalog.items():
            require(isinstance(key,str) and CASE.fullmatch(key),'Invalid generated case')
            require(isinstance(payload,dict) and payload.get('format')=='capsicum-backup-v5' and isinstance(payload.get('legacyState'),dict) and isinstance(payload.get('structuredRecords'),dict),'Combined document required')
            raw=canon(payload)
            require(len(raw.encode())<=LIMIT,'Generated combined document exceeds storage capacity')
            self.cases[key]=raw
        self.approved={digest(json.loads(raw)):raw for raw in self.cases.values()}
        self.catalog_digest=digest(self.cases)
        spec=importlib.util.spec_from_file_location('_capsicum_combined_engine_'+uuid.uuid4().hex,ROOT/'r3-lab/lab.py')
        require(spec is not None and spec.loader is not None,'Pinned transaction engine unavailable')
        engine=importlib.util.module_from_spec(spec);spec.loader.exec_module(engine)
        engine.MAGIC=MARKER
        engine.Hold=Hold;engine.Conflict=Conflict
        engine.fixture=lambda:json.loads(self.cases['fresh'])
        engine.validate=self.validate
        engine.change=self.change
        self.Lab=engine.Lab
    def validate(self,payload):
        # Exact canonical approved document only; all nested values retained.
        raw=canon(payload);require(len(raw.encode())<=LIMIT,'Document exceeds capacity')
        require(self.approved.get(digest(payload))==raw,'Document is not a generated and validated case')
        return json.loads(raw)
    def change(self,payload,operation):
        self.validate(payload)
        require(isinstance(operation,dict) and set(operation)=={'kind','key','value'} and operation['kind']=='snapshot' and operation['key']=='generated-case' and isinstance(operation['value'],str) and operation['value'] in self.cases,'Select an approved generated case only')
        return self.validate(json.loads(self.cases[operation['value']]))

class ModelSession(CleanSession):
    """Same lease, revision and draft flow; only the generated model policy differs."""
    def __init__(self,policy,sid=None):
        self.policy=policy;self.lock=threading.RLock()
        self.sid=sid or uuid.uuid4().hex;self.path=session_path(self.sid)
        marker={'format':MARKER,'session':self.sid,'catalog_digest':policy.catalog_digest}
        if sid is None:
            self.path.mkdir(mode=0o700);self.acquire()
            try:
                l=policy.Lab.create();m=l.prepare();l.migrate(m['id'],m['source_hash'],'MIGRATE SYNTHETIC ONLY')
                self.registry={'format':MARKER,'labs':{uuid.uuid4().hex:str(l.root)}}
                self.persist();atomic_json(self.path/'model-storage.json',marker)
            except BaseException:self.close();raise
        else:
            require(private_dir(self.path),'Non-private generated session')
            self.acquire()
            try:
                p=self.path/'model-storage.json';q=self.path/'session.json'
                require(all(x.is_file() and not x.is_symlink() and x.stat().st_size<65536 for x in (p,q)),'Invalid generated session files')
                require(json.loads(p.read_text())==marker,'Wrong generated model session or catalog')
                self.registry=json.loads(q.read_text())
                require(self.registry.get('format')==MARKER and isinstance(self.registry.get('labs'),dict) and 1<=len(self.registry['labs'])<=16,'Invalid model registry')
                for k in self.registry['labs']:self.lab(k).status()
            except BaseException:self.close();raise
    def lab(self,k):
        require(isinstance(k,str) and ID.fullmatch(k) and k in self.registry['labs'],'Unknown generated workspace')
        p=pathlib.Path(self.registry['labs'][k])
        require(p.parent==pathlib.Path(tempfile.gettempdir()).resolve() and LABNAME.fullmatch(p.name) and private_dir(p),'Non-generated model path refused')
        return self.policy.Lab(p)
    def action(self,a,p):
        with self.lock:
            require(isinstance(p,dict),'Object required')
            if a=='labs':
                require(p=={},'Unexpected fields')
                return {'session':self.sid,'labs':self.listing(),'cases':sorted(self.policy.cases)}
            k=p.get('lab');l=self.lab(k)
            if a=='status':
                require(set(p)=={'lab'},'Unexpected fields')
                return self.current(k,l)
            if a=='save':
                require(set(p)=={'lab','revision','head_hash','operation','request_id'},'Unexpected fields')
                require(type(p['revision']) is int and p['revision']>0 and isinstance(p['request_id'],str),'Invalid base or replay ID')
                i=l.draft(p['revision'],p['head_hash'],p['operation'],p['request_id'])
                d=next(x for x in l.status()['drafts'] if x['id']==i)
                return self.finish(l,i,d['target_hash'])
            if a=='finish':
                require(set(p)=={'lab','id','target_hash','confirm'} and p['confirm']=='FINISH REVIEWED SYNTHETIC DRAFT','Explicit reviewed draft required')
                return self.finish(l,p['id'],p['target_hash'])
            if a=='backup':
                require(set(p)=={'lab','confirm'} and p['confirm']=='CREATE SYNTHETIC RECOVERY COPY','Explicit backup confirmation required')
                b=l.backup();return {'backup':b.name,'manifest':json.loads((b/'manifest.json').read_text())}
            if a=='recover':
                require(set(p)=={'lab','backup','confirm'} and isinstance(p['backup'],str) and BACKUP.fullmatch(p['backup']) and p['backup'] in {b['id'] for b in self.backups(l)},'Unknown recovery copy')
                require(len(self.registry['labs'])<16,'Workspace limit; original retained')
                f=self.policy.Lab.recover(l,l.root/p['backup'],p['confirm']);j=uuid.uuid4().hex;self.registry['labs'][j]=str(f.root);self.persist();return {'lab':j,'revision':f.status()['revision'],'original_lab':k}
            raise Hold('No import, migration, arbitrary snapshot or live storage endpoint')

class ModelHandler(Handler):
    def do_GET(self):
        if not self.host_ok():return self.error(403,'Host rejected')
        if self.path!='/':return self.error(404,'Not found')
        self.respond(200,b'<!doctype html><title>Generated model acceptance</title><h1>Isolated synthetic combined-model acceptance</h1>','text/html; charset=utf-8')

class ModelServer(http.server.ThreadingHTTPServer):
    daemon_threads=True
    def __init__(self,session):
        self.session=session;self.token=secrets.token_hex(32)
        super().__init__(('127.0.0.1',0),ModelHandler)
        self.host=f'127.0.0.1:{self.server_port}';self.origin='http://'+self.host
