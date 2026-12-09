/* R12 actual application UI + IndexedDB/localStorage across two isolated browser contexts.
 * Network is mocked; no hosted credentials, writes, or physical-device claims. */
"use strict";
const {chromium}=require("playwright"),assert=require("node:assert/strict"),fs=require("node:fs/promises");
const local="http://127.0.0.1:8080",origin="https://ybvahrmdkyhofytiwtvn.supabase.co";
const uid="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222";
const revisions=[];let writes=0;
const config='window.CAP530_CONFIG=Object.freeze({enabled:true,previewOnly:true,automatic:true,current:true,sessionMode:true,url:"'+origin+'",publishableKey:"sb_publishable_syntheticfixture123456789"})';
async function routeRequest(route,authState){
 const req=route.request(),url=new URL(req.url());
 if(url.origin===local){if(url.pathname==="/api/account"){const body=req.postDataJSON();let id;if(body.action==="login"){id=body.email==="cap530-test-003@cap.in"?uid:body.email==="cap530-test-004@cap.in"?other:null;authState.id=id}else if(body.action==="refresh")id=authState.id;else if(body.action==="logout"){authState.id=null;return route.fulfill({status:204,body:""})}return route.fulfill({status:id?200:401,contentType:"application/json",body:JSON.stringify(id?{user:{id,is_anonymous:false},access_token:"fixture-"+id,expires_in:3600}:{error:"Sign in required"})})}if(url.pathname.endsWith("/cloud/config530.js"))return route.fulfill({contentType:"application/javascript",body:config});return route.continue()}
 if(url.origin!==origin)return route.abort();
 const headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET,POST,PATCH,OPTIONS","content-type":"application/json"};
 const send=(status,body)=>route.fulfill({status,headers,body:status===204?"":JSON.stringify(body)});
 if(req.method()==="OPTIONS")return send(204,null);
 if(url.pathname==="/auth/v1/token"){
  const data=req.postDataJSON(),id=data.email==="cap530-test-003@cap.in"?uid:data.email==="cap530-test-004@cap.in"?other:null;
  return id?send(200,{user:{id,is_anonymous:false},access_token:"fixture-"+id,expires_in:3600}):send(400,{error_code:"invalid_credentials"});
 }
 const id=req.headers().authorization?.replace("Bearer fixture-","");
 if(![uid,other].includes(id))return send(401,{});
 if(url.pathname==="/auth/v1/logout")return send(204,null);
 if(url.pathname!=="/rest/v1/cap_sync_head")return send(404,{});
 if(req.method()==="GET"){const n=url.searchParams.get("revision");return send(200,revisions.filter(x=>x.user_id===id&&(!n||x.revision===Number(n.slice(3)))).slice().reverse().slice(0,1))}
 const data=req.postDataJSON(),latest=revisions.filter(x=>x.user_id===id).at(-1)?.revision||0;
 if(req.method()==="PATCH"){if(url.searchParams.get("user_id")!=="eq."+id||url.searchParams.get("revision")!=="eq."+latest)return send(200,[]);data.user_id=id}else if(data.user_id!==id)return send(403,{});
 if(data.revision!==latest+1)return send(409,{});
 const row={...data,created_at:new Date().toISOString()};revisions.push(row);writes++;return send(201,[row]);
}
const button=(p,k)=>p.locator("#cap530root [data-"+k+"]");
const waitStatus=(p,part)=>p.waitForFunction(part=>document.querySelector("#cap530root [role=status]")?.textContent.includes(part),part);
async function ready(p){await p.waitForFunction(()=>window.CAP521_READY&&!document.querySelector(".shell").inert);await p.evaluate(()=>window.CAP530_START)}
async function openCloud(p){await p.evaluate(()=>go("cloud"));await button(p,"state").waitFor({state:"visible"})}
async function login(p,email="cap530-test-003@cap.in"){await button(p,"email").fill(email);await button(p,"password").fill("synthetic-password-not-real");await button(p,"login").click();try{await waitStatus(p,"All saved progress is up to date.")}catch(e){console.error("Automatic sign-in diagnostic",await button(p,"status").textContent());throw e}}
async function zone(p,id){await p.evaluate(async id=>{await CAP5_ADD_ROW({id,kind:"zone",date:"2026-12-09",name:"R12 synthetic "+id,zone:"",batch:"",quantity:null,unit:"",note:"",status:"recorded"})},id)}
async function snapshot(p){return p.evaluate(async()=>CAP530.normalized(await CAP5_SNAPSHOT()))}
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check,label,ms=75000){const deadline=Date.now()+ms;while(Date.now()<deadline){if(await check())return;await sleep(250)}throw Error("Timed out: "+label)}
function includes(data,ids){return ids.every(id=>data?.structuredRecords.records.some(r=>r.id===id))}
async function converged(p,ids){const x=await snapshot(p),head=revisions.filter(x=>x.user_id===uid).at(-1)?.payload;return includes(x,ids)&&includes(head,ids)&&JSON.stringify(x)===JSON.stringify(head)&&(await button(p,"status").textContent()).includes("All saved progress is up to date.")}
async function download(p,k){const [d]=await Promise.all([p.waitForEvent("download"),button(p,k).click()]);return JSON.parse(await fs.readFile(await d.path(),"utf8"))}
async function restore(p,data){await p.locator("#cap530restoreTools summary").click();await p.locator("input[onchange*=cap5Preview]").setInputFiles({name:"synthetic-backup.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data))});await p.waitForFunction(()=>document.getElementById("v5restore")?.disabled===false);await Promise.all([p.waitForEvent("load"),p.locator("#v5restore").click()]);await ready(p);await openCloud(p)}

(async()=>{const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});try{
const contexts=[],pages=[];for(let i=0;i<2;i++){const ctx=await browser.newContext({viewport:{width:390,height:900},serviceWorkers:"block",acceptDownloads:true});contexts.push(ctx);const authState={id:null};await ctx.route("**/*",route=>routeRequest(route,authState));const p=await ctx.newPage();p.on("dialog",d=>d.accept());pages.push(p);await p.goto(local+"/",{waitUntil:"domcontentloaded"});await ready(p);await openCloud(p)}
const [a,b]=pages;
await zone(a,"auto-zone-a");await a.evaluate(()=>{state.done["0-0"]=true;state.v3??={};state.v3.dpr={area:4046.86,yield:12};save()});await openCloud(a);await login(a);assert.equal(writes,1);
const base=await snapshot(a);assert.ok(base.structuredRecords.records.some(r=>r.id==="auto-zone-a"));assert.equal(base.legacyState.done["0-0"],true);assert.equal(base.legacyState.v3.dpr.yield,12);
assert.equal(await a.locator("#cap530restoreTools").count(),0);assert.equal(await button(a,"export").count(),1);
await login(b);assert.deepEqual(await snapshot(b),base);assert.equal(writes,1);await b.reload({waitUntil:"domcontentloaded"});await ready(b);await openCloud(b);await waitStatus(b,"All saved progress is up to date.");assert.deepEqual(await snapshot(b),base);console.log("Current-state fixture: restored fresh device and session after reload");
await contexts[0].setOffline(true);await zone(a,"auto-offline");assert.ok((await snapshot(a)).structuredRecords.records.some(r=>r.id==="auto-offline"));
await zone(b,"auto-online");await openCloud(b);
// Wait for the throttled automatic upload, no manual publish action.
for(let i=0;i<90&&!revisions.at(-1)?.payload.structuredRecords.records.some(r=>r.id==="auto-online");i++)await new Promise(r=>setTimeout(r,500));assert.ok(revisions.at(-1)?.payload.structuredRecords.records.some(r=>r.id==="auto-online"),"Automatic second device upload not observed");
await contexts[0].setOffline(false);await openCloud(a);
const ids=["auto-zone-a","auto-online","auto-offline"];await until(()=>converged(a,ids),"first device merge committed and applied");console.log("Current-state fixture: both divergent records merged and committed");
await button(b,"retry").click();await until(()=>converged(b,ids),"second device applied merged head");assert.deepEqual(await snapshot(a),await snapshot(b));assert.equal((await snapshot(b)).legacyState.done["0-0"],true);assert.equal((await snapshot(b)).legacyState.v3.dpr.yield,12);
assert.deepEqual(revisions[0].payload,base);assert.equal(writes,3);assert.ok(includes(await snapshot(a),ids));assert.ok(includes(await snapshot(b),ids));console.log("Current-state fixture: both devices match all three saved records");
await button(b,"logout").click();await button(b,"login").waitFor({state:"visible"});await button(b,"email").fill("cap530-test-004@cap.in");await button(b,"password").fill("synthetic-password-not-real");await button(b,"login").click();await waitStatus(b,"linked to another cloud account");
console.log("Automatic sync fixture: first upload, fresh device restore, offline edits, merge, preserved revision and account guard passed.");
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
