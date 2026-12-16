"""Cold-launch extension of the existing integrated application; synthetic loopback only."""
import hashlib,http.server,json,mimetypes,pathlib,re,secrets
from urllib.parse import urlsplit
from offline_application_storage import BoundedHandler,BoundedServer,generate_offline_app,DOCUMENT_LIMIT
from server import require
HERE=pathlib.Path(__file__).resolve().parent
DIRS={'v5','ops38','textbook','study32','study33','integration35','studio37','cloud'}
ROOT_FILES={'index.html','v3.js','v3.css','textbook.css','study32.css','study33.css','icon.svg','manifest.webmanifest','Study_Notes.pdf','Farm_Workbook.xlsx'}
EXTS={'.html','.js','.css','.svg','.png','.jpg','.jpeg','.webp','.json','.woff','.woff2','.ico','.pdf','.xlsx','.webmanifest'}
ASSET_LIMIT=32_000_000

def generate_cold_app(root,acorn):
    generate_offline_app(root,acorn)
    p=pathlib.Path(root)/'index.html';s=p.read_text(encoding='utf-8')
    a="connect-src 'self'; worker-src 'none';"
    require(s.count(a)==1,'Generated policy anchor changed')
    # This distinct, disposable origin permits its asset-only worker.
    # The checked-in R2 application and its worker are never modified.
    p.write_text(s.replace(a,"connect-src 'self'; worker-src 'self';",1),encoding='utf-8')

def sha(b):return hashlib.sha256(b).hexdigest()
def asset_map(root):
    out={}
    for p in sorted(root.rglob('*')):
        if not p.is_file() or p.is_symlink():continue
        rel=p.relative_to(root);key=rel.as_posix()
        if len(rel.parts)==1 and key not in ROOT_FILES:continue
        if len(rel.parts)>1 and (rel.parts[0] not in DIRS or any(x.startswith('.') for x in rel.parts) or 'tests' in rel.parts):continue
        if p.suffix.lower() not in EXTS or not re.fullmatch(r'[A-Za-z0-9_./-]+',key):continue
        out['/'+key]=p.read_bytes()
    require('/index.html' in out and '/v5/r2-safety.js' in out and '/sw.js' not in out,'Invalid generated asset set')
    return out

class ColdHandler(BoundedHandler):
    def do_GET(self):
        if not self.host_ok():return self.error(403,'Host rejected')
        path=urlsplit(self.path).path
        if path=='/__synthetic_capability':
            # Never cache this response or include token in the asset manifest.
            return self.respond(200,{'ok':True,'result':{'token':self.server.token,'session':self.server.session.sid}})
        if path=='/__synthetic_assets_worker.js':
            return self.respond(200,self.server.worker,'text/javascript; charset=utf-8')
        if path=='/__legacy_probe.html' and self.server.legacy_probe is not None:
            return self.send_asset(self.server.legacy_probe,'text/html; charset=utf-8',held=True)
        if path=='/':path='/index.html'
        if path not in self.server.assets:return self.error(404,'Not found')
        if path!='/index.html' and urlsplit(self.path).query:return self.error(404,'Unexpected asset query')
        mime=mimetypes.guess_type(path)[0] or 'application/octet-stream'
        if path.endswith('.js'):mime='text/javascript; charset=utf-8'
        if path.endswith('.webmanifest'):mime='application/manifest+json'
        return self.send_asset(self.server.assets[path],mime)
    def send_asset(self,body,mime,held=False):
        self.send_response(200);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(body)))
        self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff')
        self.send_header('Referrer-Policy','no-referrer');self.send_header('X-Frame-Options','DENY')
        self.send_header('Cross-Origin-Resource-Policy','same-origin')
        if held:self.send_header('Content-Security-Policy',"connect-src 'none'; worker-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'")
        self.end_headers();self.wfile.write(body)

class ColdServer(BoundedServer):
    def __init__(self,session,root,legacy_probe=None,port=0):
        self.session=session;self.root=pathlib.Path(root).resolve();self.token=secrets.token_hex(32)
        self.legacy_probe=legacy_probe
        http.server.ThreadingHTTPServer.__init__(self,('127.0.0.1',port),ColdHandler)
        self.host=f'127.0.0.1:{self.server_port}';self.origin='http://'+self.host
        try:
            self.assets=asset_map(self.root)
            cfg={'origin':self.origin,'session':session.sid,'initialLab':next(iter(session.registry['labs'])),'documentLimit':DOCUMENT_LIMIT}
            # Derive from previously tested bridge via exact pinned transformations.
            old=(HERE/'offline_storage_bridge.js').read_text(encoding='utf-8')
            bridge=extend_bridge(old)
            self.assets['/__synthetic_storage_bridge.js']=('const CAP_SYNTH_CONFIG=Object.freeze('+json.dumps(cfg)+');\n'+bridge).encode()
            require(sum(map(len,self.assets.values()))<=ASSET_LIMIT and len(self.assets)<=512,'Generated static asset capacity exceeded')
            manifest={k:sha(v) for k,v in sorted(self.assets.items())}
            self.manifest=manifest
            self.cache_name='capsicum-synthetic-assets-'+sha(json.dumps(manifest,sort_keys=True).encode())
            config={'origin':self.origin,'cache':self.cache_name,'assets':manifest}
            self.worker=('const CONFIG=Object.freeze('+json.dumps(config)+');\n'+(HERE/'cold_assets_worker.js').read_text(encoding='utf-8')).encode()
            require(self.token.encode() not in self.assets['/__synthetic_storage_bridge.js'],'Capability must not enter cached script')
        except BaseException:self.server_close();raise

def extend_bridge(s):
    from cold_bridge_transform import extend
    return extend(s)
