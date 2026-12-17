/* Online-only public launch adapter. No offline record store, worker, or legacy import. */
(function(){
'use strict';
const cfg=window.CAP_PUBLIC_CONFIG, baseState=JSON.parse(JSON.stringify(base));
if(!cfg||cfg.url!=='https://ybvahrmdkyhofytiwtvn.supabase.co')throw Error('Dedicated project required');
let account=null,current=null,pending=null,busy=false,review=false,dirty=false,notice,box,fields,accountIcon,initializing=true,launchUnavailable=false;
const clone=x=>JSON.parse(JSON.stringify(x)),stable=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const fresh=()=>({format:'capsicum-backup-v5',legacyState:clone(baseState),structuredRecords:{version:1,records:[]}});
const bytes=x=>new TextEncoder().encode(JSON.stringify(x)).length;
function say(s){if(s==='Public launch disabled'){launchUnavailable=true;s='Account access is not activated yet. The learning library is available.';}if(box){const info=box.querySelector('#uxc1GuestInfo');if(info)info.hidden=!launchUnavailable||!!account;}if(notice)notice.textContent=s;const el=document.getElementById('saveStatus');if(el){el.textContent=account?(dirty||pending||review?'Not saved':s.startsWith('Saved online')?'Saved online':'Online account'):(dirty?'Guest · unsaved':'Guest access');el.title=s}}
function setSession(j,expected){if(!j||typeof j.user?.id!=='string'||!/^[0-9a-f-]{36}$/i.test(j.user.id)||typeof j.access_token!=='string'||!Number.isFinite(j.expires_in)||j.expires_in<=30||j.user.is_anonymous!==false)throw Error('Invalid session');if(expected&&j.user.id!==expected){clear();throw Error('Account changed in another tab; sign in again')}account={id:j.user.id,token:j.access_token,expires:Date.now()+j.expires_in*1000}}
function clear(){account=null;current=null;pending=null;review=false;dirty=false;state=clone(baseState);legacyUnsaved=false;go('home');paint()}
async function auth(action,args={}){const r=await fetch('/api/public-account',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...args}),credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(15000)});if(r.status===204)return {};const j=await r.json();if(!r.ok){const e=Error(j.error||'Account service unavailable');e.status=r.status;throw e}return j}
async function token(){if(!account)throw Error('Sign in to save');if(account.expires-Date.now()<60000){const id=account.id;try{setSession(await auth('refresh'),id)}catch(e){if(e.status===401)clear();throw e}}return account.token}
async function data(method='GET',body=null,baseRevision=null){
 if(!navigator.onLine)throw Error('No internet connection');
 const id=account?.id,t=await token();if(account?.id!==id)throw Error('Account changed');
 const url=new URL(cfg.url+'/rest/v1/cap_public_head');url.searchParams.set('select','user_id,revision,request_id,payload');if(method!=='POST')url.searchParams.set('user_id','eq.'+id);if(baseRevision!==null)url.searchParams.set('revision','eq.'+baseRevision);
 const r=await fetch(url,{method,headers:{apikey:cfg.key,Authorization:'Bearer '+t,'Content-Type':'application/json',Prefer:'return=representation'},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(20000)});
 if(r.status===401){account.expires=0;throw Error('Session expired; retry after refresh')}
 if(r.status===409)return {conflict:true};
 if(!r.ok)throw Error('Online storage request rejected ('+r.status+')');
 const rows=await r.json();if(!Array.isArray(rows)||rows.length>1)throw Error('Unexpected response');
 if(!rows.length)return {row:null};
 const row=rows[0];if(row.user_id!==id||!Number.isSafeInteger(row.revision)||row.revision<1||typeof row.request_id!=='string')throw Error('Unexpected record identity');
 CAP5_VALIDATE_BACKUP(row.payload);return {row};
}
async function deletionRequest(create=false){
 if(!navigator.onLine)throw Error('Connect to check or submit a deletion request');
 if(!account)throw Error('Sign in first');
 const id=account.id,t=await token();if(account?.id!==id)throw Error('Account changed');
 const url=new URL(cfg.url+'/rest/v1/cap_public_deletion_requests');
 url.searchParams.set('select','user_id,requested_at');
 if(!create)url.searchParams.set('user_id','eq.'+id);
 const r=await fetch(url,{method:create?'POST':'GET',headers:{apikey:cfg.key,Authorization:'Bearer '+t,'Content-Type':'application/json',Prefer:'return=representation'},...(create?{body:JSON.stringify({user_id:id})}:{}),cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(15000)});
 if(create&&r.status===409)return deletionRequest(false);
 if(!r.ok)throw Error('Deletion request not confirmed; retry or check status');
 const rows=await r.json();if(!Array.isArray(rows)||rows.length>1||rows.some(x=>x.user_id!==id||!Number.isFinite(Date.parse(x.requested_at))))throw Error('Unexpected deletion request response');
 return rows[0]||null;
}
async function showDeletion(create=false){
 const existing=await deletionRequest(false);
 if(existing){say('Account deletion requested · '+new Date(existing.requested_at).toLocaleString()+'. Pending administrator review; account not deleted.');return true}
 if(!create){say('No account deletion request on record.');return true}
 if(!confirm('Request deletion of your account and its saved online data? Export your records first. This submits a request for administrator review; it does not delete the account immediately.'))return false;
 await deletionRequest(true);const verified=await deletionRequest(false);
 if(!verified)throw Error('Request not confirmed. Check status or retry.');
 say('Account deletion requested · pending administrator review; account not deleted.');return true
}
async function readHead(){const {row}=await data();return row||{user_id:account.id,revision:0,request_id:null,payload:fresh()}}
function adopt(h){current=h;state=clone(h.payload.legacyState);dirty=false;legacyUnsaved=false;review=false;go('home')}
function payload(rows=current.payload.structuredRecords.records){const p={format:'capsicum-backup-v5',legacyState:clone(state),structuredRecords:{version:1,records:clone(rows)}};CAP5_VALIDATE_BACKUP(p);if(bytes(p)>900000)throw Error('Record exceeds 900 KB; export a private copy');return p}
function paint(){if(!box)return;fields.hidden=!!account||launchUnavailable;const continueGuest=box.querySelector('#uxc1ContinueGuest');if(continueGuest)continueGuest.hidden=!launchUnavailable||!!account;for(const b of box.querySelectorAll('[data-account]'))b.hidden=!account;for(const b of box.querySelectorAll('button'))b.disabled=busy||initializing;for(const input of fields.querySelectorAll('input'))input.disabled=busy||initializing||(!account&&launchUnavailable);for(const b of fields.querySelectorAll('button'))b.disabled=busy||initializing||(!account&&launchUnavailable);accountIcon.disabled=busy||initializing;accountIcon.dataset.signedIn=String(!!account);accountIcon.setAttribute('aria-label',account?'Account settings':launchUnavailable?'Account access information':'Sign in or sign up');accountIcon.title=account?'Account settings':launchUnavailable?'Account access information':'Sign in or sign up'}
async function exclusive(fn){if(busy||initializing)return false;busy=true;paint();const sh=document.querySelector('.shell');if(sh)sh.inert=true;try{return await fn()}catch(e){say(e.message||'Request failed');return false}finally{busy=false;if(sh)sh.inert=false;paint()}}
async function retry(){
 if(!pending||!account)return false;const q=pending;if(q.user_id!==account.id)throw Error('Pending request belongs to another account');
 try{
  let head=await readHead();
  if(head.request_id!==q.request_id){
   if(head.revision!==q.base){review=true;say('Another device saved a newer revision. Export your draft or reload the online record.');return false}
   const body={revision:q.base+1,request_id:q.request_id,payload:q.payload};
   const result=q.base===0?await data('POST',{...body,user_id:q.user_id}):await data('PATCH',body,q.base);
   head=await readHead();
   if(result.conflict&&head.request_id!==q.request_id){review=true;say('Save conflict. Reload or export your draft.');return false}
  }
  if(head.request_id!==q.request_id||head.revision!==q.base+1||stable(head.payload)!==stable(q.payload)){review=true;say('Commit not confirmed. Keep this tab open and review.');return false}
  current=head;pending=null;review=false;
  if(stable(state)!==stable(q.payload.legacyState)){dirty=true;review=true;say('Save confirmed, but the current form changed. Reload or export before continuing.');return false}
  dirty=false;legacyUnsaved=false;say('Saved online · revision '+head.revision);return true;
 }catch(e){say('Online save not confirmed. Keep this tab open and retry. '+e.message);return false}
}
async function saveInside(p){if(!account||!current){say('Sign in before saving.');return false}if(pending||review){say('Resolve the previous save before editing further.');return false}dirty=true;pending={user_id:account.id,base:current.revision,request_id:crypto.randomUUID(),payload:clone(p)};say('Saving online…');return retry()}
async function save(){return exclusive(()=>{if(!account||!current){say('Sign in before saving.');return false}return saveInside(payload())})}
async function structured(type,arg){if(type==='getAll')return clone(current?.payload.structuredRecords.records||[]);const ok=await exclusive(async()=>{if(!current)throw Error('Sign in to edit records');const rows=clone(current.payload.structuredRecords.records),i=rows.findIndex(r=>r.id===(type==='delete'?arg:arg?.id));if(type==='delete'){if(i<0||rows.some(r=>r.zone===arg||r.batch===arg||r.detail?.invoiceId===arg))throw Error('Record unavailable or has dependents');rows.splice(i,1)}else if(['add','put'].includes(type)){if(type==='add'&&i>=0)throw Error('Duplicate record');if(i<0)rows.push(clone(arg));else rows[i]=clone(arg)}else throw Error('Unsupported operation');return saveInside(payload(rows))});if(ok!==true)throw Error('Online record not saved');return arg}
function stage(){dirty=true;legacyUnsaved=true;say(account?'Unsaved changes — press Save changes online.':'Sign in to save changes.')}
const adapter={get ready(){return !initializing&&!!account&&!!current},save,stage,structured,rows:()=>clone(current?.payload.structuredRecords.records||[]),snapshot:()=>clone(current?.payload||fresh())};
Object.defineProperty(window,'CAP_SYNTH_STORAGE',{value:Object.freeze(adapter),writable:false,configurable:false});
function button(parent,label,fn,signed=false){const b=document.createElement('button');b.type='button';b.textContent=label;if(signed)b.dataset.account='1';b.onclick=()=>void exclusive(fn);parent.append(b);return b}
function input(parent,label,type,autocomplete){const l=document.createElement('label');l.textContent=label;const i=document.createElement('input');i.type=type;i.autocomplete=autocomplete;i.required=true;l.append(i);parent.append(l);return i}
async function signed(j){setSession(j);try{adopt(await readHead());say('Signed in · online storage ready.')}catch(e){clear();throw e}}
async function signout(){if((dirty||pending||review)&&!confirm('Discard unsaved changes in this tab? Export first if needed.'))return false;try{await auth('logout',{access_token:account?.token})}catch(e){say('Sign-out not confirmed. Reconnect and retry. '+e.message);return false}clear();say('Signed out.')}
async function start(){
 await window.CAP521_READY;
 box=document.createElement('dialog');box.id='academyAccountDialog';box.setAttribute('aria-labelledby','academyAccountTitle');
 const style=document.createElement('style');style.textContent='@media(max-width:600px){.side .brand .cap550-tools{flex-wrap:nowrap!important;gap:0!important}.side .brand .cap550-tools button{width:44px!important;min-width:44px!important;height:44px!important;min-height:44px!important;padding:7px!important}.side .brand>div:nth-child(2){min-width:0;overflow-wrap:anywhere}.side .brand{gap:4px!important}}@media(max-width:380px){.side .brand{flex-wrap:wrap!important}.side .brand .cap550-tools{flex:1 0 100%;justify-content:flex-end!important}}.top #saveStatus{white-space:nowrap!important;overflow-wrap:normal;max-width:none!important;font-size:.7rem!important;line-height:1.4!important}#academyAccountButton{display:inline-grid;place-items:center;width:44px;height:44px;padding:0;flex:0 0 44px;border-radius:50%;border:1px solid var(--line,#dce5dc);background:var(--surface,#fff);color:var(--text,#17352c)}#academyAccountButton[data-signed-in="true"]{color:var(--accent,#216348);border-color:var(--accent,#216348)}#academyAccountDialog{width:min(420px,calc(100% - 24px));max-height:85dvh;overflow:auto;border:1px solid var(--line,#dce5dc);border-radius:18px;background:var(--surface,#fff);color:var(--text,#17352c);padding:20px;margin:auto;box-shadow:0 20px 70px #0003}#academyAccountDialog::backdrop{background:#0006}#academyAccountDialog .account-head{display:flex;align-items:center;justify-content:space-between;gap:8px}#academyAccountDialog .account-head h2{font-size:20px;margin:0}#academyAccountDialog .account-close{padding:7px 12px;background:transparent;color:inherit;border:1px solid var(--line,#dce5dc)}#academyAccountDialog label{display:block;margin:12px 0}#academyAccountDialog input{display:block;width:100%;padding:10px;margin-top:4px;border:1px solid var(--line,#dce5dc);border-radius:9px;color:inherit;background:var(--bg,#f4f6f1)}#academyAccountDialog button:not(.account-close){display:block;width:100%;margin:7px 0;min-height:44px}#academyAccountDialog .account-close{min-height:44px;min-width:44px}#academyAccountDialog input{min-height:44px}#academyAccountDialog a{display:block;margin:12px 0}#academyAccountDialog [hidden]{display:none!important}#academyAccountDialog #onlineStatus{font-size:13px;margin:12px 0;overflow-wrap:anywhere}#academyAccountDialog{--account-action:#176343;--account-on-action:#fff;--account-link:#176343}html[data-cap518-theme=dark] #academyAccountDialog{--account-action:#a8dfa8;--account-on-action:#17352c;--account-link:#a8dfa8}#academyAccountDialog button:not(.account-close){background:var(--account-action);color:var(--account-on-action);border:1px solid transparent}#academyAccountDialog a{color:var(--account-link);text-decoration:underline}#academyAccountDialog :focus-visible{outline:3px solid var(--account-link);outline-offset:3px}';document.head.append(style);
 accountIcon=document.createElement('button');accountIcon.id='academyAccountButton';accountIcon.type='button';accountIcon.disabled=true;accountIcon.setAttribute('aria-haspopup','dialog');accountIcon.setAttribute('aria-controls',box.id);accountIcon.setAttribute('aria-expanded','false');accountIcon.innerHTML='<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="3.5"/><path d="M4.5 20v-1.5a7.5 7.5 0 0 1 15 0V20"/></svg>';
 accountIcon.onclick=()=>{if(!box.open&&!busy&&!initializing){box.showModal();accountIcon.setAttribute('aria-expanded','true')}};
 const toolbar=document.querySelector('.cap550-tools');if(!toolbar)throw Error('Account header unavailable');toolbar.insertBefore(accountIcon,toolbar.lastElementChild);
 const head=document.createElement('div');head.className='account-head';const title=document.createElement('h2');title.id='academyAccountTitle';title.textContent='Your account';head.append(title);
 const close=document.createElement('button');close.type='button';close.className='account-close';close.setAttribute('aria-label','Close account');close.textContent='×';close.onclick=()=>dismissAccount();head.append(close);box.append(head);
 function restoreAccountFocus(){accountIcon.setAttribute('aria-expanded','false');if(!accountIcon.disabled)accountIcon.focus({preventScroll:true})}
 function dismissAccount(){if(busy||initializing)return;box.close();restoreAccountFocus()}
 box.addEventListener('cancel',e=>{e.preventDefault();dismissAccount()});box.addEventListener('close',()=>{if(!box.open)restoreAccountFocus()});
 notice=document.createElement('p');notice.id='onlineStatus';notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');notice.setAttribute('aria-atomic','true');box.append(notice);const guestInfo=document.createElement('p');guestInfo.id='uxc1GuestInfo';guestInfo.hidden=true;guestInfo.textContent='You can continue learning as a guest. Registration, login and online saving are unavailable until account access is activated. Reload the page to check again. / अतिथि के रूप में अध्ययन जारी रखें। खाता सक्रिय होने तक पंजीकरण, लॉगिन और ऑनलाइन सहेजना उपलब्ध नहीं है।';box.append(guestInfo);const continueGuest=button(box,'Continue learning / अध्ययन जारी रखें',()=>{});continueGuest.id='uxc1ContinueGuest';continueGuest.hidden=true;continueGuest.onclick=()=>dismissAccount();fields=document.createElement('form');box.append(fields);
 const email=input(fields,'Email','email','email'),password=input(fields,'Password','password','current-password');email.maxLength=254;email.inputMode='email';email.autocapitalize='none';email.spellcheck=false;password.maxLength=1024;
 const hint=document.createElement('p');hint.className='muted';hint.id='accountPasswordHint';password.setAttribute('aria-describedby',hint.id);hint.textContent='New here? Create an account with at least 12 password characters, then confirm your email.';fields.append(hint);
 const url=new URL(location.href),code=url.searchParams.get('code'),recovery=url.searchParams.get('recovery')==='1',oauth=url.searchParams.get('oauth')==='google';
 const login=async()=>{const p=password.value;password.value='';await signed(await auth('login',{email:email.value.trim(),password:p}))};
 const signIn=button(fields,'Sign in',login);signIn.type='submit';signIn.onclick=null;
 const create=button(fields,'Create account',async()=>{if(!email.reportValidity())return;if(password.value.length<12){say('Choose a password with at least 12 characters.');return}const p=password.value;password.value='';await auth('signup',{email:email.value.trim(),password:p});say('Check your email to confirm your registration.')});
 const forgot=button(fields,'Forgot password',async()=>{if(!email.reportValidity())return;await auth('recovery',{email:email.value.trim()});say('If the account exists, check your email for recovery. Open the link in this browser.')});
 let resetMode=!!(code&&recovery);
 const reset=async()=>{if(password.value.length<12){say('Choose a new password with at least 12 characters.');return}const p=password.value;password.value='';await auth('reset',{code,password:p});url.searchParams.delete('code');url.searchParams.delete('recovery');history.replaceState(null,'',url);resetMode=false;showMode();say('Password updated. Sign in.')};
 const resetButton=button(fields,'Set new password',reset);resetButton.type='submit';resetButton.onclick=null;
 function showMode(){email.parentElement.hidden=resetMode;email.required=!resetMode;password.autocomplete=resetMode?'new-password':'current-password';password.parentElement.firstChild.nodeValue=resetMode?'New password':'Password';title.textContent=resetMode?'Reset your password':'Your account';hint.textContent=resetMode?'Choose at least 12 characters. Use the same browser where you requested recovery.':'New here? Create an account with at least 12 password characters, then confirm your email in this browser. You can browse lessons without an account.';signIn.hidden=create.hidden=forgot.hidden=resetMode;resetButton.hidden=!resetMode}
 fields.addEventListener('submit',e=>{e.preventDefault();if(!busy&&!initializing&&!launchUnavailable)void exclusive(resetMode?reset:login)});
 showMode();
 button(box,'Save changes online',()=>saveInside(payload()),true);
 button(box,'Retry unconfirmed save',retry,true);
 button(box,'Reload online record',async()=>{if((dirty||pending||review)&&!confirm('Discard local unsaved changes?'))return false;const h=await readHead();pending=null;adopt(h);say('Online record loaded.')},true);
 button(box,'Export saved records',async()=>{const h=await readHead();download('capsicum-online-backup.json',JSON.stringify(h.payload,null,2),'application/json');say('Online backup export requested.')},true);
 button(box,'Export private draft',()=>{download('capsicum-private-draft.json',JSON.stringify({format:'capsicum-online-draft',restorable:false,document:pending?.payload||payload()},null,2),'application/json');say('Private draft export requested; not an online commit.')},true);
 button(box,'Request account deletion',()=>showDeletion(true),true);
 button(box,'Check deletion request status',()=>showDeletion(false),true);
 const privacy=document.createElement('a');privacy.href='./online/privacy.html';privacy.textContent='Privacy and account data';privacy.target='_blank';privacy.rel='noopener noreferrer';box.append(privacy);
 button(box,'Sign out',signout,true);
 document.body.append(box);window.CAP5_ROWS=async()=>adapter.rows();window.CAP5_ADD_ROW=async r=>structured('add',r);window.CAP5_SNAPSHOT=async()=>adapter.snapshot();
 window.cap5Export=async()=>exclusive(async()=>{if(!account)throw Error('Sign in first');const h=await readHead();download('capsicum-online-backup.json',JSON.stringify(h.payload,null,2),'application/json');say('Online backup export requested.')});
 window.addEventListener('offline',()=>{if(account)say('No internet connection. Changes are not saved online. Keep this tab open.')});
 window.addEventListener('beforeunload',e=>{if(dirty||pending||busy||legacyUnsaved){e.preventDefault();e.returnValue=''}});
 legacyUnsaved=false;say('Browse learning content or sign in to save.');window.CAP_PUBLIC_UI_READY?.();
 try{if(oauth){say('Google sign-in is not available. Please use email and password.')}else if(code&&!recovery){await signed(await auth('confirm',{code}));url.searchParams.delete('code');history.replaceState(null,'',url)}else if(!recovery){await signed(await auth('refresh'))}else if(!code){say('Recovery link is incomplete. Enter your email and request a new password reset.')}else{say('Choose a new password to recover your account.')}}catch(e){say(e.status===401?'Browse learning content or sign in to save.':e.message)}
 finally{initializing=false;paint();if(code||oauth){box.showModal();accountIcon.setAttribute('aria-expanded','true');if(resetMode)password.focus()}}
}
start().catch(e=>{initializing=false;window.CAP_PUBLIC_UI_FAILED?.();if(box&&accountIcon){clear();say('Online initialization failed: '+e.message)}});
})();
