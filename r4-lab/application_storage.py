"""Disposable actual Build 04 application integration; no hosted runtime or production writes."""
import http.server, json, mimetypes, pathlib, re, secrets, threading
from urllib.parse import urlsplit, unquote
from model_storage import ModelSession, ModelServer
from server import Handler, require
from lab import canon, digest, Hold

HERE=pathlib.Path(__file__).resolve().parent
class AppSession(ModelSession):
    def action(self,a,p):
        with self.lock:
            if a in ('save-document','draft-document'):
                require(isinstance(p,dict) and set(p)=={'lab','revision','head_hash','request_id','document'},'Unexpected synthetic document fields')
                # Match exact prevalidated generated case; arbitrary JSON cannot enter authority.
                document=p['document'];self.policy.validate(document)
                raw=canon(document)
                name=next(k for k,v in self.policy.cases.items() if v==raw)
                q={k:v for k,v in p.items() if k!='document'}
                q['operation']={'kind':'snapshot','key':'generated-case','value':name}
                if a=='save-document':
                    return super().action('save',q)
                require(type(q['revision']) is int and q['revision']>0 and isinstance(q['request_id'],str),'Invalid base or request ID')
                l=self.lab(q['lab'])
                i=l.draft(q['revision'],q['head_hash'],q['operation'],q['request_id'])
                d=next(x for x in l.status()['drafts'] if x['id']==i)
                return {'draft':i,'target_hash':d['target_hash'],'status':'DRAFT'}
            return super().action(a,p)

def generate_app(root):
    """Root is a fresh git-archived copy, never a checkout or a live deployment."""
    root=pathlib.Path(root)
    index=root/'index.html';shell=root/'v5/shell.js'
    text=index.read_text(encoding='utf-8')
    def one(s,a,b):
        require(s.count(a)==1,'Pinned application integration anchor changed: '+a[:90])
        return s.replace(a,b,1)
    # A distinct test application document with its own policy, not a browser CSP override.
    # Only the generated origin can connect; workers, forms, objects remain prohibited.
    text=one(text,"connect-src 'none'; worker-src 'none';","connect-src 'self'; worker-src 'none';")
    text=one(text,'<script src="./v5/shell.js"></script></body></html>','<script src="./v5/shell.js"></script><script src="/__synthetic_storage_bridge.js"></script></body></html>')
    index.write_text(text,encoding='utf-8')
    text=shell.read_text(encoding='utf-8')
    text=one(text,'async function rows(){return CAP_R2.rows()}','async function rows(){return window.CAP_SYNTH_STORAGE?.ready?CAP_SYNTH_STORAGE.rows():CAP_R2.rows()}')
    shell.write_text(text,encoding='utf-8')

class AppHandler(Handler):
    def do_GET(self):
        if not self.host_ok():return self.error(403,'Host rejected')
        path=unquote(urlsplit(self.path).path)
        if path=='/__synthetic_storage_bridge.js':
            config=json.dumps({'token':self.server.token,'origin':self.server.origin})
            src=(HERE/'app_storage_bridge.js').read_text(encoding='utf-8')
            # Disposable namespace capability only; no real accounts or credentials.
            return self.respond(200,('const CAP_SYNTH_CONFIG=Object.freeze('+config+');\n'+src).encode(),'text/javascript; charset=utf-8')
        if path=='/':path='/index.html'
        if not re.fullmatch(r'/[A-Za-z0-9_./-]+',path) or '..' in path.split('/') or any(x.startswith('.') for x in path.split('/') if x):
            return self.error(404,'Not found')
        # Serve only regular web assets from the disposable archive, not labs, archives, workflows or data.
        if path.startswith(('/api/','/r3-lab/','/r4-lab/','/development/','/archive/','/research/')):
            return self.error(404,'Not found')
        p=(self.server.root/path.lstrip('/')).resolve()
        if not p.is_relative_to(self.server.root) or not p.is_file() or p.suffix.lower() not in ('.html','.js','.css','.svg','.png','.jpg','.jpeg','.webp','.json','.woff','.woff2','.ico'):
            return self.error(404,'Not found')
        mime=mimetypes.guess_type(p.name)[0] or 'application/octet-stream'
        # The actual generated document's meta CSP is authoritative. Do not use
        # the R4 lab header that would prohibit the Academy's existing inline UI.
        body=p.read_bytes();self.send_response(200);self.send_header('Content-Type',mime)
        self.send_header('Content-Length',str(len(body)));self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff');self.send_header('Referrer-Policy','no-referrer')
        self.send_header('X-Frame-Options','DENY');self.send_header('Cross-Origin-Resource-Policy','same-origin')
        self.end_headers();self.wfile.write(body)

class AppServer(http.server.ThreadingHTTPServer):
    daemon_threads=True
    def __init__(self,session,root):
        self.session=session;self.root=pathlib.Path(root).resolve();self.token=secrets.token_hex(32)
        super().__init__(('127.0.0.1',0),AppHandler)
        self.host=f'127.0.0.1:{self.server_port}';self.origin='http://'+self.host
