const {chromium}=require("playwright"),assert=require("node:assert/strict");
(async()=>{
const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});
try{
const context=await browser.newContext({viewport:{width:412,height:915},deviceScaleFactor:2.625,isMobile:true,hasTouch:true,serviceWorkers:"allow"});
const page=await context.newPage();let errors=[];page.on("pageerror",e=>errors.push(e.message));
await page.goto("http://127.0.0.1:8080/",{waitUntil:"networkidle"});
await page.evaluate(()=>navigator.serviceWorker.ready);
await page.waitForFunction(()=>navigator.serviceWorker.controller!==null);
await page.evaluate(()=>o38Go("device"));
await page.getByRole("button",{name:"Write test marker",exact:true}).click();
await page.waitForFunction(()=>{try{return JSON.parse(document.getElementById("o38probeout").textContent).indexedDBMatch}catch{return false}});
let online=JSON.parse(await page.locator("#o38probeout").innerText());assert.ok(online.serviceWorkerActive&&online.releaseCachePresent);
await page.reload({waitUntil:"networkidle"});await page.evaluate(()=>o38Go("device"));
await page.getByRole("button",{name:"Read existing marker",exact:true}).click();
await page.waitForFunction(()=>{try{return JSON.parse(document.getElementById("o38probeout").textContent).indexedDBMatch}catch{return false}});
await page.evaluate(()=>o38Go("telemetry"));await page.getByRole("button",{name:"Load labelled simulation",exact:true}).click();assert.ok((await page.locator("#o38teleout").innerText()).includes("SIMULATION — NOT REAL SENSOR DATA"));assert.ok((await page.locator("#o38teleout").innerText()).includes("Above configured limit"));
await page.evaluate(()=>o38Go("vendors"));
for(const [id,x] of [["vendor","TEST supplier"],["item","TEST structure"],["scope","TEST BOQ"],["base","100"],["excluded","20"],["tax","10"],["freight","5"]])await page.locator("#o38q"+id).fill(x);
await page.getByRole("button",{name:"Save quotation",exact:true}).click();assert.ok((await page.locator("#view").innerText()).includes("₹135"));
await context.setOffline(true);await page.reload({waitUntil:"domcontentloaded"});await page.evaluate(()=>o38Go("device"));await page.getByRole("button",{name:"Read existing marker",exact:true}).click();
await page.waitForFunction(()=>{try{let j=JSON.parse(document.getElementById("o38probeout").textContent);return j.indexedDBMatch&&j.online===false}catch{return false}});
await page.evaluate(()=>o38Go("vendors"));assert.ok((await page.locator("#view").innerText()).includes("TEST supplier"));
await page.evaluate(()=>o38Go("chapters"));assert.ok((await page.locator("#view").innerText()).includes("Root-zone hydraulics"));
assert.ok((await page.locator("#view").innerText()).includes("Harvest grading, cold chain"));
await page.evaluate(()=>o38Go("evidence"));assert.ok((await page.locator("#view").innerText()).includes("CIR-21246/2024"));
assert.deepEqual(errors,[]);console.log("PASS real Chromium mobile emulation: service worker, reload, offline reload, IndexedDB, local quote retention, telemetry, chapters");
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
