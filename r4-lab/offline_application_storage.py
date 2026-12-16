"""Capacity and offline extension of the existing generated actual application.
Private synthetic test runtime only; no external network, file import or deployment.
"""
import collections, hmac, http.server, json, pathlib, re, secrets, sqlite3, subprocess
from async_application_storage import RuntimeSyntheticPolicy, AsyncAppSession, AsyncAppHandler, AsyncAppServer, generate_async_app
from lab import canon,digest,Hold,Conflict
from server import require

HERE=pathlib.Path(__file__).resolve().parent
DOCUMENT_LIMIT=1_000_000
HTTP_LIMIT=1_100_000
DB_LIMIT=12_000_000
CACHE_LIMIT=8_000_000

class BoundedPolicy(RuntimeSyntheticPolicy):
    def __init__(self,fresh,validator):
        self.cache_bytes=0
        super().__init__(fresh,validator)
        self.catalog_digest=digest(['bounded-offline-synthetic-v1',fresh])
        Parent=self.Lab
        class BoundedLab(Parent):
            max_db_bytes=DB_LIMIT
            def conn(self):
                c=super().conn()
                try:
                    page=c.execute('PRAGMA page_size').fetchone()[0]
                    cap=self.max_db_bytes//page
                    require(c.execute('PRAGMA page_count').fetchone()[0]<=cap,'Generated authority capacity exceeded')
                    require(c.execute('PRAGMA max_page_count='+str(cap)).fetchone()[0]==cap,'Cannot enforce authority capacity')
                    return c
                except BaseException:c.close();raise
        self.Lab=BoundedLab
    def validate(self,payload):
        require(isinstance(payload,dict) and set(payload)=={'format','legacyState','structuredRecords'} and payload.get('format')=='capsicum-backup-v5','Only generated combined documents')
        raw=canon(payload);size=len(raw.encode())
        require(size<=DOCUMENT_LIMIT,'Generated document exceeds 1,000,000 UTF-8 byte capacity')
        key=digest(payload)
        if self.verified.get(key)!=raw:
            self.validator.validate(raw)
            while self.verified and (self.cache_bytes+size>CACHE_LIMIT or len(self.verified)>=512):
                k=next(iter(self.verified));self.cache_bytes-=len(self.verified.pop(k).encode())
            self.verified[key]=raw;self.cache_bytes+=size
        return json.loads(raw)

def generate_offline_app(root,acorn_path):
    # Reuse the existing actual application build and named async conversions.
    generate_async_app(root,acorn_path)
    root=pathlib.Path(root);p=root/'index.html';text=p.read_text(encoding='utf-8')
    def one(s,a,b):
        require(s.count(a)==1,'Pinned writer anchor changed: '+a[:90]);return s.replace(a,b,1)
    # Seven inline mutation controls explicitly stage and save, without changing
    # the synchronous global R2 save contract or auto-saving initial render.
    import re
    pat=r'(\bon(?:input|change)="[^"]*?);save\(\)(?=;|")'
    text,n=re.subn(pat,lambda m:m.group(1)+';CAP_SYNTH_STORAGE?.stage()',text)
    require(n==7,'Unexpected inline writer count: '+str(n))
    # Calculators keep their synchronous numeric return, but rendering no longer
    # calls save. Explicit input events and a dedicated save button stage edits.
    text=one(text,'state.hyscores=scores;save();','state.hyscores=scores;')
    text=one(text,'onchange="hyCalc()"','onchange="hyCalc();CAP_SYNTH_STORAGE?.stage()"')
    p.write_text(text,encoding='utf-8')
    p=root/'v3.js';text=p.read_text(encoding='utf-8')
    text=one(text,'S().dpr=v;save();','S().dpr=v;')
    text=one(text,'oninput="v3calc()"','oninput="v3calc();CAP_SYNTH_STORAGE?.stage()"')
    p.write_text(text,encoding='utf-8')
    subprocess.run(['node','--check',str(p)],check=True)
    # Verify all generated inline script syntax without editing original files.
    subprocess.run(['node','-e',"const fs=require('fs'),a=require(process.argv[1]);for(const m of fs.readFileSync(process.argv[2],'utf8').matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi)){if(!m[1].includes('src='))a.parse(m[2],{ecmaVersion:'latest'})}",str(acorn_path),str(root/'index.html')],check=True)
    inv=root/'__synthetic_writer_inventory.json';d=json.loads(inv.read_text());d['inlineBound']=n;d['calculatorInputBound']=2;d['startupAndExternalPathsHeld']=True;inv.write_text(json.dumps(d),encoding='utf-8')

class BoundedHandler(AsyncAppHandler):
    def do_GET(self):
        if self.path=='/__synthetic_storage_bridge.js':
            if not self.host_ok():return self.error(403,'Host rejected')
            config=json.dumps({'token':self.server.token,'origin':self.server.origin,'documentLimit':DOCUMENT_LIMIT})
            src=(HERE/'offline_storage_bridge.js').read_text(encoding='utf-8')
            return self.respond(200,('const CAP_SYNTH_CONFIG=Object.freeze('+config+');\n'+src).encode(),'text/javascript; charset=utf-8')
        return super().do_GET()
    def do_POST(self):
        if not self.host_ok() or self.headers.get_all('Origin')!=[self.server.origin]:return self.error(403,'Host or origin rejected')
        t=self.headers.get_all('X-R4-Token')
        if not t or len(t)!=1 or not hmac.compare_digest(t[0].encode(),self.server.token.encode()):return self.error(403,'Session token rejected')
        if not self.path.startswith('/api/') or not re.fullmatch(r'/api/[a-z-]+',self.path):return self.error(404,'Not found')
        if self.headers.get_all('Content-Type')!=['application/json'] or self.headers.get('Transfer-Encoding'):return self.error(415,'JSON body required')
        cl=self.headers.get_all('Content-Length')
        if not cl or len(cl)!=1 or not cl[0].isdigit() or len(cl[0])>7 or not 0<int(cl[0])<=HTTP_LIMIT:return self.error(413,'Body size rejected')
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

class BoundedServer(AsyncAppServer):
    def __init__(self,session,root):
        self.session=session;self.root=pathlib.Path(root).resolve();self.token=secrets.token_hex(32)
        http.server.ThreadingHTTPServer.__init__(self,('127.0.0.1',0),BoundedHandler)
        self.host=f'127.0.0.1:{self.server_port}';self.origin='http://'+self.host
