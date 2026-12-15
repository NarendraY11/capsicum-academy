#!/usr/bin/env python3
"""R4 synthetic browser bridge. Loopback only; never serve production source or farm files."""
import argparse, contextlib, fcntl, hmac, http.server, json, os, pathlib, re, secrets, sqlite3, sys, tempfile, threading, uuid
sys.dont_write_bytecode=True
HERE=pathlib.Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'r3-lab'))
from lab import Lab, Hold, Conflict, require, atomic_json, validate, change, digest, MAGIC
ID=re.compile(r'^[a-f0-9]{32}$'); LABNAME=re.compile(r'^capsicum-r3-synthetic-[A-Za-z0-9_-]+$'); BACKUP=re.compile(r'^recovery-[a-f0-9]{32}$')
SESSION_MAGIC='capsicum-r4-synthetic-session-v1'
MAX_BODY=16384

def private_dir(p):
    return p.is_dir() and not p.is_symlink() and (not hasattr(os,'getuid') or p.stat().st_uid==os.getuid()) and (os.name=='nt' or p.stat().st_mode&0o077==0)

def session_path(sid):
    require(isinstance(sid,str) and ID.fullmatch(sid),'Invalid session ID')
    return pathlib.Path(tempfile.gettempdir())/('capsicum-r4-session-'+sid)

class Session:
    def __init__(self,sid=None):
        self.lock=threading.RLock()
        if sid is None:
            self.sid=uuid.uuid4().hex;self.path=session_path(self.sid);self.path.mkdir(mode=0o700);self.acquire()
            self.registry={'format':SESSION_MAGIC,'labs':{uuid.uuid4().hex:str(Lab.create().root)}};self.persist()
        else:
            self.sid=sid;self.path=session_path(sid);require(private_dir(self.path),'Unknown or non-private generated session');self.acquire()
            file=self.path/'session.json';require(file.is_file() and not file.is_symlink() and file.stat().st_size<65536,'Invalid session descriptor')
            self.registry=json.loads(file.read_text());require(self.registry.get('format')==SESSION_MAGIC and isinstance(self.registry.get('labs'),dict) and 1<=len(self.registry['labs'])<=16,'Invalid session registry')
            for k in self.registry['labs']:self.lab(k).status()
    def acquire(self):
        self.lease=os.open(self.path/'server.lock',os.O_CREAT|os.O_RDWR|os.O_NOFOLLOW,0o600)
        try:fcntl.flock(self.lease,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except OSError:
            os.close(self.lease);raise Hold('Another process owns this generated session')
    def close(self):os.close(self.lease)
    def persist(self):atomic_json(self.path/'session.json',self.registry)
    def lab(self,k):
        require(isinstance(k,str) and ID.fullmatch(k) and k in self.registry['labs'],'Unknown lab')
        p=pathlib.Path(self.registry['labs'][k]);require(p.parent==pathlib.Path(tempfile.gettempdir()).resolve() and LABNAME.fullmatch(p.name) and private_dir(p),'Non-generated lab path refused')
        return Lab(p)
    def listing(self):return [{'id':k,'revision':self.lab(k).status()['revision']} for k in self.registry['labs']]
    def backups(self,l):
        out=[]
        for p in sorted(l.root.iterdir()):
            if BACKUP.fullmatch(p.name) and p.is_dir() and not p.is_symlink() and (p/'manifest.json').is_file():
                m=json.loads((p/'manifest.json').read_text());out.append({'id':p.name,'revision':m['revision'],'sha256':m['sha256'],'old_status':m['old_status']})
        return out
    def state(self,k,l):
        s=l.status();s['lab']=k;s['backups']=self.backups(l);s['request_id']=uuid.uuid4().hex
        # Expose the immutable observation, not a possibly newer legacy fixture, for review.
        s['prepared_snapshot']=None
        with contextlib.closing(l.conn()) as c:
            c.execute('BEGIN');l.verify(c)
            q=c.execute("SELECT m.id,m.source_hash,o.payload FROM migration m JOIN observations o ON m.source_hash=o.hash WHERE m.status='PREPARED'").fetchone()
            if q:s['prepared_snapshot']={'id':q['id'],'source_hash':q['source_hash'],'payload':json.loads(q['payload'])}
        try:s['legacy_fixture']=l.read_old();s['legacy_hash']=digest(s['legacy_fixture']);s['legacy_readable']=True
        except (Hold,ValueError,OSError):s.update(legacy_fixture=None,legacy_hash=None,legacy_readable=False)
        return s
    def action(self,a,p):
        # Serialize gateway operations (SQLite additionally provides revision/CAS checks).
        with self.lock:
            if a=='labs':require(p=={},'Unexpected fields');return self.listing()
            require(isinstance(p,dict),'Object required');k=p.get('lab');l=self.lab(k)
            keys={'status':set(),'preview':{'revision'},'prepare':set(),'abort':{'id'},'migrate':{'id','source_hash','confirm'},'observe':set(),'legacy-edit':{'operation','confirm'},'draft':{'revision','head_hash','operation'},'commit':{'id','target_hash','confirm'},'rebase':{'id','head_hash','confirm'},'rollback':{'revision','head_hash','target_hash','confirm'},'backup':{'confirm'},'recover':{'backup','confirm'}}
            required=keys.get(a)
            require(required is not None,'Unexpected action')
            optional={'request_id'} if a in ('draft','rebase','rollback') else set()
            require(required|{'lab'}<=set(p)<=required|{'lab'}|optional,'Unexpected action or fields')
            if 'request_id' in p:require(isinstance(p['request_id'],str) and ID.fullmatch(p['request_id']),'Invalid replay ID')
            if a=='status':return self.state(k,l)
            if a=='preview':
                require(type(p['revision']) is int and p['revision']>0,'Invalid revision')
                with contextlib.closing(l.conn()) as c:
                    c.execute('BEGIN');l.verify(c);r=c.execute('SELECT payload,payload_hash FROM history WHERE rev=?',(p['revision'],)).fetchone();require(r is not None,'Unknown revision');return {'revision':p['revision'],'payload':json.loads(r['payload']),'payload_hash':r['payload_hash']}
            if a=='prepare':return l.prepare()
            if a=='abort':l.abort(p['id']);return {'aborted':True}
            if a=='migrate':return {'revision':l.migrate(p['id'],p['source_hash'],p['confirm'])}
            if a=='observe':return l.observe()
            if a=='legacy-edit':
                require(p['confirm']=='SIMULATE LEGACY WRITE','Explicit simulated write confirmation required')
                old=change(l.read_old(),p['operation']);atomic_json(l.old,old);return {'legacy_hash':digest(old),'authority_unchanged_by_this_action':True,'simulation_only':True}
            if a=='draft':
                require(type(p['revision']) is int and p['revision']>0,'Invalid revision')
                return {'id':l.draft(p['revision'],p['head_hash'],p['operation'],p.get('request_id'))}
            if a=='commit':return {'revision':l.commit(p['id'],p['target_hash'],p['confirm'])}
            if a=='rebase':return {'id':l.rebase(p['id'],p['head_hash'],p['confirm'],p.get('request_id'))}
            if a=='rollback':
                require(type(p['revision']) is int and p['revision']>0,'Invalid revision')
                return {'revision':l.rollback(p['revision'],p['head_hash'],p['target_hash'],p['confirm'],p.get('request_id'))}
            if a=='backup':
                require(p['confirm']=='CREATE SYNTHETIC RECOVERY COPY','Explicit backup confirmation required');b=l.backup();return {'backup':b.name,'manifest':json.loads((b/'manifest.json').read_text())}
            if a=='recover':
                require(isinstance(p['backup'],str) and BACKUP.fullmatch(p['backup']) and p['backup'] in {b['id'] for b in self.backups(l)},'Unknown recovery copy')
                require(len(self.registry['labs'])<16,'Lab limit reached; original retained')
                f=Lab.recover(l,l.root/p['backup'],p['confirm']);j=uuid.uuid4().hex;self.registry['labs'][j]=str(f.root);self.persist();return {'lab':j,'revision':f.status()['revision'],'original_lab':k}

class Server(http.server.ThreadingHTTPServer):
    daemon_threads=True
    def __init__(self,session):
        self.session=session;self.token=secrets.token_hex(32);super().__init__(('127.0.0.1',0),Handler)
        self.host=f'127.0.0.1:{self.server_port}';self.origin='http://'+self.host

class Handler(http.server.BaseHTTPRequestHandler):
    server_version='CapsicumR4Lab/1';sys_version='';protocol_version='HTTP/1.0'
    def setup(self):super().setup();self.connection.settimeout(10)
    def log_message(self,*args):pass # no token/payload logging
    def respond(self,status,body,typ='application/json; charset=utf-8'):
        if not isinstance(body,bytes):body=json.dumps(body,ensure_ascii=False,allow_nan=False).encode()
        self.send_response(status);self.send_header('Content-Type',typ);self.send_header('Content-Length',str(len(body)));self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff');self.send_header('Referrer-Policy','no-referrer');self.send_header('X-Frame-Options','DENY');self.send_header('Cross-Origin-Resource-Policy','same-origin');self.send_header('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; worker-src 'none'");self.end_headers();self.wfile.write(body)
    def error(self,status,msg):self.respond(status,{'ok':False,'error':msg})
    def host_ok(self):return self.headers.get_all('Host')==[self.server.host]
    def do_GET(self):
        if not self.host_ok():return self.error(403,'Host rejected')
        assets={'/':('index.html','text/html; charset=utf-8'),'/app.js':('app.js','text/javascript; charset=utf-8'),'/style.css':('style.css','text/css; charset=utf-8')}
        if self.path not in assets:return self.error(404,'Not found')
        p,t=assets[self.path];self.respond(200,(HERE/p).read_bytes(),t)
    def do_OPTIONS(self):self.error(403,'Cross-origin requests are not supported')
    def do_POST(self):
        if not self.host_ok() or self.headers.get_all('Origin')!=[self.server.origin]:return self.error(403,'Host or origin rejected')
        t=self.headers.get_all('X-R4-Token')
        if not t or len(t)!=1 or not hmac.compare_digest(t[0].encode(),self.server.token.encode()):return self.error(403,'Session token rejected')
        if not self.path.startswith('/api/') or not re.fullmatch(r'/api/[a-z-]+',self.path):return self.error(404,'Not found')
        if self.headers.get_all('Content-Type')!=['application/json'] or self.headers.get('Transfer-Encoding'):return self.error(415,'JSON body required')
        cl=self.headers.get_all('Content-Length')
        if not cl or len(cl)!=1 or not cl[0].isdigit() or len(cl[0])>6 or not 0<int(cl[0])<=MAX_BODY:return self.error(413,'Body size rejected')
        try:
            def pairs(items):
                d={}
                for k,v in items:
                    if k in d:raise ValueError('Duplicate JSON key')
                    d[k]=v
                return d
            p=json.loads(self.rfile.read(int(cl[0])),object_pairs_hook=pairs,parse_constant=lambda _:(_ for _ in ()).throw(ValueError('Invalid constant')));require(isinstance(p,dict),'Object required');out=self.server.session.action(self.path[5:],p);self.respond(200,{'ok':True,'result':out})
        except (BrokenPipeError,ConnectionResetError):return # committed result may have been lost; client must reconcile
        except Conflict as e:self.error(409,str(e))
        except Hold as e:self.error(422,str(e))
        except (ValueError,TypeError,KeyError,AttributeError,OverflowError,RecursionError,sqlite3.Error,OSError):self.error(422,'Invalid request or lab state; no automatic retry. Refresh and review retained data.')

def main():
    p=argparse.ArgumentParser(description='R4 disposable synthetic browser lab. No production storage access.');p.add_argument('--resume',help='Generated R4 session ID only; never a file path');a=p.parse_args();s=Session(a.resume);server=Server(s)
    print('SYNTHETIC ONLY — do not enter actual farm data.',flush=True);print('Session ID (retain for restart): '+s.sid,flush=True);print('Open in a supported local browser: '+server.origin+'/#'+server.token,flush=True);print('Stop with Ctrl+C. Restart with --resume '+s.sid+'; new token required.',flush=True)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:server.server_close();s.close()
if __name__=='__main__':main()
