/* Generated synthetic application only. Never loaded by the existing candidate. */
(function(){
'use strict';
const cfg=CAP_SYNTH_CONFIG;
if(location.origin!==cfg.origin||location.hostname!=='127.0.0.1'||!window.CAP_R2)throw Error('Synthetic loopback boundary required');
let current=null,lab=null,pending=null,ready=false,notice=null;
const copy=x=>JSON.parse(JSON.stringify(x));
const stable=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
let reviewRequired=false,reviewedDraft=null,preview=null;
function request(action,p={}){
  // Legacy save() is synchronous. This bounded compatibility bridge is for
  // disposable loopback acceptance only, not a proposed production transport.
  const x=new XMLHttpRequest();x.open('POST','/api/'+action,false);
  x.setRequestHeader('Content-Type','application/json');x.setRequestHeader('X-R4-Token',cfg.token);
  x.send(JSON.stringify(p));let out;try{out=JSON.parse(x.responseText)}catch{throw Error('Uncertain synthetic response')}
  if(x.status!==200||!out.ok){const e=Error(out.error||'Synthetic request rejected');e.definitive=x.status>=400&&x.status<500&&out.ok===false;throw e}
  return out.result;
}
function call(a,p={}){return request(a,{lab,...p})}
function say(s){if(notice)notice.textContent=s;const x=document.getElementById('saveStatus');if(x)x.textContent=s}
function payload(rows=current.payload.structuredRecords.records){
  const b={format:'capsicum-backup-v5',legacyState:copy(state),structuredRecords:{version:1,records:copy(rows)}};
  CAP5_VALIDATE_BACKUP(b);return b;
}
function load(){current=call('status');return current}
function adopt(){state=copy(current.payload.legacyState);legacyUnsaved=false}
function makeRequest(document){return {revision:current.revision,head_hash:current.head_hash,request_id:crypto.randomUUID().replaceAll('-',''),document}}
function attempt(action,document){
  if(pending||reviewRequired){say('Resolve uncertain request or reload reviewed state first.');return false}
  if(stable(document)===stable(current.payload)&&action==='save-document'){
    const observed=call('status');
    if(observed.head_hash===current.head_hash){say('Synthetic revision unchanged.');return true}
  }
  pending={action,p:makeRequest(document)};return retry();
}
function retry(){
  if(!pending)return false;
  try{
    const result=call(pending.action,pending.p);
    if(result.status==='CONFLICT'){pending=null;reviewRequired=true;say('Stale synthetic draft retained. Reload to review authority.');return false}
    if(result.status==='DRAFT'){pending=null;reviewedDraft=null;say('Synthetic draft retained. Not committed.');return false}
    const observed=call('status');
    if(observed.revision!==result.revision||stable(observed.payload)!==stable(pending.p.document)){pending=null;reviewRequired=true;say('A newer authority revision exists. Reload and review before saving.');return false}
    current=observed;pending=null;say('Synthetic revision '+current.revision+' saved.');return true;
  }catch(e){if(e.definitive)pending=null;say(e.definitive?e.message:'Uncertain synthetic response. Retry exact request.');return false}
}
function button(section,text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=()=>{try{fn()}catch(e){say(e.message)}};section.append(b);return b}
const adapter={get ready(){return ready},rows:()=>copy(current.payload.structuredRecords.records),snapshot:()=>copy(current.payload)};
window.CAP_SYNTH_STORAGE=Object.freeze(adapter);
(async()=>{
  await window.CAP521_READY;
  const list=request('labs');lab=list.labs[0].id;load();adopt();
  const box=document.createElement('section');box.setAttribute('aria-label','Isolated synthetic storage controls');
  box.style.cssText='border:2px solid #176b40;padding:12px;margin:8px;';
  const title=document.createElement('strong');title.textContent='SYNTHETIC APPLICATION BUILD — generated fixtures only; original R2 remains active for unbound paths.';box.append(title);
  notice=document.createElement('p');notice.id='syntheticStorageStatus';notice.setAttribute('role','status');box.append(notice);
  button(box,'Retain synthetic draft',()=>attempt('draft-document',payload()));
  button(box,'Retry exact synthetic request',retry);
  preview=document.createElement('pre');preview.id='syntheticDraftPreview';box.append(preview);
  button(box,'Review current retained synthetic draft',()=>{if(pending)throw Error('Resolve uncertain request first');const observed=call('status');if(observed.head_hash!==current.head_hash)throw Error('Reload committed authority before reviewing drafts');const d=observed.drafts.filter(x=>x.committed_rev===null&&x.base_hash===current.head_hash).at(-1);if(!d)throw Error('No current retained draft; stale drafts require separate review');reviewedDraft={id:d.id,target_hash:d.target_hash,target:JSON.parse(d.target)};preview.textContent=JSON.stringify(reviewedDraft.target,null,2);say('Exact retained synthetic draft displayed for review.')});
  button(box,'Finish reviewed synthetic draft',()=>{if(pending||reviewRequired||!reviewedDraft)throw Error('Review a current retained synthetic draft first');const d=reviewedDraft;const result=call('finish',{id:d.id,target_hash:d.target_hash,confirm:'FINISH REVIEWED SYNTHETIC DRAFT'});if(result.status!=='SAVED')throw Error('Stale draft retained');const observed=call('status');if(observed.revision!==result.revision||stable(observed.payload)!==stable(d.target)){reviewRequired=true;throw Error('Reload and review newer authority')}current=observed;adopt();reviewedDraft=null;preview.textContent='';go(page);say('Reviewed synthetic draft committed.')});
  button(box,'Reload committed synthetic state',()=>{if(pending)throw Error('Resolve uncertain request first');load();adopt();reviewRequired=false;reviewedDraft=null;preview.textContent='';go(page);say('Committed synthetic revision loaded.')});
  button(box,'Create synthetic recovery copy',()=>{if(pending)throw Error('Resolve uncertain request first');call('backup',{confirm:'CREATE SYNTHETIC RECOVERY COPY'});say('Verified synthetic recovery copy created.')});
  button(box,'Recover into separate synthetic workspace',()=>{if(pending)throw Error('Resolve uncertain request first');load();const b=current.backups.at(-1);if(!b)throw Error('Create a recovery copy first');const out=call('recover',{backup:b.id,confirm:'RECOVER TO NEW SYNTHETIC LAB'});lab=out.lab;load();adopt();reviewRequired=false;reviewedDraft=null;preview.textContent='';go(page);say('Recovered separate synthetic workspace; original retained.')});
  document.body.prepend(box);
  // Retain all application handlers and validators. Bind only the named
  // entrypoints, never mutate CAP_R2 or enable its other blocked operations.
  save=function(){try{const ok=attempt('save-document',payload());legacyUnsaved=!ok;return ok}catch(e){say(e.message);legacyUnsaved=true;return false}};
  window.CAP5_ROWS=async()=>adapter.rows();
  window.CAP5_ADD_ROW=async r=>{const rows=adapter.rows();rows.push(copy(r));if(!attempt('save-document',payload(rows)))throw Error('Synthetic structured save not committed');return r};
  window.CAP5_SNAPSHOT=async()=>adapter.snapshot();
  window.cap5Export=async()=>{try{if(pending||reviewRequired)throw Error('Resolve or review synthetic state first');call('backup',{confirm:'CREATE SYNTHETIC RECOVERY COPY'});say('Verified synthetic recovery copy created.');const p=document.getElementById('v5backupStatus');if(p)p.textContent='Verified synthetic recovery copy created in isolated authority.'}catch(e){say(e.message)}};
  ready=true;go(page);say('Synthetic storage connected at revision '+current.revision+'.');
})().catch(e=>{say('Synthetic integration blocked: '+e.message);});
})();
