/* Generate the real online launch website from unchanged Academy source.
   No synthetic authority, offline worker, or legacy user data is included. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=path.join(root,'dist-online');
if(fs.existsSync(out))throw Error('Use clean output directory');
fs.mkdirSync(out);
const dirs=['v5','ops38','textbook','study32','study33','integration35','studio37','research','design'];
const roots=['index.html','v3.js','v3.css','textbook.css','study32.css','study33.css','icon.svg','Study_Notes.pdf','Farm_Workbook.xlsx'];
for(const p of [...dirs,...roots])fs.cpSync(path.join(root,p),path.join(out,p),{recursive:true,filter:src=>!/(^|[/\\])tests([/\\]|$)|\.cjs$|\.py$/.test(src)});
function edit(file,fn){const p=path.join(out,file);fs.writeFileSync(p,fn(fs.readFileSync(p,'utf8')))}
function one(s,a,b){assert.equal(s.split(a).length,2,'Pinned launch anchor changed: '+a.slice(0,100));return s.replace(a,b)}
// Reuse the independently tested writer transform, without any lab persistence.
cp.execFileSync(process.execPath,[path.join(root,'r4-lab/async_writer_transform.cjs'),out,require.resolve('acorn')],{stdio:'inherit'});
edit('index.html',s=>{
 s=one(s,'<html lang="en">','<html lang="en" data-cap-launch="loading">');
 s=one(s,'<title>Capsicum Academy</title>','<title>Capsicum Academy</title>'+"<style>#capLaunchBoot{display:none}html[data-cap-launch=\"loading\"] .shell,html[data-cap-launch=\"loading\"] #cap521Recovery,html[data-cap-launch=\"loading\"] .v5skip{visibility:hidden!important}html[data-cap-launch=\"loading\"] #capLaunchBoot{display:grid;position:fixed;inset:0;z-index:10000;place-content:center;text-align:center;padding:24px;background:var(--bg,#f4f6f1);color:var(--text,#17352c)}#capLaunchBoot strong{font-size:22px}#capLaunchBoot p{margin:8px 0 0;color:var(--muted,#62736b)}#capLaunchBoot a{margin-top:12px}#capLaunchBoot [hidden]{display:none!important}</style><script>(function(){var root=document.documentElement,p={};try{p=JSON.parse(localStorage.getItem(\"capsicum-ui518\")||\"{}\")||{}}catch(e){}var theme=[\"light\",\"dark\"].includes(p.theme)?p.theme:(matchMedia(\"(prefers-color-scheme:dark)\").matches?\"dark\":\"light\");root.dataset.cap518Theme=theme;root.dataset.cap518Reading=p.reading===\"large\"?\"large\":\"standard\";var meta=document.querySelector('meta[name=\"theme-color\"]');if(meta)meta.content=theme===\"dark\"?\"#111a20\":\"#193e32\";function fail(){if(root.dataset.capLaunch!==\"loading\")return;var status=document.getElementById(\"capLaunchStatus\"),retry=document.getElementById(\"capLaunchRetry\");if(status)status.textContent=\"The Academy is taking longer to load. Check your connection and retry.\";if(retry)retry.hidden=false}var timer=setTimeout(fail,20000);window.CAP_PUBLIC_UI_READY=function(){if(root.dataset.capLaunch!==\"loading\")return;clearTimeout(timer);root.dataset.capLaunch=\"ready\";document.getElementById(\"capLaunchBoot\")?.remove()};window.CAP_PUBLIC_UI_FAILED=fail;window.addEventListener(\"error\",function(e){if(e.target?.tagName===\"SCRIPT\")fail()},true)})();</script>");
 s=one(s,'<body><div class="shell">','<body>'+"<section id=\"capLaunchBoot\" role=\"status\" aria-live=\"polite\"><strong>Capsicum Academy</strong><p id=\"capLaunchStatus\">Opening your learning workspace…</p><a id=\"capLaunchRetry\" href=\"\" hidden>Retry loading</a><noscript><p>JavaScript is required to open the Academy.</p></noscript></section>"+'<div class="shell">');
 s=one(s,'<link rel="manifest" href="manifest.webmanifest">','');
 s=one(s,'Self-paced · Local-first','Self-paced · Online');
 s=one(s,'id="saveStatus">R2 safety hold — drafts only','id="saveStatus">Guest access');
 s=one(s,"connect-src 'none'; worker-src 'none';","connect-src 'self' https://ybvahrmdkyhofytiwtvn.supabase.co; worker-src 'none';");
 const a=s.indexOf("let state,legacyStoredRaw,legacyReadOK=false,legacyUnsaved=false;"),b=s.indexOf("let page='home'",a);
 assert.ok(a>=0&&b>a);
 s=s.slice(0,a)+"let state=JSON.parse(JSON.stringify(base)),legacyStoredRaw=null,legacyReadOK=true,legacyUnsaved=false;window.CAP530_FRESH_START=true;"+s.slice(b);
 s=one(s,"function legacyCurrent(){try{return legacyReadOK&&localStorage.getItem('capsicum-academy-v1')===legacyStoredRaw}catch{return false}}","function legacyCurrent(){return true}");
 s=one(s,'<script src="./cloud/config530.js"></script><script src="./cloud/sync530.js"></script>','<script src="./online/config.js"></script>');
 s=one(s,'<script src="./v5/shell.js"></script></body></html>','<script src="./v5/quality5515.js"></script><script src="./v5/shell.js"></script><script src="./online/storage.js"></script></body></html>');
 const pattern=/(\bon(?:input|change)="[^"]*?);save\(\)(?=;|")/g;let n=0;
 s=s.replace(pattern,(_,prefix)=>{n++;return prefix+';CAP_SYNTH_STORAGE?.stage()'});assert.equal(n,7);
 s=one(s,'state.hyscores=scores;save();','state.hyscores=scores;');
 s=one(s,'onchange="hyCalc()"','onchange="hyCalc();CAP_SYNTH_STORAGE?.stage()"');
 return s;
});
edit('v5/ux/ui.js',s=>one(s,'Phase A HOLD · draft-only · no release or scientific authorization','Educational material · operational decisions require verified evidence'));
edit('v3.js',s=>one(one(s,'S().dpr=v;save();','S().dpr=v;'),'oninput="v3calc()"','oninput="v3calc();CAP_SYNTH_STORAGE?.stage()"'));
edit('v5/shell.js',s=>{s=one(s,'async function rows(){return CAP_R2.rows()}','async function rows(){return window.CAP_SYNTH_STORAGE?.ready?CAP_SYNTH_STORAGE.rows():[]}');s=one(s,'function restoreRoute(){lock=true;try{const decoded=uxRoutes.decode(location.search,location.hash);',"function publicRouteQuery(){try{decodeURIComponent(location.search.replace(/\\+/g,\" \"))}catch{return location.search}const q=new URLSearchParams(location.search);const tracking=new Set([\"utm_source\",\"utm_medium\",\"utm_campaign\",\"utm_term\",\"utm_content\",\"utm_id\",\"gclid\",\"fbclid\",\"msclkid\"]);for(const key of [...q.keys()])if(tracking.has(key))q.delete(key);if(q.getAll(\"view\").length===1&&q.get(\"view\")===\"cloud\"){for(const k of [\"code\",\"recovery\",\"oauth\",\"error\",\"error_code\",\"error_description\"])if(q.getAll(k).length===1)q.delete(k)}return q.toString()?(\"?\"+q.toString()):\"\"}function restoreRoute(){lock=true;try{const decoded=uxRoutes.decode(publicRouteQuery(),location.hash);");return s;});
// Public-only presentation: legacy offline/recovery controls remain unchanged in source.
edit('v5/shell.js',s=>{
 const a=s.indexOf('function backup(){'),b=s.indexOf('\n',a);
 assert.ok(a>=0&&b>a);
 s=s.slice(0,a)+`function backup(){const root=el("view"),card=document.createElement("section");card.className="card cap530-card";card.innerHTML='<h2>Account &amp; data / खाता और डेटा</h2><p>Browse lessons without an account. Sign in to save learning and farm records online when account access is available.</p><p>Unsaved changes may be lost if you close or reload this page. Old browser data is not imported. Offline saving, legacy restore and automatic device synchronization are unavailable.</p><button type="button" id="publicDataAccount">Open account controls</button><p><a href="./online/privacy.html">Privacy and account data</a></p>';root.replaceChildren(card);el("crumb").textContent="Account & data";card.querySelector("#publicDataAccount").onclick=()=>document.getElementById("academyAccountButton")?.click()}`+s.slice(b);
 for(const [a,b] of [
 ['Changes apply to this session only (R2 HOLD).','Changes apply to this session only.'],
 ['Recovery-only tools; cloud sync remains disabled','Online account, export and privacy'],
 ['window.CAP530_CONFIG?.automatic?"Account & sync":"Data & Backup"','"Account & data"'],
 ['Cloud sync is deferred. Phase A write and restore HOLD remains active. Appearance changes apply to this session only. Do not clear existing data.','Online saving requires an active account. Offline saving and old backup restoration are unavailable. Appearance changes apply to this session only. Do not clear existing data.'],
 ['UI development candidate · Local-first farm learning and operations. Cloud activation remains deferred.','Online learning and farm planning. Guest browsing is available; online saving requires an active account.'],
 ['Appearance applied for this session only — R2 HOLD.','Appearance applied for this session only.'],
 ['Device online · R2 draft-only','Device online'],
 ['Device offline · R2 draft-only','Device offline · online saves unavailable'],
 ['Capsicum Academy · UI development candidate | Settings','Capsicum Academy | Settings'],
 ['Capsicum Academy · UI development candidate | ','Capsicum Academy | ']
 ])s=one(s,a,b);
 return s;
});
edit('v5/ux/ui.js',s=>one(s,"ctx.page==='farm5'?'Farm workbench':group?group[1]:'Page shortcuts'","ctx.page==='farm5'?'Farm workbench':ctx.page==='cloud'?'Your account and records':group?group[1]:'Page shortcuts'"));
edit('v5/ux/workbenches.js',s=>one(s,'Open data and recovery tools','Open account and data controls'));
edit('integration35/reader.js',s=>one(s,'async function operation(type,arg){if(type==="getAll")return CAP_R2.rows();CAP_R2.block("legacy structured "+type,arg)}','async function operation(type,arg){if(window.CAP_SYNTH_STORAGE?.ready&&["getAll","put","delete"].includes(type))return CAP_SYNTH_STORAGE.structured(type,arg);if(type==="getAll")return [];CAP_R2.block("Online sign-in required or operation disabled",arg)}'));
// Fresh online guard deliberately cannot read legacy browser databases.
fs.writeFileSync(path.join(out,'v5/r2-safety.js'),"'use strict';Object.defineProperty(window,'CAP_R2',{value:Object.freeze({message:'Not saved',captureLegacy:()=>false,block:(a)=>{throw Error('Online operation unavailable: '+a)},rows:async()=>[],observeJournal:async()=>({status:'ABSENT',value:null}),observeRows:async()=>({status:'ABSENT',value:[]}),readExisting:async()=>({status:'ABSENT',value:null}),installUI:()=>{},draftFile:v=>JSON.stringify({format:'capsicum-online-draft',restorable:false,draft:v}),recovery:async()=>{throw Error('Use online account export instead')}}),writable:false,configurable:false});");
// UX-C1 presentation only, after the existing online transformations.
require('./ux-c1.cjs')(out);
// C2 is a final public-only stylesheet. The original application and C1 stay unchanged.
fs.copyFileSync(path.join(root,'launch/ux-c2.css'),path.join(out,'v5/ux/ux-c2.css'));
edit('index.html',s=>one(s,'<link rel="stylesheet" href="./v5/ux/ui.css">','<link rel="stylesheet" href="./v5/ux/ui.css"><link rel="stylesheet" href="./v5/ux/ux-c2.css">'));
fs.mkdirSync(path.join(out,'online'));
const config=fs.readFileSync(path.join(root,'cloud/config530.js'),'utf8');
const key=config.match(/publishableKey:"(sb_publishable_[A-Za-z0-9_-]+)"/)?.[1];assert.ok(key,'Dedicated public key missing');
fs.writeFileSync(path.join(out,'online/config.js'),'window.CAP_PUBLIC_CONFIG=Object.freeze('+JSON.stringify({url:'https://ybvahrmdkyhofytiwtvn.supabase.co',key})+');window.CAP530_CONFIG=Object.freeze({enabled:false,automatic:false});window.CAP530=Object.freeze({changed:()=>{},mount:el=>{const p=document.createElement("p");p.textContent="Use the online account controls above. Legacy restore and offline synchronization are disabled.";el.prepend(p)}});');
fs.copyFileSync(path.join(root,'launch/online-storage.js'),path.join(out,'online/storage.js'));
fs.copyFileSync(path.join(root,'launch/privacy.html'),path.join(out,'online/privacy.html'));
assert.ok(!fs.existsSync(path.join(out,'sw.js'))&&!fs.existsSync(path.join(out,'cloud'))&&!fs.existsSync(path.join(out,'archive')));
for(const p of ['v5/validation550.js','v5/genetics5514.js','textbook/part-1.js','textbook/part-2.js','textbook/part-3.js'])assert.deepEqual(fs.readFileSync(path.join(out,p)),fs.readFileSync(path.join(root,p)));
const acorn=require('acorn');for(const m of fs.readFileSync(path.join(out,'index.html'),'utf8').matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi))if(!m[1].includes('src='))acorn.parse(m[2],{ecmaVersion:'latest'});
console.log('Online launch build created; original sources unchanged, no offline worker or cloud sync.');
