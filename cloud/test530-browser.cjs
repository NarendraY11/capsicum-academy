/* R12 actual application UI + IndexedDB/localStorage across two isolated browser contexts.
 * Network is mocked; no hosted credentials, writes, or physical-device claims. */
"use strict";
const {chromium}=require("playwright"),assert=require("node:assert/strict"),fs=require("node:fs/promises");
const local="http://127.0.0.1:8080",origin="https://ybvahrmdkyhofytiwtvn.supabase.co";
const uid="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222";
const revisions=[];let writes=0;
const config='window.CAP530_CONFIG=Object.freeze({enabled:true,previewOnly:true,url:"'+origin+'",publishableKey:"sb_publishable_syntheticfixture123456789"})';
async function routeRequest(route){
 const req=route.request(),url=new URL(req.url());
 if(url.origin===local){if(url.pathname.endsWith("/cloud/config530.js"))return route.fulfill({contentType:"application/javascript",body:config});return route.continue()}
 if(url.origin!==origin)return route.abort();
 const headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"GET,POST,OPTIONS","content-type":"application/json"};
 const send=(status,body)=>route.fulfill({status,headers,body:status===204?"":JSON.stringify(body)});
 if(req.method()==="OPTIONS")return send(204,null);
 if(url.pathname==="/auth/v1/token"){
  const data=req.postDataJSON(),id=data.email==="cap530-test-003@cap.in"?uid:data.email==="cap530-test-004@cap.in"?other:null;
  return id?send(200,{user:{id,is_anonymous:false},access_token:"fixture-"+id,expires_in:3600}):send(400,{error_code:"invalid_credentials"});
 }
 const id=req.headers().authorization?.replace("Bearer fixture-","");
 if(![uid,other].includes(id))return send(401,{});
 if(url.pathname==="/auth/v1/logout")return send(204,null);
 if(url.pathname!=="/rest/v1/cap530_snapshots")return send(404,{});
 if(req.method()==="GET"){const n=url.searchParams.get("revision");return send(200,revisions.filter(x=>x.user_id===id&&(!n||x.revision===Number(n.slice(3)))).slice().reverse().slice(0,1))}
 const data=req.postDataJSON(),latest=revisions.filter(x=>x.user_id===id).at(-1)?.revision||0;
 if(data.user_id!==id)return send(403,{});
 if(data.revision!==latest+1)return send(409,{});
 const row={...data,created_at:new Date().toISOString()};revisions.push(row);writes++;return send(201,[row]);
}
const button=(p,k)=>p.locator("#cap530root [data-"+k+"]");
const waitStatus=(p,part)=>p.waitForFunction(part=>document.querySelector("#cap530root [role=status]")?.textContent.includes(part),part);
async function ready(p){await p.waitForFunction(()=>window.CAP521_READY&&!document.querySelector(".shell").inert)}
async function openCloud(p){await p.evaluate(()=>go("cloud"));await button(p,"state").waitFor({state:"visible"})}
async function login(p,email="cap530-test-003@cap.in"){await button(p,"email").fill(email);await button(p,"password").fill("synthetic-password-not-real");await button(p,"login").click();await waitStatus(p,"Device linked");await assertConnected(p,"sign-in")}
async function zone(p,id){await p.evaluate(async id=>{await CAP5_ADD_ROW({id,kind:"zone",date:"2026-12-09",name:"R12 synthetic "+id,zone:"",batch:"",quantity:null,unit:"",note:"",status:"recorded"})},id)}
async function snapshot(p){return p.evaluate(async()=>CAP530.normalized(await CAP5_SNAPSHOT()))}
async function download(p,k){const [d]=await Promise.all([p.waitForEvent("download"),button(p,k).click()]);return JSON.parse(await fs.readFile(await d.path(),"utf8"))}
async function restore(p,data){await p.locator("#cap530restoreTools summary").click();await p.locator("input[onchange*=cap5Preview]").setInputFiles({name:"synthetic-backup.json",mimeType:"application/json",buffer:Buffer.from(JSON.stringify(data))});await p.waitForFunction(()=>document.getElementById("v5restore")?.disabled===false);await Promise.all([p.waitForEvent("load"),p.locator("#v5restore").click()]);await ready(p);await openCloud(p)}
async function assertConnected(p,stage){try{await button(p,"inspect").waitFor({state:"visible",timeout:5000});assert.equal(await button(p,"state").getAttribute("data-session-active"),"true");assert.equal(await button(p,"connected").count(),1);assert.equal(await button(p,"connected").getAttribute("hidden"),null);assert.ok(await button(p,"auth").isHidden())}catch(e){const details=await p.evaluate(()=>{const r=document.querySelector("#cap530root"),a=r?.querySelector("[data-auth]"),c=r?.querySelector("[data-connected]");return {route:document.querySelector("#view")?.dataset.cap518Page,status:r?.querySelector("[role=status]")?.textContent,connected:r?.querySelector("[data-state]")?.dataset.sessionActive,connectedCount:r?.querySelectorAll("[data-connected]").length,authHidden:a?.hidden,connectedHidden:c?.hidden,connectedDisplay:c&&getComputedStyle(c).display,shellInert:document.querySelector(".shell")?.inert}});console.error("Cloud state diagnostic",stage,JSON.stringify(details));throw e}}
async function expectKind(p,kind){await assertConnected(p,"inspect "+kind);await button(p,"inspect").click();await p.waitForFunction(k=>document.querySelector("#cap530root [data-syncstate]")?.textContent===k,kind)}
(async()=>{const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});try{
 const contexts=[],pages=[];for(let i=0;i<2;i++){const ctx=await browser.newContext({viewport:{width:i?768:390,height:900},serviceWorkers:"block",acceptDownloads:true});contexts.push(ctx);await ctx.route("**/*",routeRequest);const p=await ctx.newPage();p.on("dialog",d=>d.accept());pages.push(p);await p.goto(local+"/",{waitUntil:"domcontentloaded"});await ready(p);await openCloud(p)}
 const [a,b]=pages;console.log("Cloud fixture: initial two isolated contexts ready");
 await login(a);await zone(a,"r12-zone-a");await openCloud(a);await expectKind(a,"First backup");await button(a,"publish").click();await waitStatus(a,"Published revision 1");assert.equal(writes,1);
 console.log("Cloud fixture: first revision published");const base=await snapshot(a);assert.ok(base.structuredRecords.records.some(r=>r.id==="r12-zone-a"));
 await login(b);console.log("Cloud fixture: second browser authenticated");await b.evaluate(()=>go("settings"));await openCloud(b);await assertConnected(b,"return from Settings");await expectKind(b,"Review needed");const remote=await download(b,"remote");assert.deepEqual(remote,base);await restore(b,remote);console.log("Cloud fixture: second browser restored");assert.deepEqual(await snapshot(b),base);await login(b);await expectKind(b,"Up to date");
 await expectKind(a,"Up to date");console.log("Cloud fixture: second browser restored and both copies match");
 await contexts[0].setOffline(true);await zone(a,"r12-offline-zone");assert.ok((await snapshot(a)).structuredRecords.records.some(r=>r.id==="r12-offline-zone"));
 await zone(b,"r12-online-zone");await openCloud(b);await expectKind(b,"Local changes");await button(b,"publish").click();await waitStatus(b,"Published revision 2");assert.equal(writes,2);
 console.log("Cloud fixture: second revision published after divergent edits");await contexts[0].setOffline(false);await openCloud(a);await expectKind(a,"Merge available");const merged=await download(a,"merge");assert.ok(["r12-zone-a","r12-offline-zone","r12-online-zone"].every(id=>merged.structuredRecords.records.some(r=>r.id===id)));assert.equal(writes,2);
 console.log("Cloud fixture: reviewed merged candidate downloaded");await restore(a,merged);assert.deepEqual(await snapshot(a),merged);await login(a);await expectKind(a,"Review needed");await a.locator("#cap530root [data-conflict] summary").click();await button(a,"resolve").click();await waitStatus(a,"Resolution published as revision 3");assert.equal(writes,3);assert.deepEqual(revisions[0].payload,base);await expectKind(a,"Up to date");
 await expectKind(b,"Cloud changes");const updated=await download(b,"remote");assert.deepEqual(updated,merged);await restore(b,updated);await login(b);await expectKind(b,"Up to date");
 await button(b,"logout").click();await button(b,"login").waitFor({state:"visible"});assert.ok(await button(b,"inspect").isHidden());assert.equal(await button(b,"state").getAttribute("data-session-active"),"false");assert.equal(await button(b,"connected").count(),1);await button(b,"email").fill("cap530-test-004@cap.in");await button(b,"password").fill("synthetic-password-not-real");await button(b,"login").click();await waitStatus(b,"linked to another cloud account");assert.equal(writes,3);assert.deepEqual(await snapshot(b),merged);
 console.log("R13 PASS mocked application login, combined backup publish/download/restore, offline divergent edits, merge review, immutable revisions, second browser recovery and account binding.");
 }finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1});
