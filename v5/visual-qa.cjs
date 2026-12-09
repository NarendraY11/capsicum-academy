/* R13-NAV: real Chromium viewport captures, local fixture only, no credentials. */
"use strict";
const fs=require("node:fs"),path=require("node:path"),{chromium}=require("playwright");
const out=path.resolve(process.env.CAP_QA_DIR||"qa-r13-nav");
fs.mkdirSync(out,{recursive:true});
const cases=[{name:"phone",width:320,height:740},{name:"tablet",width:768,height:1024},{name:"desktop",width:1536,height:960}];
const report={version:"V5.3.0-R13-NAV",scope:"Synthetic local-browser fixture; viewport captures, not physical devices",cases:[],dialogs:[],failures:[]};
const flags=["wcag2a","wcag2aa","wcag21aa","wcag22aa"];
(async()=>{const browser=await chromium.launch({headless:true,args:["--no-sandbox"]});try{
for(const dim of cases)for(const theme of ["light","dark"]){
 const ctx=await browser.newContext({viewport:{width:dim.width,height:dim.height},deviceScaleFactor:1,colorScheme:theme,reducedMotion:"reduce",serviceWorkers:"block"});
 // Never send farm data or credentials, and don't depend on remote media availability.
 await ctx.route("**/*",route=>{const url=new URL(route.request().url());return url.origin==="http://127.0.0.1:8080"?route.continue():route.abort()});
 const p=await ctx.newPage();const errors=[];p.on("pageerror",e=>errors.push(e.message));
 await p.goto("http://127.0.0.1:8080/",{waitUntil:"domcontentloaded"});
 await p.waitForFunction(()=>window.CAP521_READY&&!document.querySelector(".shell").inert);
 await p.addScriptTag({path:require.resolve("axe-core")});
 const ids=await p.evaluate(()=>Array.from(eval("ids")));
 for(const id of ids){
  errors.length=0;
  await p.evaluate(id=>{go(id);window.scrollTo(0,0)},id);
  await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  const file=dim.name+"-"+theme+"-"+id+".png";
  const entry={viewport:dim.name,theme,route:id,screenshot:file,errors:[]};
  try{
   await p.screenshot({path:path.join(out,file),animations:"disabled",timeout:10000});
   Object.assign(entry,await p.evaluate(async flags=>{
    const root=document.querySelector("#view"),nav=document.querySelector("#nav3bottom");
    const v=await axe.run(document,{runOnly:{type:"tag",values:flags}});const timetableTargets=Array.from(root.querySelectorAll('a[onclick^="lesson("]')).filter(a=>a.getBoundingClientRect().width>0).map(a=>Math.round(a.getBoundingClientRect().height));
    const buttons=[...(nav&&getComputedStyle(nav).display!=="none"?Array.from(nav.querySelectorAll("button")):[]),...document.querySelectorAll(".cap550-tools button")].filter(b=>b.getBoundingClientRect().width>0);
    return {timetableTargets,workspaceScheme:getComputedStyle(root).colorScheme,width:innerWidth,documentWidth:document.documentElement.scrollWidth,rendered:!!root&&root.innerText.trim().length>30,theme:document.documentElement.dataset.cap518Theme,navTargets:buttons.map(b=>({label:b.textContent.trim(),width:Math.round(b.getBoundingClientRect().width),height:Math.round(b.getBoundingClientRect().height)})),violations:v.violations.map(x=>({id:x.id,impact:x.impact,targets:x.nodes.map(n=>n.target),summary:x.nodes.map(n=>n.failureSummary)}))};
   },flags));
   if(!entry.rendered)entry.errors.push("Page content missing");if(id==="plan"&&(!entry.timetableTargets.length||entry.timetableTargets.some(h=>h<44)))entry.errors.push("Timetable lesson target below 44 CSS pixels or missing");
   if(entry.theme!==theme)entry.errors.push("Theme mismatch");if(theme==="dark"&&entry.workspaceScheme!=="dark")entry.errors.push("Workspace does not use native dark scheme");
   if(entry.documentWidth>entry.width+2)entry.errors.push("Horizontal page overflow: "+entry.documentWidth+" > "+entry.width);
   if(entry.navTargets.some(b=>b.width<44||b.height<44))entry.errors.push("Navigation target below 44 CSS pixels");
   if(entry.violations.some(v=>["serious","critical"].includes(v.impact)))entry.errors.push("Serious/critical accessibility violation");
  }catch(e){entry.errors.push(e.message)}
  entry.errors.push(...errors);
  report.cases.push(entry);if(entry.errors.length)report.failures.push({viewport:dim.name,theme,route:id,errors:entry.errors,violations:entry.violations});
  console.log("R13-NAV",dim.name,theme,id,entry.errors.length?JSON.stringify(entry.errors):"PASS");
 }
 for(const [name,trigger,dialog] of [["search","cap550SearchButton","cap550Search"],["menu","cap550MenuButton","cap550Menu"]]){
 const entry={viewport:dim.name,theme,route:"dialog-"+name,screenshot:dim.name+"-"+theme+"-dialog-"+name+".png",errors:[]};const d=p.locator("#"+dialog);
 try{
 await p.evaluate(()=>go("home"));await p.locator("#"+trigger).click({timeout:7000});await d.waitFor({state:"visible",timeout:5000});
 if(name==="search")await p.locator("#v5search").fill("wilt");
 await p.screenshot({path:path.join(out,entry.screenshot),animations:"disabled",timeout:10000});
 entry.violations=await p.evaluate(async flags=>{const a=await axe.run(document,{runOnly:{type:"tag",values:flags}});return a.violations.map(x=>({id:x.id,impact:x.impact,targets:x.nodes.map(n=>n.target),summary:x.nodes.map(n=>n.failureSummary)}))},flags);
 if(entry.violations.some(x=>["serious","critical"].includes(x.impact)))entry.errors.push("Serious/critical dialog accessibility violation");
 await p.keyboard.press("Escape");await d.waitFor({state:"hidden",timeout:2000});
 if(await d.evaluate(e=>e.open))entry.errors.push("Escape did not dismiss dialog");
 if(await p.evaluate(()=>document.activeElement.id)!==trigger)entry.errors.push("Dialog did not restore focus to its trigger");
 }catch(e){entry.errors.push(e.message)}
 finally{
 // Never mask the failure, but recover the test state so the next dialog can be captured independently.
 if(await d.evaluate(e=>e.open)){try{await d.locator(".cap550-close").click({timeout:3000});await d.waitFor({state:"hidden",timeout:3000})}catch(e){entry.errors.push("Close control failed: "+e.message);await d.evaluate(e=>{if(e.open)e.close()})}}
 }
 if(!fs.existsSync(path.join(out,entry.screenshot)))entry.errors.push("Screenshot missing");
 report.dialogs.push(entry);if(entry.errors.length)report.failures.push(entry);
 console.log("R13-NAV",dim.name,theme,entry.route,entry.errors.length?JSON.stringify(entry.errors):"PASS");
 }
 await ctx.close();
}
}finally{await browser.close();fs.writeFileSync(path.join(out,"report.json"),JSON.stringify(report,null,2));console.log("R13-NAV matrix:",report.cases.length,"route cases;",report.dialogs.length,"dialog cases;",report.failures.length,"failed");if(report.failures.length)console.log(JSON.stringify(report.failures));}
if(report.failures.length)process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
