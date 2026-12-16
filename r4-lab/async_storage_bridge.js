/* Actual generated application, asynchronous synthetic-only storage authority. */
(function(){
'use strict';
const cfg=CAP_SYNTH_CONFIG;
if(location.origin!==cfg.origin||location.hostname!=='127.0.0.1'||!Object.isFrozen(window.CAP_R2))throw Error('Synthetic loopback boundary required');
let current=null,lab=null,pending=null,ready=false,busy=false,reviewRequired=false,reviewedDraft=null,notice=null,preview=null;
const controls=[];
const copy=x=>JSON.parse(JSON.stringify(x));
const stable=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
async function request(action,p={}){
  const signal=new AbortController(),timer=setTimeout(()=>signal.abort(),20000);
  try{
    const r=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-R4-Token':cfg.token},body:JSON.stringify(p),credentials:'omit',redirect:'error',cache:'no-store',signal:signal.signal});
    const out=await r.json();if(!r.ok||!out.ok)throw Error(out.error||'Synthetic request rejected');return out.result;
  }finally{clearTimeout(timer)}
}
const call=(a,p={})=>request(a,{lab,...p});
function say(s){if(notice)notice.textContent=s;const x=document.getElementById('saveStatus');if(x)x.textContent=s}
function payload(rows=current.payload.structuredRecords.records){
  const b={format:'capsicum-backup-v5',legacyState:copy(state),structuredRecords:{version:1,records:copy(rows)}};
  CAP5_VALIDATE_BACKUP(b);
  if(new TextEncoder().encode(JSON.stringify(b)).length>14000)throw Error('Synthetic document exceeds bounded gateway capacity');
  return b;
}
async function load(){current=await call('status');return current}
function adopt(){state=copy(current.payload.legacyState);legacyUnsaved=false}
function makeRequest(document){return {revision:current.revision,head_hash:current.head_hash,request_id:crypto.randomUUID().replaceAll('-',''),document:copy(document)}}
async function exclusive(fn){
  if(busy){say('Synthetic storage operation already in progress. No second save started.');return false}
  busy=true;const shell=document.querySelector('.shell'),wasInert=!!shell?.inert;if(shell)shell.inert=true;
  for(const b of controls)b.disabled=true;
  try{return await fn()}catch(e){say(String(e.message||e));return false}
  finally{busy=false;if(shell)shell.inert=wasInert;for(const b of controls)b.disabled=false}
}
async function retryInside(){
  if(!pending)return false;
  try{
    const q=pending,result=await call(q.action,q.p);
    if(result.status==='CONFLICT'){pending=null;reviewRequired=true;say('Stale synthetic draft retained. Reload to review authority.');return false}
    if(result.status==='DRAFT'){pending=null;reviewedDraft=null;say('Synthetic draft retained. Not committed.');return false}
    if(result.status!=='SAVED')throw Error('Unknown save acknowledgement');
    const observed=await call('status');
    if(observed.revision!==result.revision||stable(observed.payload)!==stable(q.p.document)){
      pending=null;reviewRequired=true;say('A newer authority revision exists. Reload and review before saving.');return false
    }
    current=observed;pending=null;
    if(stable(state)!==stable(q.p.document.legacyState)){reviewRequired=true;legacyUnsaved=true;say('Commit confirmed but local state differs. Reload and review before any new save.');return false}
    legacyUnsaved=false;say('Synthetic revision '+current.revision+' saved.');return true;
  }catch(e){
    // A failed response is not proof that the database did not commit.
    // Retain the exact request and original base, including after HTTP errors.
    say('Uncertain synthetic response. Retry exact request. '+String(e.message||e));return false
  }
}
async function attemptInside(action,document){
  if(pending||reviewRequired){say('Resolve uncertain request or reload reviewed state first.');return false}
  if(stable(document)===stable(current.payload)&&action==='save-document'){
    const observed=await call('status');
    if(observed.head_hash===current.head_hash){say('Synthetic revision unchanged.');return true}
  }
  pending={action,p:makeRequest(document)};say('Saving synthetic records — awaiting confirmation.');return await retryInside();
}
async function save(){const result=await exclusive(async()=>attemptInside('save-document',payload()));legacyUnsaved=!result;return result===true}
async function structured(type,arg){
  if(type==='getAll')return copy(current.payload.structuredRecords.records);
  if(!['put','add','delete'].includes(type))throw Error('Unbound structured operation remains held');
  const ok=await exclusive(async()=>{
    const rows=copy(current.payload.structuredRecords.records);
    if(type==='delete'){
      const i=rows.findIndex(x=>x.id===arg);if(i<0)throw Error('Unknown structured row');
      if(rows.some(x=>x.zone===arg||x.batch===arg||x.detail?.invoiceId===arg))throw Error('Dependent structured records; no delete');
      rows.splice(i,1);
    }else{
      const i=rows.findIndex(x=>x.id===arg?.id);
      if(type==='add'&&i>=0)throw Error('Duplicate structured record');
      if(i<0)rows.push(copy(arg));else rows[i]=copy(arg);
    }
    return attemptInside('save-document',payload(rows));
  });
  if(ok!==true)throw Error('Synthetic structured change not committed; review storage status');
  return arg;
}
function button(box,text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=()=>{void exclusive(fn)};box.append(b);controls.push(b);return b}
const adapter={get ready(){return ready},get busy(){return busy},get uncertain(){return !!pending},save,structured,rows:()=>copy(current.payload.structuredRecords.records),snapshot:()=>copy(current.payload)};
window.CAP_SYNTH_STORAGE=Object.freeze(adapter);
window.addEventListener('beforeunload',e=>{if(busy||pending||reviewRequired||legacyUnsaved){e.preventDefault();e.returnValue=''}});
(async()=>{
  await window.CAP521_READY;
  const list=await request('labs');lab=list.labs[0].id;await load();adopt();
  const box=document.createElement('section');box.setAttribute('aria-label','Isolated synthetic storage controls');box.style.cssText='border:2px solid #176b40;padding:12px;margin:8px;';
  const title=document.createElement('strong');title.textContent='SYNTHETIC APPLICATION BUILD — async storage; original R2 remains active for unbound paths.';box.append(title);
  notice=document.createElement('p');notice.id='syntheticStorageStatus';notice.setAttribute('role','status');box.append(notice);
  button(box,'Save staged synthetic state',()=>attemptInside('save-document',payload()));
  button(box,'Retain synthetic draft',()=>attemptInside('draft-document',payload()));
  button(box,'Retry exact synthetic request',retryInside);
  preview=document.createElement('pre');preview.id='syntheticDraftPreview';box.append(preview);
  button(box,'Review current retained synthetic draft',async()=>{
    if(pending)throw Error('Resolve uncertain request first');
    const observed=await call('status');if(observed.head_hash!==current.head_hash)throw Error('Reload committed authority before reviewing drafts');
    const d=observed.drafts.filter(x=>x.committed_rev===null&&x.base_hash===current.head_hash).at(-1);if(!d)throw Error('No current retained draft; stale drafts require separate review');
    reviewedDraft={id:d.id,target_hash:d.target_hash,target:JSON.parse(d.target)};preview.textContent=JSON.stringify(reviewedDraft.target,null,2);say('Exact retained synthetic draft displayed for review.')
  });
  button(box,'Finish reviewed synthetic draft',async()=>{
    if(pending||reviewRequired||!reviewedDraft)throw Error('Review a current retained synthetic draft first');
    const d=reviewedDraft,result=await call('finish',{id:d.id,target_hash:d.target_hash,confirm:'FINISH REVIEWED SYNTHETIC DRAFT'});
    if(result.status!=='SAVED')throw Error('Stale draft retained');
    const observed=await call('status');if(observed.revision!==result.revision||stable(observed.payload)!==stable(d.target)){reviewRequired=true;throw Error('Reload and review newer authority')}
    current=observed;adopt();reviewedDraft=null;preview.textContent='';go(page);say('Reviewed synthetic draft committed.')
  });
  button(box,'Reload committed synthetic state',async()=>{
    if(pending)throw Error('Resolve uncertain request first');
    await load();adopt();reviewRequired=false;reviewedDraft=null;preview.textContent='';go(page);say('Committed synthetic revision loaded.')
  });
  async function backup(){if(pending||reviewRequired)throw Error('Resolve or review synthetic state first');await call('backup',{confirm:'CREATE SYNTHETIC RECOVERY COPY'});say('Verified synthetic recovery copy created.')}
  button(box,'Create synthetic recovery copy',backup);
  button(box,'Recover into separate synthetic workspace',async()=>{
    if(pending||reviewRequired)throw Error('Resolve or review synthetic state first');
    const observed=await call('status'),b=observed.backups.at(-1);if(!b)throw Error('Create a recovery copy first');
    const out=await call('recover',{backup:b.id,confirm:'RECOVER TO NEW SYNTHETIC LAB'});lab=out.lab;await load();adopt();reviewedDraft=null;preview.textContent='';go(page);say('Recovered separate synthetic workspace; original retained.')
  });
  document.body.prepend(box);
  // Crucial: do not overwrite synchronous global save(). Unconverted callers
  // still execute the actual R2 hold, never a truthy unresolved Promise.
  window.CAP5_ROWS=async()=>adapter.rows();
  window.CAP5_ADD_ROW=async r=>structured('add',r);
  window.CAP5_SNAPSHOT=async()=>adapter.snapshot();
  window.cap5Export=async()=>exclusive(backup);
  ready=true;go(page);say('Synthetic storage connected at revision '+current.revision+'.');
})().catch(e=>say('Synthetic integration blocked: '+e.message));
})();
