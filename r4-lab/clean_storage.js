'use strict';
// Only transient UI state; no browser storage, cloud APIs, service worker or imports.
const $=id=>document.getElementById(id), token=location.hash.slice(1);
let state=null, lab=null, busy=false, pending=null, reviewRequired=false;
async function post(action,p={}){
  const r=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-R4-Token':token},body:JSON.stringify(p),credentials:'omit',cache:'no-store',redirect:'error'});
  const j=await r.json();
  if(!r.ok||!j.ok){const e=Error(j.error||'Request rejected');e.definitive=r.status>=400&&r.status<500&&j.ok===false;throw e}
  return j.result;
}
function say(s){$('status').textContent=s}
function controls(){
  $('save').disabled=busy||!state||!!pending||reviewRequired;
  $('retry').disabled=busy||!pending;
  $('refresh').disabled=busy||!lab||!!pending;
  $('lab').disabled=busy||!!pending;
  $('backup').disabled=busy||!state||!!pending;
  for(const b of document.querySelectorAll('#drafts button,#backups button'))b.disabled=busy||!!pending;
}
function button(text,fn){const b=document.createElement('button');b.type='button';b.textContent=text;b.addEventListener('click',()=>run(fn));return b}
async function run(fn){if(busy)return;busy=true;controls();try{await fn()}catch(e){say(e.message)}finally{busy=false;controls()}}
function render(){
  $('revision').textContent=state.revision;
  $('snapshot').textContent=JSON.stringify(state.payload,null,2);
  $('drafts').replaceChildren();$('backups').replaceChildren();
  for(const d of state.drafts.filter(d=>d.committed_rev===null)){
    const row=document.createElement('div'), pre=document.createElement('pre');
    pre.textContent=JSON.stringify({id:d.id,base_revision:d.base_rev,operation:JSON.parse(d.operation),status:d.base_hash===state.head_hash?'CURRENT':'STALE'},null,2);
    row.append(pre,button('Finish reviewed draft',async()=>{const x=await post('finish',{lab,id:d.id,target_hash:d.target_hash,confirm:'FINISH REVIEWED SYNTHETIC DRAFT'});await load();reviewRequired=x.status==='CONFLICT';say(reviewRequired?'Stale draft retained. Refresh and review before new save.':'Draft saved.')}));$('drafts').append(row);
  }
  for(const b of state.backups){const row=document.createElement('div');row.textContent='Revision '+b.revision+' · '+b.id;row.append(button('Recover into new workspace',async()=>{const x=await post('recover',{lab,backup:b.id,confirm:'RECOVER TO NEW SYNTHETIC LAB'});await list(x.lab);say('Recovered into separate workspace. Original retained.')}));$('backups').append(row)}
}
async function load(){state=await post('status',{lab});render()}
async function list(selected){const x=await post('labs');$('lab').replaceChildren();for(const item of x.labs){const o=document.createElement('option');o.value=item.id;o.textContent='Synthetic workspace '+item.id.slice(0,8);$('lab').append(o)}lab=selected||x.labs[0].id;$('lab').value=lab;await load();reviewRequired=false}
async function exact(){
  let result;try{result=await post('save',pending)}catch(e){if(e.definitive){pending=null;reviewRequired=true;throw e}say('Uncertain save. Retry the exact request; saved drafts are retained.');return}
  pending=null;await load();reviewRequired=result.status==='CONFLICT';say(reviewRequired?'Stale draft retained. Refresh and review before new save.':'Saved successfully.');
}
$('save').addEventListener('click',()=>run(async()=>{
  const key=$('key').value;pending={lab,revision:state.revision,head_hash:state.head_hash,request_id:state.request_id,operation:{kind:key==='fixture'?'note':'record',key,value:$('value').value}};await exact();
}));
$('retry').addEventListener('click',()=>run(exact));
$('refresh').addEventListener('click',()=>run(async()=>{await load();reviewRequired=false;say('Current revision reviewed.')}));
$('lab').addEventListener('change',()=>run(async()=>{lab=$('lab').value;await load();reviewRequired=false;say('Workspace loaded.')}));
$('backup').addEventListener('click',()=>run(async()=>{await post('backup',{lab,confirm:'CREATE SYNTHETIC RECOVERY COPY'});await load();say('Recovery copy created.')}));
run(async()=>{await list();say('Connected to clean synthetic storage.')});
