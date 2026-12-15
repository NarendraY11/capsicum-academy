/* Phase A R2: mandatory write hold until CR27 mixed-version acceptance.
 * Never a fencing claim about arbitrary existing tabs. No unlock mechanism.
 * Recovery files are observations, not canonical/atomic restorable backups. */
(function(root){
'use strict';
const KEY='capsicum-academy-v1', MESSAGE='R2 SAFETY HOLD — not saved. Export a private recovery draft before leaving. Other old tabs may still write.';
const legacyDrafts=[], attempts=[], forms=new Map();let dirty=false,initial;
function raw(){try{return {status:'READ',value:root.localStorage.getItem(KEY)}}catch(e){return {status:'UNAVAILABLE',error:String(e.message||e)}}}
initial=raw();
function captureLegacy(value){dirty=true;const json=JSON.stringify(value);if(legacyDrafts.at(-1)?.json!==json)legacyDrafts.push({observedAt:new Date().toISOString(),json});return false}
function block(action,payload){dirty=true;if(arguments.length>1){attempts.push({action,observedAt:new Date().toISOString(),json:JSON.stringify(payload)})}throw Error(MESSAGE+' Blocked: '+action)}
function readExisting(name,store,mode,key){return new Promise(resolve=>{
 let settled=false,db,req,missing=false;
 const finish=(v)=>{if(settled)return;settled=true;clearTimeout(timer);try{db?.close()}catch{}resolve(v)};
 const timer=setTimeout(()=>finish({status:'UNAVAILABLE',error:'Read timed out'}),5000);
 try{req=root.indexedDB.open(name,1)}catch(e){finish({status:'UNAVAILABLE',error:String(e.message||e)});return}
 req.onupgradeneeded=e=>{missing=e.oldVersion===0;try{req.transaction.abort()}catch(err){finish({status:'UNAVAILABLE',error:String(err.message||err)})}};
 req.onerror=()=>finish({status:missing?'ABSENT':'UNAVAILABLE',error:missing?undefined:String(req.error?.message||'Read failed')});
 req.onblocked=()=>finish({status:'UNAVAILABLE',error:'Database blocked'});
 req.onsuccess=()=>{db=req.result;if(settled){db.close();return}db.onversionchange=()=>finish({status:'UNAVAILABLE',error:'Database version changed'});try{
 const tx=db.transaction(store,'readonly'),obj=tx.objectStore(store),q=mode==='all'?obj.getAll():obj.get(key);let result;
 q.onsuccess=()=>{result=q.result};tx.oncomplete=()=>finish({status:'READ',value:result===undefined?null:result});tx.onerror=tx.onabort=()=>finish({status:'UNAVAILABLE',error:'Read transaction failed'});
 }catch(e){finish({status:'UNAVAILABLE',error:String(e.message||e)})}};
})}
const observeRows=()=>readExisting('capsicum-farm-records-v35','records','all');
const observeJournal=()=>readExisting('capsicum-restore-journal-v521','journal','one','pending');
async function rows(){const a=await observeRows();if(a.status==='ABSENT')return [];if(a.status!=='READ'||!Array.isArray(a.value))throw Error('Structured records unavailable; do not treat as empty.');return a.value}
function formEvent(e){const t=e.target;if(!t?.matches?.('input,textarea,select')||!t.id)return;const type=(t.type||'').toLowerCase();if(['password','hidden','file','button','submit','reset'].includes(type)||/password|token|secret|^ck3$|^cu3$|^ce3$|^cp3$|email/i.test(t.id)||t.autocomplete==='current-password'||t.autocomplete==='new-password')return;dirty=true;const route=root.location?.pathname+' '+(root.location?.search||'');const field={route,id:t.id,kind:type,value:type==='checkbox'||type==='radio'?t.checked:t.value};forms.set(route+'#'+t.id,field)}
function draftFile(value){return JSON.stringify({format:'capsicum-r2-draft-only-v1',restorable:false,warning:'Private unsaved draft. Do not import as a backup.',draft:value},null,2)}
async function recovery(currentDraft){const currentDraftJson=JSON.stringify(currentDraft);const first=raw(),records=await observeRows(),pending=await observeJournal(),last=raw();return {format:'capsicum-r2-recovery-observations-v1',restorable:false,atomic:false,warning:'Private recovery evidence only; stores were observed separately. Old tabs may still write. Do not import or merge automatically.',exportedAt:new Date().toISOString(),legacyAtOpen:initial,legacyBeforeReads:first,legacyAfterReads:last,legacyReadChanged:first.status!=='READ'||last.status!=='READ'||first.value!==last.value,structuredObservation:records,journalObservation:pending,currentDraft:currentDraftJson,legacyDrafts:[...legacyDrafts],blockedOperations:[...attempts],unsubmittedFields:[...forms.values()]}}
function installUI(getState,download){const d=root.document;if(!d)return;const banner=d.createElement('section');banner.setAttribute('role','region');banner.setAttribute('aria-label','Phase A R2 safety hold');banner.style.cssText='border:2px solid #b7791f;padding:12px;margin:8px;background:#fff5d7;color:#402700;position:relative;z-index:10';const text=d.createElement('p');text.textContent=MESSAGE+' All edits in this candidate are temporary. Normal backup/restore, structured writes and cloud sync are blocked.';banner.append(text);const button=d.createElement('button');button.type='button';button.textContent='Download private recovery and drafts';banner.append(button);const status=d.createElement('p');status.setAttribute('role','status');banner.append(status);button.onclick=async()=>{try{button.disabled=true;const b=await recovery(getState());download('capsicum-r2-recovery-observations.json',JSON.stringify(b,null,2),'application/json');status.textContent='Recovery-only download requested. Verify file is saved privately; no device records changed.'}catch(e){status.textContent='Recovery download failed — keep this tab open: '+e.message}finally{button.disabled=false}};d.body.prepend(banner);d.addEventListener('input',formEvent,true);d.addEventListener('change',formEvent,true);root.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});root.addEventListener('storage',e=>{if(e.key===KEY||e.key===null)status.textContent='Another tab may have changed saved records. This draft was not merged or saved.'});}
Object.defineProperty(root,'CAP_R2',{value:Object.freeze({message:MESSAGE,captureLegacy,block,rows,observeRows,observeJournal,recovery,draftFile,installUI,readExisting}),writable:false,configurable:false});
})(typeof window==='undefined'?globalThis:window);
