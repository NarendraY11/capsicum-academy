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

const lab514=fs.readFileSync("v5/education.js","utf8"),mark514="/* V5.1.4 laboratory workspace:";
assert.ok(lab514.includes(mark514));new vm.Script(lab514);
const ctx514={window:{}};vm.runInNewContext(lab514.slice(lab514.indexOf(mark514)),ctx514);
const m514=ctx514.window.CAP514_MATH,near514=(a,b)=>assert.ok(Math.abs(a-b)<0.001,String(a)+" != "+String(b));
const w514={ph:7.5,ec:1,na:45.9796,ca:40.078,mg:24.305,alk:150,basis:"caco3",hco:183.0504,co:0};
const x514=m514.water(w514);near514(x514.sar,Math.sqrt(2));near514(x514.alkMeq,3);near514(x514.rsc,-1);near514(x514.hardness,200);
assert.equal(x514.inf,"No restriction indicated");assert.equal(x514.salinity,"Slight to moderate restriction indicated");
assert.equal(m514.water({...w514,ec:0.1}).inf,"Severe restriction indicated");assert.equal(m514.water({...w514,ca:0,mg:0}).sar,null);
assert.equal(m514.water({...w514,na:-1}),null);assert.equal(m514.water({...w514,ph:15}),null);
near514(m514.water({...w514,alk:183.0504,basis:"hco3"}).alkCaCO3,150);
assert.equal(m514.water({...w514,hco:null}).rsc,null);
assert.equal(m514.soil(1.5,"ece").reference,100);assert.equal(m514.soil(2.5,"ece").reference,86);assert.equal(m514.soil(2.5,"1:2").reference,null);assert.equal(m514.soil(20,"ece").reference,0);assert.equal(m514.soil(2,"ece",15),null);
const h514=m514.hydraulic(4000,2,30,2000,20,60);near514(h514.flow,8);near514(h514.volume,4000);near514(h514.mm,2);near514(h514.kw,0.7264);assert.equal(m514.hydraulic(4000,2,30,2000,20,0),null);
const b514=m514.mass(1,50,1000,"p2o5",10,250);near514(b514.elementKg,0.2182);near514(b514.total,228.2);near514(b514.delta,21.8);
near514(m514.mass(1,50,1000,"k2o",0,0).added,415.05);assert.equal(m514.mass(1,50,0,"element",0,0),null);
near514(m514.injector(100,20,100,"element"),200);assert.equal(m514.injector(100,20,0,"element"),null);
assert.match(m514.compat("ca","phosphate"),/precipitation/);assert.match(m514.compat("sulfate","ca"),/precipitation/);assert.match(m514.compat("other","other"),/Not established safe/);
const rec514={date:"2026-12-01",scope:"Zone A",method:"Lab / test",note:"TEST evidence",kind:"water",values:w514};assert.ok(ctx514.window.CAP514_VALID_RECORDS([rec514]));assert.equal(ctx514.window.CAP514_VALID_RECORDS([{...rec514,date:"2026-02-30"}]),false);assert.equal(ctx514.window.CAP514_VALID_RECORDS([{...rec514,values:{...w514,ec:-1}}]),false);
console.log("V5.1.4 lab checks passed: SAR, RSC, alkalinity, ECe methods, hydraulics, nutrient mass, stock dilution, compatibility and observation validation.");

const ipm515=fs.readFileSync("v5/education.js","utf8"),mark515="/* V5.1.5 Indian IPM evidence desk.";
assert.ok(ipm515.includes(mark515));new vm.Script(ipm515);const ctx515={window:{},URL};vm.runInNewContext(ipm515.slice(ipm515.indexOf(mark515)),ctx515);
const m515=ctx515.window.CAP515_MATH,d515=ctx515.window.CAP515_DATA;
assert.equal(d515.evidence.length,3);assert.equal(d515.enemies.length,8);assert.equal(d515.groups.length,7);assert.ok(d515.evidence.every(r=>r.refs.every(i=>d515.sources[i])));
const l515={id:"L",product:"TEST PRODUCT",formulation:"TEST formulation",reg:"TEST certificate",crop:"capsicum",target:"TEST target/method",setting:"TEST protected setting",reviewer:"TEST reviewer",reviewDate:"2026-12-01",label:"https://example.com/label",authority:"https://example.com/authority",phi:3,rei:24,checks:Array(8).fill(true)};
const a515={id:"A",zone:"A",batch:"B",product:l515.product,labelId:"L",at:"2026-12-02T08:30",actual:"TEST application record",operator:"TEST",scopeConfirmed:true,groups:["IRAC 28"],note:""};
const b515={...a515,id:"B",at:"2026-12-03T09:30"};
const s515={labels:[l515],sprays:[a515,b515]};
assert.equal(m515.valid(s515),true);assert.equal(m515.review(l515,"2026-12-02"),true);assert.equal(m515.review({...l515,crop:"Chilli"},"2026-12-02"),false);assert.equal(m515.review({...l515,phi:null},"2026-12-02"),false);assert.equal(m515.review({...l515,checks:Array(8).fill(false)},"2026-12-02"),false);
assert.equal(m515.review({...l515,reviewDate:"2026-12-04"},"2026-12-02"),false);assert.equal(m515.labelValid({...l515,label:"javascript:alert(1)"}),false);assert.equal(m515.dateOK("2026-02-30"),false);assert.equal(m515.tsOK("2026-12-02T24:01"),false);
const g515=m515.interval(s515,"A","B","2026-12-04T08:30",true);assert.equal(g515.harvest,Date.parse("2026-12-06T09:30+05:30"));assert.equal(g515.entry,Date.parse("2026-12-04T09:30+05:30"));assert.equal(g515.harvestPending,true);assert.equal(g515.entryPending,true);
assert.equal(m515.interval(s515,"A","B","2026-12-06T09:30",true).harvestPending,false);assert.equal(m515.interval(s515,"A","B","2026-12-06T09:30",false).blocked,true);assert.equal(m515.interval(s515,"OTHER","B","2026-12-06T09:30",true).blocked,true);assert.equal(m515.interval(s515,"A","B","2026-12-02T09:30",true).blocked,true);
assert.equal(m515.interval({labels:[l515],sprays:[{...a515,labelId:""}]},"A","B","2026-12-08T10:00",true).blocked,true);assert.equal(m515.interval({labels:[l515],sprays:[{...a515,scopeConfirmed:false}]},"A","B","2026-12-08T10:00",true).blocked,true);
assert.equal(m515.valid({labels:[l515],sprays:[{...a515,product:"DIFFERENT"}]}),false);assert.equal(m515.valid({labels:[l515],sprays:[a515,a515]}),false);
assert.equal(m515.repeated(["IRAC 28","FRAC 9"],["IRAC 28"]).join(","),"IRAC 28");
console.log("V5.1.5 checks passed: evidence metadata, crop and scope checks, IST PHI/REI latest interval, missing evidence, duplicate rejection and resistance review.");
