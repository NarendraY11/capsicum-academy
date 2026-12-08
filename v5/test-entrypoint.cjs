const fs=require("fs"),assert=require("node:assert/strict"),vm=require("node:vm");const html=fs.readFileSync("index.html","utf8");const scripts=[...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)];assert.equal(scripts.filter(m=>!m[1].includes("src=")).length,2,"expected exactly two inline scripts");for(const m of scripts){if(!m[1].includes("src="))new vm.Script(m[2]);else{let src=m[1].match(/src="([^"]+)"/)?.[1];assert.ok(src&&fs.existsSync(src),src)}}for(const name of ["education","ledger","shell"]){let tag='<script src="./v5/'+name+'.js"></script>';assert.equal(html.split(tag).length,2);assert.ok(html.indexOf(tag)>html.indexOf('<script src="./ops38/reader.js">'))}assert.ok(html.trim().endsWith('<script src="./v5/shell.js"></script></body></html>'));console.log("HTML inline scripts parse and V5 modules load in correct document position");
const opSource=fs.readFileSync("ops38/production-beginner.js","utf8"),marker="/* V5.1.2: stage-gated operating programme.";
assert.ok(opSource.includes(marker));new vm.Script(opSource);
const ctx={window:{}};vm.runInNewContext(opSource.slice(opSource.indexOf(marker)),ctx);
const pace=ctx.window.CAP512_PACE,harvest=(id,date,zone,batch,gross,accepted)=>({id,date,zone,batch,kind:"harvest",detail:{type:"harvest",gross,accepted}});
const records=[harvest("1","2026-12-01","A","X",1000,850),harvest("2","2026-12-02","B","Y",500,450),harvest("3","2026-11-30","A","X",500,400),{kind:"harvest",id:"legacy",zone:"A",batch:"X",date:"2026-12-01",quantity:900}];
const p=pace(records,4046.86,50,10,"2026-12-01","2026-12-31","A","X");
assert.equal(p.count,1);assert.equal(p.accepted,850);assert.equal(p.packout,85);assert.equal(p.remaining,49150);assert.equal(p.required,4915);assert.equal(p.scenarios[0].remaining,29150);
assert.equal(pace(records,4046.86,50,0,"2026-12-01","2026-12-31","","").required,null);
assert.equal(pace(records,0,50,10,"2026-12-01","2026-12-31","",""),null);
assert.equal(pace(records,4046.86,50,10,"2026-02-30","2026-12-31","",""),null);
assert.equal(pace([...records,records[0]],4046.86,50,10,"2026-12-01","2026-12-31","",""),null);
assert.equal(pace([harvest("4","2026-12-01","A","X",100,120)],4046.86,50,10,"2026-12-01","2026-12-31","",""),null);
assert.equal(pace([],4046.86,50,10,"2026-12-01","2026-12-31","","").packout,null);
console.log("V5.1.2 pure pace checks passed: scoped date/zone/batch, legacy exclusion, invalid inputs, duplicates and zero weeks.");

const media513=fs.readFileSync("ops38/production-media.js","utf8"),mark513="/* Advanced visual clinic V5.1.3.";
assert.ok(media513.includes(mark513));new vm.Script(media513);
const ctx513={window:{}};vm.runInNewContext(media513.slice(media513.indexOf(mark513)),ctx513);
const d513=ctx513.window.CAP513_DATA,ids513=new Set(d513.profiles.map(p=>p[0])),extra513=new Set(Object.keys(d513.extra)),photo513=new Set(d513.photos.map(p=>p[0]));
const local513=new Set(Object.keys(JSON.parse(media513.slice(media513.indexOf("=")+1,media513.indexOf(";\n"))).photos));
assert.equal(ids513.size,16);assert.equal(photo513.size,7);assert.equal(d513.compare.length,6);
for(const p of d513.photos){assert.equal(p.length,8);assert.ok(p[2]&&p[3]&&p[4].startsWith("https://creativecommons.org/")&&p[5].startsWith("https://commons.wikimedia.org/wiki/File:")&&/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(p[6]));}
for(const p of d513.profiles){assert.equal(p.length,13);assert.ok(p.slice(4,10).every(Boolean));assert.ok(p[10].every(k=>local513.has(k)));assert.ok(p[11].every(k=>photo513.has(k)));assert.ok(p[12].every(i=>d513.sources[i]));}
for(const p of d513.compare)for(const k of [p[1],p[2]])assert.ok(photo513.has(k)||local513.has(k));
const roots513=Object.keys(d513.tree).filter(k=>d513.tree[k].label),seen513=new Set();
function traverse513(k,path){assert.ok(!path.includes(k),"cycle "+k);if(!d513.tree[k]){assert.ok(ids513.has(k)||extra513.has(k),"missing endpoint "+k);return}seen513.add(k);for(const o of d513.tree[k].options)traverse513(o[0],[...path,k])}
assert.equal(roots513.length,6);for(const k of roots513)traverse513(k,[]);assert.equal(seen513.size,Object.keys(d513.tree).length);
for(const x of Object.values(d513.extra))assert.ok(x[1].every(k=>ids513.has(k)));
console.log("V5.1.3 checks passed: photo credits, source references, comparison mappings and all symptom decision paths.");
