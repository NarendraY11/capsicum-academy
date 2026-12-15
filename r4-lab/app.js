'use strict';
// No localStorage/IndexedDB, cookies, cloud APIs, file import, or service worker.
const $=id=>document.getElementById(id), token=location.hash.slice(1);
const fmt=x=>JSON.stringify(x,null,2), post=async(action,p={})=>{
  const r=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-R4-Token':token},body:JSON.stringify(p),credentials:'omit',cache:'no-store',redirect:'error'});
  const j=await r.json();if(!r.ok||!j.ok){const e=Error(j.error||'Request rejected');e.definitive=r.status>=400&&r.status<500&&j.ok===false;throw e}return j.result;
};
let state=null,lab=null,base=null,dirty=false,preview=null,busy=false,connected=false,pendingRequest=null;
const editFields=['kind','key','value'];
function say(s,error=false){$('status').textContent=s;$('status').classList.toggle('error',error)}
function call(a,p={}){if(!lab)throw Error('Select a generated lab');return post(a,{lab,...p})}
// Replay IDs are issued by the local server. Preserve the exact request until a definitive reply.
async function submitReviewed(action,p,complete){
  if(pendingRequest)throw Error('Resolve the uncertain request first');
  if(!/^[a-f0-9]{32}$/.test(state?.request_id||''))throw Error('Refresh saved state before submitting');
  pendingRequest={lab,action,p:{...p,request_id:state.request_id},complete};
  return retryReviewed();
}
async function retryReviewed(){
  const q=pendingRequest;if(!q||q.lab!==lab)throw Error('No matching uncertain request');
  let result;try{result=await call(q.action,q.p)}catch(e){if(e.definitive)pendingRequest=null;throw e}
  pendingRequest=null;await q.complete(result);
}
function make(tag,txt,cls){const x=document.createElement(tag);if(txt!==undefined)x.textContent=txt;if(cls)x.className=cls;return x}
function actionButton(text,fn,secondary=false){const b=make('button',text,secondary?'secondary':'');b.type='button';b.addEventListener('click',()=>run(fn));return b}
function cards(el,items,render,empty){el.replaceChildren();if(!items.length)el.append(make('p',empty,'muted'));for(const item of items){const box=make('div',undefined,'item');render(box,item);el.append(box)}}
function controls(){const ready=connected&&!busy&&!!state, m=state?.migrations.find(x=>x.status==='PREPARED');
  for(const b of document.querySelectorAll('button'))b.disabled=!ready;
  for(const id of [...editFields,'old-value'])$(id).disabled=!ready;
  $('lab').disabled=!connected||busy;$('refresh').disabled=!connected||busy;
  $('prepare').disabled=!ready||state.revision!==0||!!m;$('migrate').disabled=!ready||!m||!state.prepared_snapshot||state.prepared_snapshot.id!==m.id||state.prepared_snapshot.source_hash!==m.source_hash||state.legacy_hash!==m.source_hash;$('abort').disabled=!ready||!m;
  $('save-draft').disabled=!ready||!state.revision;$('review-base').disabled=!ready||!state.revision;
  $('backup').disabled=!ready||!state.revision;$('rollback').disabled=!ready||!preview||preview.lab!==lab||preview.head!==state.head_hash||preview.revision>=state.revision;
  for(const b of document.querySelectorAll('[data-disabled="true"]'))b.disabled=true;
  if(pendingRequest){for(const b of document.querySelectorAll('button'))b.disabled=true;for(const id of [...editFields,'old-value'])$(id).disabled=true;$('lab').disabled=true;$('refresh').disabled=busy;}
  $('retry-pending').disabled=busy||!pendingRequest;
  $('request-state').textContent=pendingRequest?`Uncertain ${pendingRequest.action} request ${pendingRequest.p.request_id}. Retry only this exact request or refresh to inspect saved state. Keep this page open.`:'';
}
function resetBase(){base=state?.revision?{revision:state.revision,head_hash:state.head_hash}:null;updateBase()}
function updateBase(){$('base').textContent=base?`Draft base: revision ${base.revision} (${base.head_hash.slice(0,12)}…)${state&&base.head_hash!==state.head_hash?' — newer head detected; save preserves the old base. Review before rebasing.':''}`:'Migrate first.'}
function render(){
  $('revision').textContent=state.revision||'Not migrated';$('pending').textContent=state.drafts.filter(x=>x.committed_rev===null).length;$('legacy').textContent=state.legacy_readable?'Readable':'Unavailable';
  $('snapshot').textContent=fmt(state.payload);$('old-snapshot').textContent=fmt(state.legacy_fixture);
  const m=state.migrations.find(x=>x.status==='PREPARED'),prepared=state.prepared_snapshot;const exact=m&&prepared&&prepared.id===m.id&&prepared.source_hash===m.source_hash;$('migration').textContent=exact?fmt({prepared_snapshot:prepared,legacy_matches_prepared:state.legacy_hash===prepared.source_hash}):m?'Prepared snapshot unavailable; refresh before approval.':'No prepared migration.';
  if(!dirty)resetBase();else updateBase();
  cards($('drafts'),state.drafts,(box,d)=>{const stale=d.base_hash!==state.head_hash;box.append(make('strong',d.committed_rev!==null?`Committed in revision ${d.committed_rev}`:stale?'Pending · stale base':'Pending · current base'),make('small',d.id),make('pre',fmt(JSON.parse(d.operation))));const details=make('details');details.append(make('summary','Review exact draft target'),make('pre',fmt(JSON.parse(d.target))));box.append(details);if(d.committed_rev===null){const row=make('div',undefined,'row');row.append(actionButton('Commit reviewed draft',async()=>{if(!confirm(`Commit this exact synthetic draft?\nBase revision ${d.base_rev}\nTarget ${d.target_hash}\n${fmt(JSON.parse(d.operation))}`))return;await call('commit',{id:d.id,target_hash:d.target_hash,confirm:'COMMIT SYNTHETIC DRAFT'});await refresh('Draft committed.')}));row.append(actionButton('Review and rebase',async()=>{if(!confirm(`Create a NEW draft from revision ${state.revision}? Original retained.\n${fmt(JSON.parse(d.operation))}`))return;await submitReviewed('rebase',{id:d.id,head_hash:state.head_hash,confirm:'REVIEW AND REBASE SYNTHETIC DRAFT'},()=>refresh('Rebased draft saved separately; review it before committing.'));},true));box.append(row)}},'No durable drafts.');
  cards($('history'),state.history.slice().reverse(),(box,h)=>{box.append(make('strong',`Revision ${h.rev} · ${h.action}`),make('small',h.payload_hash));const b=actionButton('Preview revision',async()=>{const out=await call('preview',{revision:h.rev});preview={...out,lab,head:state.head_hash};$('preview').textContent=fmt(out);say('Historical payload previewed.');},true);box.append(b)},'No committed revisions.');
  cards($('backups'),state.backups,(box,b)=>{box.append(make('strong',`Recovery copy · revision ${b.revision}`),make('small',`${b.old_status} · ${b.sha256}`),actionButton('Recover into new lab',async()=>{if(!confirm('Recover this copy into a new synthetic lab? The original lab and its drafts are retained.'))return;if(dirty&&!confirm('Unsaved editor input is not yet durable. Switch labs anyway? Input will remain visible but cannot be saved until you review the new base.'))return;const r=await call('recover',{backup:b.id,confirm:'RECOVER TO NEW SYNTHETIC LAB'});await loadLabs(r.lab);await refresh('Recovered into a separate lab. Original remains available.');}));},'No recovery copies.');
  controls();
}
async function loadLabs(wanted){const list=await post('labs');$('lab').replaceChildren();for(const x of list){const o=make('option',`${x.id.slice(0,10)} · revision ${x.revision}`);o.value=x.id;$('lab').append(o)};lab=wanted&&list.some(x=>x.id===wanted)?wanted:list[0]?.id;state=null;$('lab').value=lab;preview=null;if(dirty){base=null;updateBase()}else base=null}
async function refresh(msg='State refreshed.'){state=await call('status');if(preview&&preview.head!==state.head_hash){preview=null;$('preview').textContent='Head changed; preview again before rollback.'}render();say(msg)}
async function run(fn){if(busy||!connected)return;busy=true;controls();try{await fn()}catch(e){say(`${e.message} — no automatic retry. Refresh saved state and review.`,true)}finally{busy=false;controls()}}
function wire(id,fn){$(id).addEventListener('click',()=>run(fn))}
for(const k of editFields)$(k).addEventListener('input',()=>{if(!dirty)resetBase();dirty=true;updateBase()});
$('lab').addEventListener('change',()=>{const target=$('lab').value;if(dirty&&!confirm('Switch lab while the editor has unsaved input? Input will be preserved but needs explicit base review.')){$('lab').value=lab;return}run(async()=>{lab=target;state=null;base=null;preview=null;$('preview').textContent='Choose a historical revision to preview.';await refresh()})});
wire('refresh',()=>refresh());wire('retry-pending',()=>retryReviewed());wire('prepare',async()=>{await call('prepare');await refresh('Prepared exact synthetic source digest. Review before approval.')});
wire('migrate',async()=>{const m=state.migrations.find(x=>x.status==='PREPARED');if(!m||state.prepared_snapshot?.id!==m.id||state.prepared_snapshot.source_hash!==m.source_hash||state.legacy_hash!==m.source_hash)throw Error('Prepared snapshot unavailable or changed; refresh and review');if(!confirm(`Approve exact prepared synthetic snapshot?\n${m.source_hash}\n${fmt(state.prepared_snapshot.payload)}`))return;await call('migrate',{id:m.id,source_hash:m.source_hash,confirm:'MIGRATE SYNTHETIC ONLY'});await refresh('Synthetic migration committed.')});
wire('abort',async()=>{const m=state.migrations.find(x=>x.status==='PREPARED');if(!m||!confirm('Abort the prepared migration? The old observation is retained.'))return;await call('abort',{id:m.id});await refresh('Migration aborted.')});
wire('review-base',()=>{if(confirm(`Review current revision ${state.revision} and explicitly set it as this editor’s base?`))resetBase()});
wire('save-draft',async()=>{if(!base)throw Error('Review the current lab revision before saving');const operation={kind:$('kind').value,key:$('key').value,value:$('value').value};if(!/^synthetic-[A-Za-z0-9_-]{1,60}$/.test(operation.value))throw Error('Synthetic value required');await submitReviewed('draft',{...base,operation},async r=>{dirty=false;$('value').value='';await refresh('Durable draft saved: '+r.id+'. Review saved status before committing.')})});
wire('rollback',async()=>{if(!preview||preview.head!==state.head_hash)throw Error('Preview is stale');if(!confirm(`Append rollback to revision ${preview.revision}? All history and drafts retained.\n${preview.payload_hash}`))return;await submitReviewed('rollback',{revision:preview.revision,head_hash:preview.head,target_hash:preview.payload_hash,confirm:'ROLLBACK SYNTHETIC ONLY'},async()=>{preview=null;$('preview').textContent='Rollback appended.';await refresh('Rollback appended as new revision.')})});
wire('backup',async()=>{if(!confirm('Create a private local synthetic recovery copy?'))return;const r=await call('backup',{confirm:'CREATE SYNTHETIC RECOVERY COPY'});await refresh(`Recovery copy created: ${r.backup}`)});
wire('old-write',async()=>{if(!confirm('Simulate a write to the generated legacy fixture only?'))return;await call('legacy-edit',{operation:{kind:'note',key:'fixture',value:$('old-value').value},confirm:'SIMULATE LEGACY WRITE'});await refresh('Legacy fixture changed independently of authority.')});
wire('observe',async()=>{const r=await call('observe');$('observation').textContent=fmt(r);await refresh(r.drift?'Legacy divergence observed; no automatic merge.':'No divergence at observation time.')});
window.addEventListener('beforeunload',e=>{if(dirty||pendingRequest){e.preventDefault();e.returnValue=''}});
(async()=>{controls();if(!/^[a-f0-9]{64}$/.test(token)){say('Open the private launch URL printed by the local server. No session token found.',true);return}try{await loadLabs();connected=true;await refresh('Connected to synthetic lab.')}catch(e){say(e.message,true)}finally{controls()}})();
