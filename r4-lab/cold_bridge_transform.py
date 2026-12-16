"""Build-time exact edits to the tested offline bridge, only in generated archive."""
from server import require

def extend(s):
    def one(a,b):
        nonlocal s
        require(s.count(a)==1,'Cold bridge anchor changed: '+a[:90]);s=s.replace(a,b,1)
    one("const controls=[];", """const controls=[];
const SNAP_DB='capsicum-synthetic-verified-snapshot-v1';
let snapshotDB=null,offlineBoot=false,capability=null;
const snapshotId=()=>cfg.session+':'+lab;
const openSnapshots=()=>new Promise((resolve,reject)=>{
  const r=indexedDB.open(SNAP_DB,1);
  r.onupgradeneeded=()=>r.result.createObjectStore('heads',{keyPath:'id'});
  r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result)};
  r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Snapshot database upgrade blocked'));
});
const checksum=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(stable(value)))),v=>v.toString(16).padStart(2,'0')).join('');
function snapshotTransaction(mode,fn){
  return new Promise((resolve,reject)=>{
    const t=snapshotDB.transaction('heads',mode,{durability:'strict'}),o=t.objectStore('heads');
    let result;const r=o.get(snapshotId());
    r.onsuccess=()=>{try{result=fn(o,r.result)}catch(e){try{t.abort()}catch{}reject(e)}};
    t.oncomplete=()=>resolve(result);t.onabort=t.onerror=()=>reject(t.error||Error('Snapshot transaction failed'));
  });
}
function validateHead(h){
  if(!h||h.id!==snapshotId()||h.origin!==cfg.origin||h.session!==cfg.session||h.lab!==lab||!Number.isInteger(h.revision)||h.revision<1||!/^[a-f0-9]{64}$/.test(h.head_hash))throw Error('Snapshot identity or revision invalid');
  if(bytes(h.payload)>cfg.documentLimit)throw Error('Cached snapshot too large');
  CAP5_VALIDATE_BACKUP(h.payload);
}
async function retainHead(h){
  const value={id:snapshotId(),origin:cfg.origin,session:cfg.session,lab,revision:h.revision,head_hash:h.head_hash,payload:copy(h.payload)};
  validateHead(value);
  const record={...value,checksum:await checksum(value)};
  await snapshotTransaction('readwrite',(o,old)=>{
    if(old&&old.revision>record.revision)throw Error('Newer cached revision already exists; reload');
    if(old&&old.revision===record.revision&&old.head_hash!==record.head_hash)throw Error('Cached revision identity conflict');
    o.put(record);
  });
  const observed=await snapshotTransaction('readonly',(_,v)=>v);
  if(stable(observed)!==stable(record))throw Error('Verified snapshot readback mismatch');
}
async function cachedHead(){
  const record=await snapshotTransaction('readonly',(_,v)=>v);
  if(!record)throw Error('No verified local snapshot; connect once to initialize');
  const {checksum:hash,...value}=record;validateHead(value);
  if(await checksum(value)!==hash)throw Error('Cached snapshot checksum mismatch');
  return {revision:value.revision,head_hash:value.head_hash,payload:copy(value.payload),drafts:[],backups:[]};
}
async function getCapability(signal){
  if(capability)return capability;
  let r;try{r=await fetch('/__synthetic_capability',{cache:'no-store',credentials:'omit',redirect:'error',signal})}catch(e){e.networkUnavailable=true;throw e}
  const j=await r.json();
  if(!r.ok||!j.ok||j.result.session!==cfg.session||!/^[a-f0-9]{64}$/.test(j.result.token))throw Error('Synthetic capability identity rejected');
  capability=j.result.token;return capability;
}
async function installOfflineAssets(){
  if(!navigator.onLine)throw Error('Connect before preparing offline assets');
  const expected=cfg.origin+'/__synthetic_assets_worker.js';
  for(const r of await navigator.serviceWorker.getRegistrations()){
    for(const w of [r.active,r.waiting,r.installing])if(w&&w.scriptURL!==expected)throw Error('Unexpected worker; no takeover attempted');
  }
  const r=await navigator.serviceWorker.register('/__synthetic_assets_worker.js',{scope:'/',updateViaCache:'none'});
  const until=Date.now()+90000;
  while(Date.now()<until){
    if(r.active?.state==='activated'&&r.active.scriptURL===expected&&navigator.serviceWorker.controller?.scriptURL===expected){say('Verified offline application assets ready.');return}
    if(!r.installing&&!r.waiting&&!r.active)throw Error('Asset installation failed');
    await new Promise(resolve=>setTimeout(resolve,100));
  }
  throw Error('Offline asset preparation timed out');
}
""")
    one("const r=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-R4-Token':cfg.token},body:JSON.stringify(p),credentials:'omit',redirect:'error',cache:'no-store',signal:signal.signal});","""const token=await getCapability(signal.signal);
    let r;
    try{r=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-R4-Token':token},body:JSON.stringify(p),credentials:'omit',redirect:'error',cache:'no-store',signal:signal.signal})}catch(e){e.networkUnavailable=true;throw e}""")
    one("async function load(){current=await call('status');return current}","async function load(){const observed=await call('status');await retainHead(observed);current=observed;offlineBoot=false;return current}")
    one("await removeConfirmed(q);current=observed;pending=null;","await retainHead(observed);await removeConfirmed(q);current=observed;offlineBoot=false;pending=null;")
    one("current=observed;adopt();reviewedDraft=null;","await retainHead(observed);current=observed;offlineBoot=false;adopt();reviewedDraft=null;")
    one("if(stable(document)===stable(current.payload)&&action==='save-document'){","if(!offlineBoot&&navigator.onLine&&stable(document)===stable(current.payload)&&action==='save-document'){")
    one("const list=await request('labs');session=list.session;lab=list.labs[0].id;database=await openOutbox();await load();adopt();","""session=cfg.session;lab=cfg.initialLab;database=await openOutbox();snapshotDB=await openSnapshots();
  try{
    const list=await request('labs');
    if(list.session!==session||!list.labs.some(x=>x.id===lab))throw Error('Synthetic session identity mismatch');
    await load();
  }catch(e){
    if(!e.networkUnavailable&&!(!navigator.onLine))throw e;
    current=await cachedHead();offlineBoot=true;
  }
  adopt();""")
    one("button(box,'Save staged synthetic state',()=>attemptInside('save-document',payload()));","""button(box,'Prepare verified offline application',installOfflineAssets);
  button(box,'Save staged synthetic state',()=>attemptInside('save-document',payload()));""")
    one("ready=true;go(page);await refreshOutbox();say('Synthetic storage connected at revision '+current.revision+'.');","ready=true;go(page);await refreshOutbox();say(offlineBoot?'Offline cached revision '+current.revision+' loaded; local edits are not committed.':'Synthetic storage connected at revision '+current.revision+'.');")
    one("get staging(){return stageCount>0},stage,save,structured","get staging(){return stageCount>0},get offlineBoot(){return offlineBoot},stage,save,structured")
    # Recovery and reload use the existing authority load; the boot selects the initial
    # workspace, not a silent choice of a previously recovered branch.
    return s
