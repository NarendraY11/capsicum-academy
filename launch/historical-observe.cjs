// Diagnostic-only observer for original pinned historical test. Does not retry, change
// browser settings, alter application storage or swallow original test failure.
'use strict';
const fs=require('node:fs'),path=require('node:path');
const {chromium}=require(path.join(process.cwd(),'node_modules','playwright'));
const dir=path.join(process.cwd(),'qa-historical');fs.mkdirSync(dir,{recursive:true});
const launch=chromium.launch.bind(chromium);
chromium.launch=async function(...args){
 const browser=await launch(...args),newPage=browser.newPage.bind(browser);
 browser.newPage=async function(...pArgs){
  const p=await newPage(...pArgs),events=[];
  p.on('pageerror',e=>events.push({type:'pageerror',message:e.message}));
  p.on('requestfailed',r=>events.push({type:'requestfailed',url:r.url(),error:r.failure()?.errorText}));
  p.on('response',r=>{if(r.status()>=400)events.push({type:'http',url:r.url(),status:r.status()})});
  const wait=p.waitForFunction.bind(p);
  p.waitForFunction=async function(...wArgs){
   try{return await wait(...wArgs)}catch(e){
    const diagnostic={error:String(e),predicate:String(wArgs[0]),events};
    try{diagnostic.state=await p.evaluate(()=>({url:location.href,ready:typeof window.CAP521_READY,inert:document.querySelector('.shell')?.inert,recovery:document.getElementById('cap521RecoveryStatus')?.textContent,online:navigator.onLine,serviceWorker:!!navigator.serviceWorker?.controller,readyState:document.readyState}));await p.screenshot({path:path.join(dir,'historical-failure.png'),timeout:3000})}catch(d){diagnostic.observerError=String(d)}
    fs.writeFileSync(path.join(dir,'historical-failure.json'),JSON.stringify(diagnostic,null,2));
    console.error('HISTORICAL DIAGNOSTIC',JSON.stringify(diagnostic));throw e;
   }
  };
  return p;
 };
 return browser;
};
