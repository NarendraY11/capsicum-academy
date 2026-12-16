/* Hosted smoke: exact dedicated project only. Public checks need no credentials.
 * Optional admin test creates and deletes ONLY its own generated test accounts.
 * Never print keys, passwords, JWTs, user IDs or upstream response bodies.
 */
'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const URL0='https://ybvahrmdkyhofytiwtvn.supabase.co';
const config=fs.readFileSync(path.join(__dirname,'../cloud/config530.js'),'utf8');
const key=config.match(/publishableKey:"(sb_publishable_[A-Za-z0-9_-]+)"/)?.[1];assert.ok(key,'Dedicated publishable key missing');
async function req(p,{method='GET',body,token,apiKey=key}={}){
 const res=await fetch(URL0+p,{method,headers:{apikey:apiKey,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),Prefer:'return=representation'},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
 return {status:res.status,ok:res.ok,data:await res.json().catch(()=>null)};
}
const check=(name,v)=>{if(!v)throw Error(name);console.log('PASS '+name)};
const head='/rest/v1/cap_public_head';
const payload=label=>({format:'capsicum-backup-v5',legacyState:{done:{},answers:{},notes:{synthetic:label},checks:{},start:'',log:[]},structuredRecords:{version:1,records:[]}});
async function publicSmoke(){
 const s=await req('/auth/v1/settings');
 check('actual hosted Auth settings endpoint responds',s.ok&&s.data&&typeof s.data==='object');
 console.log(JSON.stringify({hostedProviderFlags:{email:s.data.external?.email===true,google:s.data.external?.google===true,disableSignup:s.data.disable_signup===true}}));
 const anon=await req(head+'?select=revision&limit=0');
 check('actual hosted REST denies anonymous access',[401,403].includes(anon.status));
 const deletion=await req('/rest/v1/cap_public_deletion_requests?select=requested_at&limit=0');
 check('actual hosted REST denies anonymous deletion-request access',[401,403].includes(deletion.status));
 const bad=await req('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:'synthetic-invalid-token-not-a-session'}});
 check('actual hosted Auth refuses invalid refresh token',[400,401,403].includes(bad.status));
}
async function privateTest(admin){
 // Run only in a trusted private environment with a dedicated project admin key.
 // No service key is placed in a public workflow, artifact or browser.
 assert.ok(/^sb_secret_[A-Za-z0-9_-]+$/.test(admin)||/^eyJ[A-Za-z0-9_.-]+$/.test(admin),'Expected dedicated project admin key');
 const created=[];const adminArgs={apiKey:admin,...(admin.startsWith('eyJ')?{token:admin}:{})};
 try{
  for(const tag of ['a','b']){
   const email='cap-launch-test-'+tag+'-'+crypto.randomUUID()+'@example.invalid',password=crypto.randomBytes(32).toString('base64url')+'aA1!';
   const u=await req('/auth/v1/admin/users',{...adminArgs,method:'POST',body:{email,password,email_confirm:true}});
   check('admin creates fresh isolated fixture '+tag,u.ok&&u.data?.email===email&&typeof u.data.id==='string');
   created.push({id:u.data.id,email,password});
  }
  for(const x of created){
   const l=await req('/auth/v1/token?grant_type=password',{method:'POST',body:{email:x.email,password:x.password}});
   check('actual hosted password login and identity',l.ok&&l.data?.user?.id===x.id&&!!l.data.access_token&&!!l.data.refresh_token);
   x.token=l.data.access_token;x.refresh=l.data.refresh_token;
   const h=await req(head+'?select=revision',{token:x.token});
   check('fresh account has no legacy/public head',h.ok&&Array.isArray(h.data)&&h.data.length===0);
  }
  const [a,b]=created;
  for(const x of created){
   x.request=crypto.randomUUID();const p=payload(x===a?'A':'B');
   const w=await req(head,{method:'POST',token:x.token,body:{user_id:x.id,revision:1,request_id:x.request,payload:p}});
   check('hosted authenticated insert',w.ok&&w.data?.[0]?.user_id===x.id&&w.data[0].request_id===x.request);
  }
  const cross=await req(head+'?user_id=eq.'+b.id,{token:a.token});
  check('hosted cross-account read isolated',cross.ok&&cross.data?.length===0);
  const crossWrite=await req(head+'?user_id=eq.'+b.id+'&revision=eq.1',{method:'PATCH',token:a.token,body:{revision:2,request_id:crypto.randomUUID(),payload:payload('FOREIGN')}});
  check('hosted cross-account write denied or affects zero rows',!crossWrite.ok||crossWrite.data?.length===0);
  const q={revision:2,request_id:crypto.randomUUID(),payload:payload('A updated')};
  const patch=head+'?user_id=eq.'+a.id+'&revision=eq.1';
  const w=await req(patch,{method:'PATCH',token:a.token,body:q});
  check('hosted compare-and-swap commits',w.ok&&w.data?.[0]?.revision===2&&w.data[0].request_id===q.request_id);
  const stale=await req(patch,{method:'PATCH',token:a.token,body:{...q,request_id:crypto.randomUUID()}});
  check('hosted stale update affects zero rows',stale.ok&&stale.data?.length===0);
  const read=await req(head,{token:a.token});
  check('hosted authoritative readback matches commit',read.ok&&read.data?.length===1&&read.data[0].request_id===q.request_id&&read.data[0].payload.legacyState.notes.synthetic==='A updated');
  const renewal=await req('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:a.refresh}});
  check('hosted refresh returns same authenticated account',renewal.ok&&renewal.data?.user?.id===a.id&&!!renewal.data.access_token);
  a.token=renewal.data.access_token;
  for(const x of created){const l=await req('/auth/v1/logout?scope=local',{method:'POST',token:x.token,body:{}});check('hosted logout acknowledged',l.ok)}
 }finally{
  let cleanup=true;
  for(const x of created){try{const r=await req('/auth/v1/admin/users/'+x.id,{...adminArgs,method:'DELETE'});if(!r.ok)cleanup=false}catch{cleanup=false}}
  if(!cleanup)throw Error('Synthetic account cleanup not confirmed; check project before release');
  if(created.length)console.log('PASS synthetic account cleanup acknowledged');
 }
}
(async()=>{await publicSmoke();if(process.env.CAP_HOSTED_TEST_ADMIN_KEY){await privateTest(process.env.CAP_HOSTED_TEST_ADMIN_KEY)}else console.log('HOLD authenticated hosted fixture test: trusted admin credential not available; no users or records created');})().catch(e=>{console.error(String(e.message||'Hosted acceptance failed'));process.exit(1)});
