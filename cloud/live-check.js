const origin="https://ybvahrmdkyhofytiwtvn.supabase.co";
let env;const report=document.getElementById("result");const show=s=>{report.textContent+=s+"\n"};
const cfg={enabled:true,url:origin,publishableKey:"sb_publishable_EEKItiqYhZx4XuH1SG1Z3w_Rcc4HDf6"};
let users;
function check(condition,message){if(!condition)throw Error(message);show("PASS: "+message.replace(/ failed$| allowed$| accepted$| mismatch$| altered$/," check"))}
function fixture(label){return {format:"capsicum-backup-v5",legacyState:{start:"2026-12-09",done:{},answers:{},notes:{fixture:label},checks:{},log:[]},structuredRecords:{version:1,records:[]}}}
async function main(){
 if(!document.getElementById("consent").checked)throw Error("Confirm disposable accounts first.");
 check(/^sb_publishable_[A-Za-z0-9_-]{15,}$/.test(cfg.publishableKey||""),"Dedicated publishable key required.");
 check(users.every(([,e,p])=>/^cap530-test-[a-z0-9._+-]+@[^@]+$/i.test(e||"")&&typeof p==="string"&&p.length>=12),"Use fresh confirmed cap530-test-* accounts and strong passwords.");
 check(users[0][1].toLowerCase()!==users[1][1].toLowerCase(),"Two distinct accounts required.");
 const m=window.CAP530;
 function device(){let token;return {get token(){return token},client:m.createClient(cfg,async(url,opt)=>{check(url.startsWith(origin+"/"),"Unexpected origin");if(opt.headers.Authorization)token=opt.headers.Authorization.slice(7);return fetch(url,opt)})}}
 const a=device(),b=device(),a2=device();
 async function raw(path,{token,method="GET",payload}={}){const res=await fetch(origin+path,{method,headers:{apikey:cfg.publishableKey,"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{}),Prefer:"return=representation"},...(payload===undefined?{}:{body:JSON.stringify(payload)}),redirect:"error",cache:"no-store",signal:AbortSignal.timeout(15000)});return {status:res.status,ok:res.ok,body:await res.json().catch(()=>null)}}
 try{
 let aid,bid,aid2;
 show("CHECK: Account A sign-in");try{aid=await a.client.signin(users[0][1],users[0][2])}catch(e){throw Error("Account A sign-in failed: "+e.message)}show("PASS: Account A authenticated");
 show("CHECK: Account B sign-in");try{bid=await b.client.signin(users[1][1],users[1][2])}catch(e){throw Error("Account B sign-in failed: "+e.message)}show("PASS: Account B authenticated");
 show("CHECK: Account A second session");try{aid2=await a2.client.signin(users[0][1],users[0][2])}catch(e){throw Error("Account A second session failed: "+e.message)}check(aid!==bid&&aid===aid2,"Auth identity mismatch");
 check(await a.client.latest()===null&&await b.client.latest()===null,"Accounts must have no cloud revisions; no test writes attempted.");
 const anon=await raw("/rest/v1/cap530_snapshots?select=revision");check(!anon.ok,"Unauthenticated access allowed");
 const one=fixture("synthetic revision one");const first=await a.client.publish(0,one);check(first.revision===1,"Initial revision not confirmed");
 check((await a2.client.latest()).revision===1,"Second session did not read first revision");check(await b.client.latest()===null,"Second owner sees data");
 const foreign=await raw("/rest/v1/cap530_snapshots?select=revision&user_id=eq."+aid,{token:b.token});check(foreign.ok&&Array.isArray(foreign.body)&&foreign.body.length===0,"Cross-owner read failed");
 const spoof=await raw("/rest/v1/cap530_snapshots",{token:b.token,method:"POST",payload:{user_id:aid,revision:2,payload:one}});check(!spoof.ok,"Cross-owner insert allowed");
 const gap=await raw("/rest/v1/cap530_snapshots",{token:a.token,method:"POST",payload:{user_id:aid,revision:3,payload:one}});check(!gap.ok,"Gap revision accepted");
 const update=await raw("/rest/v1/cap530_snapshots?user_id=eq."+aid,{token:a.token,method:"PATCH",payload:{payload:fixture("unexpected")}});check(!update.ok,"Update allowed");
 const del=await raw("/rest/v1/cap530_snapshots?user_id=eq."+aid,{token:a.token,method:"DELETE"});check(!del.ok,"Delete allowed");
 const race=await Promise.allSettled([a.client.publish(1,fixture("device A")),a2.client.publish(1,fixture("device A2"))]);check(race.filter(x=>x.status==="fulfilled").length===1,"Concurrent revision race did not yield exactly one success");
 const latest=await a.client.latest();check(latest.revision===2,"Unexpected final revision");check(m.eq(m.normalized((await a.client.history(1)).payload),m.normalized(one)),"Historical revision altered");
 await b.client.publish(0,fixture("device B"));check((await b.client.latest()).revision===1&& (await a2.client.latest()).revision===2,"Owner revisions not isolated");
 await a.client.signout();let denied=false;try{await a.client.latest()}catch{denied=true}check(denied,"Local logout enforcement");show("FINAL PASS: live authentication, RLS, simultaneous same-revision writes, historical revision retrieval and logout. Synthetic snapshots retained in disposable accounts.");
 }finally{await Promise.allSettled([a.client.signout(),a2.client.signout(),b.client.signout()])}
}

let busy=false;document.getElementById("run").addEventListener("click",async()=>{if(busy)return;busy=true;const button=document.getElementById("run");button.disabled=true;report.textContent="Starting dedicated-project checks.\n";users=[["A",document.getElementById("ea").value.trim(),document.getElementById("pa").value],["B",document.getElementById("eb").value.trim(),document.getElementById("pb").value]];document.getElementById("pa").value=document.getElementById("pb").value="";try{await main()}catch(e){show("STOPPED: "+(e instanceof Error?e.message:"Test did not complete")+". Some synthetic revisions may remain; contact the release reviewer before retrying.")}finally{users=null;busy=false;button.disabled=false}});
