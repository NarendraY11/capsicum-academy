#!/usr/bin/env python3
"""Capsicum R3 local synthetic reference implementation; no browser bridge or network."""
import argparse, contextlib, hashlib, json, os, pathlib, re, sqlite3, tempfile, uuid

MAGIC='capsicum-r3-synthetic-lab-v1'
LIMIT=15_000_000
TOKEN=re.compile(r'^synthetic-[A-Za-z0-9_-]{1,60}$')
class Hold(Exception): pass
class Conflict(Hold): pass

def require(ok, msg):
    if not ok: raise Hold(msg)
def canon(v): return json.dumps(v,ensure_ascii=False,sort_keys=True,separators=(',',':'),allow_nan=False)
def digest(v): return hashlib.sha256(canon(v).encode()).hexdigest()
def clone(v): return json.loads(canon(v))
def atomic_json(p,v):
    tmp=p.with_name(p.name+'.'+uuid.uuid4().hex+'.tmp')
    try:
        with tmp.open('x',encoding='utf8') as f:
            f.write(canon(v));f.flush();os.fsync(f.fileno())
        os.replace(tmp,p)
        fd=os.open(p.parent,os.O_RDONLY);os.fsync(fd);os.close(fd)
    finally:
        if tmp.exists():tmp.unlink()

def fixture():
    def row(i,k,z,b):return dict(id=i,kind=k,date='2020-12-01',name='Synthetic '+i,note='synthetic-initial',zone=z,batch=b,quantity=None,unit='',status='recorded',r3Unknown={'keep':[1,'हिंदी']})
    return dict(format='capsicum-backup-v5',legacyState=dict(done={},answers={},notes={'fixture':'synthetic-initial'},checks={},start='',log=[],r3Fixture=MAGIC,r3Unknown={'nested':['हिंदी',42]}),structuredRecords=dict(version=1,records=[row('synthetic-zone','zone','',''),row('synthetic-batch','batch','synthetic-zone',''),row('synthetic-observation','observation','synthetic-zone','synthetic-batch')]))

def validate(p):
    # Deliberately restricted fixture contract, NOT a general farm-data importer.
    require(isinstance(p,dict) and set(p)=={'format','legacyState','structuredRecords'} and p.get('format')=='capsicum-backup-v5','Unsupported synthetic snapshot')
    a=p['legacyState']; b=p['structuredRecords']; base=fixture()
    require(isinstance(a,dict) and set(a)==set(base['legacyState']) and a.get('r3Fixture')==MAGIC,'Synthetic legacy fixture only')
    require(all(a[k]==base['legacyState'][k] for k in a if k!='notes'),'Non-fixture legacy field')
    require(isinstance(a['notes'],dict) and len(a['notes'])<=64 and 'fixture' in a['notes'] and all(isinstance(k,str) and re.fullmatch(r'[A-Za-z0-9_-]{1,60}',k) and isinstance(v,str) and TOKEN.fullmatch(v) for k,v in a['notes'].items()),'Synthetic notes only')
    require(isinstance(b,dict) and set(b)=={'version','records'} and type(b['version']) is int and b['version']==1 and isinstance(b['records'],list) and len(b['records'])==3,'Synthetic record fixture only')
    expected={r['id']:r for r in base['structuredRecords']['records']}
    ids=[]
    for r in b['records']:
        require(isinstance(r,dict) and r.get('id') in expected,'Unexpected synthetic row');e=expected[r['id']];ids.append(r['id'])
        require(set(r)==set(e) and all(r[k]==e[k] for k in e if k!='note'),'Synthetic row contract')
        require(isinstance(r['note'],str) and TOKEN.fullmatch(r['note']),'Synthetic row note only')
    require(len(set(ids))==3,'Duplicate/missing fixture IDs'); require(len(canon(p).encode())<=LIMIT,'Snapshot too large');return clone(p)

def change(p,op):
    if isinstance(op,list):
        require(1<=len(op)<=8 and all(isinstance(x,dict) for x in op),'Invalid combined synthetic edit')
        out=clone(p)
        for item in op:out=change(out,item)
        return out
    require(isinstance(op,dict) and set(op)=={'kind','key','value'} and isinstance(op['value'],str) and TOKEN.fullmatch(op['value']),'Synthetic edit only')
    out=clone(p)
    if op['kind']=='note':
        require(isinstance(op['key'],str) and re.fullmatch(r'[A-Za-z0-9_-]{1,60}',op['key']),'Invalid note key');out['legacyState']['notes'][op['key']]=op['value']
    elif op['kind']=='record':
        rows=[r for r in out['structuredRecords']['records'] if r['id']==op['key']];require(len(rows)==1,'Unknown synthetic record');rows[0]['note']=op['value']
    else:raise Hold('Unknown operation')
    return validate(out)

SCHEMA='''CREATE TABLE meta(key TEXT PRIMARY KEY,value TEXT NOT NULL);
CREATE TABLE history(rev INTEGER PRIMARY KEY, parent TEXT NOT NULL, payload TEXT NOT NULL, payload_hash TEXT NOT NULL, entry_hash TEXT NOT NULL UNIQUE, action TEXT NOT NULL, op_id TEXT NOT NULL UNIQUE);
CREATE TABLE observations(hash TEXT PRIMARY KEY,payload TEXT NOT NULL);
CREATE TABLE migration(id TEXT PRIMARY KEY, source_hash TEXT NOT NULL REFERENCES observations(hash), status TEXT NOT NULL CHECK(status IN ('PREPARED','ABORTED','COMMITTED')));
CREATE TABLE drafts(id TEXT PRIMARY KEY, base_rev INTEGER NOT NULL REFERENCES history(rev), base_hash TEXT NOT NULL, operation TEXT NOT NULL, target TEXT NOT NULL, target_hash TEXT NOT NULL, committed_rev INTEGER REFERENCES history(rev));'''

def request_key(value):
    require(isinstance(value,str) and re.fullmatch(r'[a-f0-9]{32}',value),'Invalid replay ID');return value

def entry_hash(rev,parent,payload_hash,action,op_id):return digest([rev,parent,payload_hash,action,op_id])

class Lab:
    """Only opens directories bearing our fixture marker; no real backup import or network."""
    def __init__(self,root):
        self.root=pathlib.Path(root).resolve();self.db=self.root/'authoritative.sqlite';self.old=self.root/'legacy-fixture.json'
        require((self.root/'LAB-SYNTHETIC').is_file() and (self.root/'LAB-SYNTHETIC').read_text()==MAGIC and self.db.is_file() and not self.db.is_symlink() and not self.old.is_symlink(),'Not a generated synthetic lab')
    @classmethod
    def create(cls):
        root=pathlib.Path(tempfile.mkdtemp(prefix='capsicum-r3-synthetic-'));os.chmod(root,0o700)
        (root/'LAB-SYNTHETIC').write_text(MAGIC);atomic_json(root/'legacy-fixture.json',fixture())
        db=root/'authoritative.sqlite'
        with contextlib.closing(sqlite3.connect(db)) as c:
            c.execute('PRAGMA journal_mode=WAL');c.execute('PRAGMA synchronous=FULL');c.executescript(SCHEMA);c.executemany('INSERT INTO meta VALUES (?,?)',[('magic',MAGIC),('head','0'),('head_hash','GENESIS')]);c.commit()
        os.chmod(db,0o600);return cls(root)
    def conn(self):
        c=sqlite3.connect(self.db,timeout=10,isolation_level=None);c.row_factory=sqlite3.Row;c.execute('PRAGMA foreign_keys=ON');c.execute('PRAGMA synchronous=FULL');return c
    @contextlib.contextmanager
    def txn(self):
        with contextlib.closing(self.conn()) as c:
            c.execute('BEGIN IMMEDIATE')
            try:self.verify(c);yield c;self.verify(c);c.execute('COMMIT')
            except BaseException:
                if c.in_transaction:c.execute('ROLLBACK')
                raise
    def verify(self,c):
        m=dict(c.execute('SELECT key,value FROM meta').fetchall());require(set(m)=={'magic','head','head_hash'} and m['magic']==MAGIC,'Invalid lab metadata')
        parent='GENESIS';rev=0;hist={}
        for r in c.execute('SELECT * FROM history ORDER BY rev'):
            rev+=1;require(r['rev']==rev and r['parent']==parent,'Revision chain broken');v=validate(json.loads(r['payload']));h=digest(v)
            require(r['payload']==canon(v) and h==r['payload_hash'] and r['entry_hash']==entry_hash(rev,parent,h,r['action'],r['op_id']),'Revision integrity failure');parent=r['entry_hash'];hist[rev]=r
        require(m['head']==str(rev) and m['head_hash']==parent,'Head mismatch')
        obs={r['hash']:r['payload'] for r in c.execute('SELECT * FROM observations')}
        for h,p in obs.items():require(canon(validate(json.loads(p)))==p and digest(json.loads(p))==h,'Observation integrity failure')
        migrations=list(c.execute('SELECT * FROM migration'))
        require(sum(r['status']=='PREPARED' for r in migrations)<=1,'Multiple pending migrations')
        committed=[r for r in migrations if r['status']=='COMMITTED'];require(len(committed)==(1 if rev else 0),'Migration state mismatch')
        if rev:
            x=committed[0];require(hist[1]['action']=='migration' and hist[1]['op_id']==x['id'] and hist[1]['payload_hash']==x['source_hash'],'Migration provenance mismatch')
        for r in migrations:require(r['source_hash'] in obs,'Missing source observation')
        for d in c.execute('SELECT * FROM drafts'):
            b=hist.get(d['base_rev']);require(b is not None and b['entry_hash']==d['base_hash'],'Draft base missing')
            v=change(json.loads(b['payload']),json.loads(d['operation']));require(d['target']==canon(v) and d['target_hash']==digest(v),'Draft integrity failure')
            if d['committed_rev'] is not None:
                r=hist.get(d['committed_rev']);require(r is not None and r['action']=='draft' and r['op_id']==d['id'] and r['payload_hash']==d['target_hash'] and r['rev']==d['base_rev']+1,'Draft commit mismatch')
        for r in hist.values():
            if r['action']=='draft':require(c.execute('SELECT committed_rev FROM drafts WHERE id=?',(r['op_id'],)).fetchone()[0]==r['rev'],'Orphan draft revision')
            elif r['action']=='rollback':
                target=int(r['op_id'].split(':')[1]);require(target<r['rev'] and hist[target]['payload_hash']==r['payload_hash'],'Rollback provenance mismatch')
            else:require(r['action']=='migration' and r['rev']==1,'Unknown revision action')
        return rev,parent
    def head(self,c):
        r=c.execute('SELECT * FROM history ORDER BY rev DESC LIMIT 1').fetchone();require(r is not None,'Migration not committed');return r
    def append(self,c,p,action,op_id):
        p=validate(p);rev,prev=self.verify(c) if action=='migration' else (int(c.execute("SELECT value FROM meta WHERE key='head'").fetchone()[0]),c.execute("SELECT value FROM meta WHERE key='head_hash'").fetchone()[0]);rev+=1;h=digest(p);e=entry_hash(rev,prev,h,action,op_id)
        c.execute('INSERT INTO history VALUES (?,?,?,?,?,?,?)',(rev,prev,canon(p),h,e,action,op_id));c.execute("UPDATE meta SET value=? WHERE key='head'",(str(rev),));c.execute("UPDATE meta SET value=? WHERE key='head_hash'",(e,));return rev
    def read_old(self):
        require(self.old.is_file() and not self.old.is_symlink() and self.old.stat().st_size<=LIMIT,'Legacy fixture unavailable or oversized')
        return validate(json.loads(self.old.read_text(encoding='utf8')))
    def observation(self,c,p):
        h=digest(p);c.execute('INSERT OR IGNORE INTO observations VALUES (?,?)',(h,canon(p)));return h
    def prepare(self):
        p=self.read_old()
        with self.txn() as c:
            require(self.verify(c)[0]==0,'Already migrated');require(not c.execute("SELECT 1 FROM migration WHERE status='PREPARED'").fetchone(),'Pending migration exists');h=self.observation(c,p);i='migration-'+uuid.uuid4().hex;c.execute('INSERT INTO migration VALUES (?,?,?)',(i,h,'PREPARED'));return {'id':i,'source_hash':h}
    def abort(self,i):
        with self.txn() as c:require(c.execute("UPDATE migration SET status='ABORTED' WHERE id=? AND status='PREPARED'",(i,)).rowcount==1,'No matching pending migration')
    def migrate(self,i,approved,confirm):
        require(confirm=='MIGRATE SYNTHETIC ONLY','Explicit migration confirmation required')
        with self.txn() as c:
            r=c.execute('SELECT * FROM migration WHERE id=?',(i,)).fetchone();require(r is not None and r['source_hash']==approved,'Wrong migration/digest');
            if r['status']=='COMMITTED':return 1
            require(r['status']=='PREPARED' and self.verify(c)[0]==0,'Migration not eligible')
            if digest(self.read_old())!=approved:raise Conflict('Legacy fixture changed; preserve observations and prepare again')
            p=json.loads(c.execute('SELECT payload FROM observations WHERE hash=?',(approved,)).fetchone()[0]);rev=self.append(c,p,'migration',i);c.execute("UPDATE migration SET status='COMMITTED' WHERE id=?",(i,))
        return rev
    def observe(self):
        p=self.read_old()
        with self.txn() as c:
            h=self.observation(c,p);r=c.execute("SELECT source_hash FROM migration WHERE status='COMMITTED'").fetchone();return {'observed_hash':h,'migration_hash':r[0] if r else None,'drift':bool(r and h!=r[0]),'atomic_with_legacy':False,'automatic_merge':False}
    def status(self):
        with contextlib.closing(self.conn()) as c:
            c.execute('BEGIN');n,h=self.verify(c);r=c.execute('SELECT * FROM history WHERE rev=?',(n,)).fetchone();return {'revision':n,'head_hash':h,'payload':json.loads(r['payload']) if r else None,'history':[dict(x) for x in c.execute('SELECT rev,parent,payload_hash,entry_hash,action,op_id FROM history ORDER BY rev')],'drafts':[dict(x) for x in c.execute('SELECT * FROM drafts ORDER BY id')],'migrations':[dict(x) for x in c.execute('SELECT * FROM migration ORDER BY rowid')],'observations':c.execute('SELECT COUNT(*) FROM observations').fetchone()[0],'recovery_info':json.loads((self.root/'recovery_info.json').read_text()) if (self.root/'recovery_info.json').is_file() else None}
    def draft(self,base_rev,base_hash,op,request_id=None):
        with self.txn() as c:
            b=c.execute('SELECT * FROM history WHERE rev=?',(base_rev,)).fetchone();require(b is not None and b['entry_hash']==base_hash,'Unknown draft base');target=change(json.loads(b['payload']),op);i='draft-'+(request_key(request_id) if request_id is not None else uuid.uuid4().hex)
            prior=c.execute('SELECT * FROM drafts WHERE id=?',(i,)).fetchone()
            if prior is not None:
                require((prior['base_rev'],prior['base_hash'],prior['operation'],prior['target_hash'])==(base_rev,base_hash,canon(op),digest(target)),'Replay ID already used for a different draft');return i
            c.execute('INSERT INTO drafts VALUES (?,?,?,?,?,?,NULL)',(i,base_rev,base_hash,canon(op),canon(target),digest(target)));return i
    def commit(self,i,expected_target_hash,confirm):
        require(confirm=='COMMIT SYNTHETIC DRAFT','Explicit commit confirmation required')
        with self.txn() as c:
            d=c.execute('SELECT * FROM drafts WHERE id=?',(i,)).fetchone();require(d is not None and d['target_hash']==expected_target_hash,'Unknown draft or target mismatch');
            if d['committed_rev'] is not None:return d['committed_rev']
            h=self.head(c)
            if (h['rev'],h['entry_hash'])!=(d['base_rev'],d['base_hash']):raise Conflict('Stale draft retained; explicit review/rebase required')
            n=self.append(c,json.loads(d['target']),'draft',i);c.execute('UPDATE drafts SET committed_rev=? WHERE id=?',(n,i));return n
    def rebase(self,i,expected_head,confirm,request_id=None):
        require(confirm=='REVIEW AND REBASE SYNTHETIC DRAFT','Explicit rebase required')
        with self.txn() as c:
            d=c.execute('SELECT * FROM drafts WHERE id=?',(i,)).fetchone();require(d is not None,'No matching draft')
            op=json.loads(d['operation']);j='draft-'+(digest(['rebase',i,request_key(request_id)])[:32] if request_id is not None else uuid.uuid4().hex)
            prior=c.execute('SELECT * FROM drafts WHERE id=?',(j,)).fetchone()
            if prior is not None:
                require(prior['base_hash']==expected_head and prior['operation']==canon(op),'Replay ID already used for a different rebase');return j
            require(d['committed_rev'] is None,'No pending draft');h=self.head(c);require(h['entry_hash']==expected_head,'Head changed');target=change(json.loads(h['payload']),op);c.execute('INSERT INTO drafts VALUES (?,?,?,?,?,?,NULL)',(j,h['rev'],h['entry_hash'],canon(op),canon(target),digest(target)));return j
    def rollback(self,target_rev,expected_head,expected_payload,confirm,request_id=None):
        require(confirm=='ROLLBACK SYNTHETIC ONLY','Explicit rollback required')
        with self.txn() as c:
            op='rollback:'+str(target_rev)+':'+(request_key(request_id) if request_id is not None else uuid.uuid4().hex)
            prior=c.execute('SELECT * FROM history WHERE op_id=?',(op,)).fetchone()
            if prior is not None:
                require(prior['parent']==expected_head and prior['payload_hash']==expected_payload,'Replay ID already used for a different rollback');return prior['rev']
            h=self.head(c);t=c.execute('SELECT * FROM history WHERE rev=?',(target_rev,)).fetchone();require(t is not None and target_rev<h['rev'] and t['payload_hash']==expected_payload and h['entry_hash']==expected_head,'Rollback approval stale or target invalid');return self.append(c,json.loads(t['payload']),'rollback',op)
    def backup(self):
        # No automatic old-source merge: record an explicit observation, then take an atomic SQLite snapshot.
        old_status='READ'
        try:obs=self.observe();observed_hash=obs['observed_hash']
        except (Hold,ValueError,OSError):
            old_status='UNAVAILABLE_LAST_VERIFIED_COPY_ONLY'
            with contextlib.closing(self.conn()) as c:
                c.execute('BEGIN');self.verify(c);r=c.execute('SELECT hash FROM observations ORDER BY rowid DESC LIMIT 1').fetchone();require(r is not None,'No verified legacy fixture observation available; no migrated authority to recover');observed_hash=r[0]
        dest=self.root/('recovery-'+uuid.uuid4().hex);dest.mkdir(mode=0o700);p=dest/'snapshot.sqlite'
        try:
            with contextlib.closing(self.conn()) as src,contextlib.closing(sqlite3.connect(p)) as dst:src.backup(dst);dst.commit()
            os.chmod(p,0o600);require(p.stat().st_size<=LIMIT,'Recovery backup above 15 MB; original lab retained')
            with contextlib.closing(sqlite3.connect(p)) as c:
                c.row_factory=sqlite3.Row;require(c.execute('PRAGMA integrity_check').fetchone()[0]=='ok','SQLite integrity failure');n,h=self.verify(c);require(c.execute('SELECT 1 FROM observations WHERE hash=?',(observed_hash,)).fetchone() is not None,'Missing old observation')
            atomic_json(dest/'manifest.json',dict(format=MAGIC,sha256=hashlib.sha256(p.read_bytes()).hexdigest(),bytes=p.stat().st_size,revision=n,head_hash=h,observed_old=observed_hash,old_status=old_status,atomic_with_legacy=False));return dest
        except BaseException:
            # Keep failed partial artifacts explicitly unusable (no manifest).
            raise
    @classmethod
    def recover(cls,src_lab,backup_dir,confirm):
        require(confirm=='RECOVER TO NEW SYNTHETIC LAB','Explicit new-lab recovery required');d=pathlib.Path(backup_dir).resolve();require(d.parent==src_lab.root and d.name.startswith('recovery-'),'Only lab-generated recovery directory accepted');m=json.loads((d/'manifest.json').read_text());require(m.get('old_status') in ('READ','UNAVAILABLE_LAST_VERIFIED_COPY_ONLY') and m.get('atomic_with_legacy') is False,'Invalid recovery source status');p=d/'snapshot.sqlite';require(not p.is_symlink() and m.get('format')==MAGIC and p.stat().st_size==m['bytes']<=LIMIT and hashlib.sha256(p.read_bytes()).hexdigest()==m['sha256'],'Recovery digest or capacity mismatch')
        with contextlib.closing(sqlite3.connect(p.as_uri()+'?mode=ro',uri=True)) as c:
            c.row_factory=sqlite3.Row;require(c.execute('PRAGMA integrity_check').fetchone()[0]=='ok','Recovery SQLite integrity failure');n,h=src_lab.verify(c);require((n,h)==(m['revision'],m['head_hash']),'Recovery head mismatch');o=c.execute('SELECT payload FROM observations WHERE hash=?',(m['observed_old'],)).fetchone();require(o is not None,'Missing observed source');old=validate(json.loads(o[0]));fresh=cls.create()
            with contextlib.closing(fresh.conn()) as dst:c.backup(dst)
        atomic_json(fresh.old,old);atomic_json(fresh.root/'recovery_info.json',dict(format=MAGIC,source_observation_hash=m['observed_old'],old_status=m['old_status'],legacy_is_recovered_copy=True,atomic_with_legacy=False));fresh.status();return fresh

def main():
    p=argparse.ArgumentParser(description='Local synthetic R3 lab; never connect to actual farm records.');p.add_argument('command',choices=['init','demo','status','prepare','abort','migrate','observe','draft','commit','rebase','rollback','backup','recover']);p.add_argument('--lab');p.add_argument('--id');p.add_argument('--hash');p.add_argument('--target-hash');p.add_argument('--rev',type=int);p.add_argument('--kind',choices=['note','record']);p.add_argument('--key');p.add_argument('--value');p.add_argument('--confirm');p.add_argument('--backup');a=p.parse_args()
    if a.command in ('init','demo'):
        l=Lab.create();out={'lab':str(l.root)}
        if a.command=='demo':
            m=l.prepare();l.migrate(m['id'],m['source_hash'],'MIGRATE SYNTHETIC ONLY');s=l.status();i=l.draft(s['revision'],s['head_hash'],dict(kind='note',key='demo',value='synthetic-demo'));d=next(x for x in l.status()['drafts'] if x['id']==i);l.commit(i,d['target_hash'],'COMMIT SYNTHETIC DRAFT');out['status']=l.status();out['backup']=str(l.backup())
    else:
        require(a.lab,'--lab required');l=Lab(a.lab)
        handlers={'status':l.status,'prepare':l.prepare,'abort':lambda:l.abort(a.id),'migrate':lambda:l.migrate(a.id,a.hash,a.confirm),'observe':l.observe,'draft':lambda:l.draft(a.rev,a.hash,dict(kind=a.kind,key=a.key,value=a.value)),'commit':lambda:l.commit(a.id,a.target_hash,a.confirm),'rebase':lambda:l.rebase(a.id,a.hash,a.confirm),'rollback':lambda:l.rollback(a.rev,a.hash,a.target_hash,a.confirm),'backup':lambda:str(l.backup()),'recover':lambda:str(Lab.recover(l,a.backup,a.confirm).root)};out=handlers[a.command]()
    print(json.dumps(out,ensure_ascii=False,indent=2))
if __name__=='__main__':
    try:main()
    except (Hold,sqlite3.Error,ValueError,OSError) as e:raise SystemExit('HOLD: '+str(e))
