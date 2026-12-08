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
const ctx514={window:{}};vm.runInNewContext(lab514.slice(lab514.indexOf(mark514),lab514.indexOf("/* V5.1.5 Indian IPM evidence desk.")),ctx514);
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
assert.ok(ipm515.includes(mark515));new vm.Script(ipm515);const ctx515={window:{},URL};vm.runInNewContext(ipm515.slice(ipm515.indexOf(mark515),ipm515.indexOf("/* V5.1.7 university content:")),ctx515);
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

const research516=fs.readFileSync("ops38/production-beginner.js","utf8"),mark516="/* V5.1.6 international research:";
assert.ok(research516.includes(mark516));new vm.Script(research516);const ctx516={window:{}};vm.runInNewContext(research516.slice(research516.indexOf(mark516)),ctx516);
const m516=ctx516.window.CAP516_MATH,d516=ctx516.window.CAP516_DATA,n516=(a,b)=>assert.ok(Math.abs(a-b)<0.001,String(a)+" != "+String(b));
assert.equal(d516.countries.length,6);assert.equal(d516.sources.length,22);assert.equal(d516.benchmarks.length,8);assert.equal(d516.climate.length,12);assert.equal(d516.transfer.length,8);assert.equal(d516.trials.length,5);
assert.ok(d516.countries.every(r=>r[7].every(i=>d516.sources[i])));assert.ok(d516.benchmarks.every(r=>d516.sources[r[5]]));
const b516=m516.benchmark(10,4000,"gross",90);n516(b516.gross,40000);n516(b516.accepted,36000);n516(b516.acceptedDensity,9);
n516(m516.benchmark(10,4000,"accepted",90).accepted,40000);assert.equal(m516.benchmark(10,4000,"gross",0),null);
const c516=m516.climateMath(25,60,25,500,12);n516(c516.airVpd,1.26711);n516(c516.leafVpd,c516.airVpd);n516(c516.dli,21.6);assert.equal(m516.climateMath(25,101,null,500,12),null);assert.ok(m516.climateMath(25,100,20,500,12).leafVpd<0);
const e516=m516.economics(1000,9,10,50,10000,100000,5);n516(e516.extraKg,1000);n516(e516.cash,40000);n516(e516.net,20000);n516(e516.breakEvenKg,600);n516(e516.payback,2.5);
assert.equal(m516.economics(1000,9,10,0,10000,100000,5).breakEvenKg,null);assert.equal(m516.economics(1000,10,9,50,10000,100000,5).payback,null);
const rows516=Array.from({length:4},()=>({ag:100,aa:90,aw:300,bg:120,ba:100,bw:350}));
const x516=m516.trialMath(10,rows516);n516(x516.a,9);n516(x516.b,10);n516(x516.mean,1);assert.equal(x516.positive,4);n516(x516.bWater,3.5);assert.equal(m516.trialMath(10,rows516.slice(0,3)),null);assert.equal(m516.trialMath(10,[{...rows516[0],aa:101},...rows516.slice(1)]),null);
const r516={id:"T",name:"TEST",scope:"TEST scope",cultivar:"TEST",control:"A protocol",treatment:"B protocol",stop:"Stop",units:"Independent units",start:"2026-12-08",end:"2026-12-08",area:10,independent:true,layout:["AB","BA","AB","AB"],results:null,notes:""};
assert.ok(m516.validRecords([r516]));assert.equal(m516.validRecords([r516,r516]),false);assert.equal(m516.validRecord({...r516,independent:false}),false);assert.equal(m516.validRecord({...r516,end:"2026-02-30"}),false);assert.ok(m516.validRecord({...r516,results:rows516,notes:"Actual observations"}));
console.log("V5.1.6 research checks passed: evidence links, yield basis, VPD/DLI, partial budget, paired blocks and record schema.");

const uni517=fs.readFileSync("v5/education.js","utf8"),mark517="/* V5.1.7 university content:";
assert.ok(uni517.includes(mark517));new vm.Script(uni517);
const ctx517={};ctx517.window=ctx517;vm.createContext(ctx517);
for(const file of ["textbook/part-1.js","textbook/part-2.js","textbook/part-3.js","study33/hindi-1.js","study33/hindi-2.js","study32/exams.js","study32/glossary.js"])vm.runInContext(fs.readFileSync(file,"utf8"),ctx517);
vm.runInContext(uni517.slice(uni517.indexOf(mark517)),ctx517);
const d517=ctx517.CAP517_DATA,m517=ctx517.CAP517_MATH;
assert.equal(d517.chapters.length,64);assert.equal(new Set(d517.chapters.map(c=>c.id)).size,64);assert.equal(new Set(d517.chapters.map(c=>c.level)).size,4);assert.equal(d517.gloss.length,97);
const qs517=d517.chapters.flatMap(c=>c.questions);assert.equal(qs517.length,188);assert.equal(qs517.filter(q=>q.kind==="bi").length,68);assert.equal(qs517.filter(q=>q.kind==="en").length,120);assert.equal(new Set(qs517.map(q=>q.id)).size,188);
for(const c of d517.chapters){assert.ok(c.en.length>=5&&c.hi.length>=4&&c.hi.every(t=>/[\u0900-\u097F]/.test(t)));assert.ok(c.assignment.every(Boolean));assert.ok(c.sources.length&&c.sources.every(s=>ctx517.CAP517_CONTENT.sources[s]));assert.ok(c.questions.some(q=>q.kind==="bi"));for(const q of c.questions){assert.equal(q.options.length,4);assert.equal(new Set(q.options.map(x=>x[0])).size,4);assert.ok(q.prompt[0]&&q.why[0]);if(q.kind==="bi"){assert.ok(q.prompt[1]&&q.why[1]&&q.options.every(o=>o[1]));assert.equal(new Set(q.options.map(x=>x[1])).size,4);}}}
const first517=d517.chapters[0];assert.equal(m517.score(first517,"bi",[0]).correct,1);assert.equal(m517.score(first517,"bi",[1]).missed.length,1);assert.equal(m517.score(first517,"en",[0,1,0]).correct,2);assert.equal(m517.score(first517,"bi",[]),null);assert.equal(m517.score(first517,"bi",[null]),null);assert.equal(m517.score(first517,"bi",[4]),null);
const u517={"0-0":{read:true,note:"TEST practice",attempts:[{at:"2026-12-08T01:00:00.000Z",mode:"bi",answers:[1]}]}};
assert.ok(m517.validStore(u517));assert.equal(m517.metrics(u517).read,1);assert.equal(m517.metrics(u517).practical,1);assert.equal(m517.metrics(u517).assessed,1);assert.equal(m517.metrics(u517).missed,1);assert.equal(m517.metrics(u517).mastered,0);
assert.equal(m517.validStore({...u517,"bad":u517["0-0"]}),false);assert.equal(m517.validStore({"0-0":{...u517["0-0"],attempts:[{...u517["0-0"].attempts[0],answers:[5]}]}}),false);
console.log("V5.1.7 university checks passed: 64 chapters, 68 bilingual + 120 retained English MCQs, four options, sources, glossary, scoring and record schema.");

const ins519=ctx.window.CAP512_VALID_RECORDS,k519=JSON.stringify(["2026-12-05","TEST zone",0]),rec519={checks:[true,false,false,false,true],note:"Evidence",savedAt:"2026-12-05T05:00:00.000Z"};
assert.equal(ins519({[k519]:rec519}),true);
assert.equal(ins519({[k519]:{...rec519,note:""}}),false);
assert.equal(ins519({[k519]:{...rec519,checks:[true]}}),false);
assert.equal(ins519({["malformed"]:rec519}),false);
assert.equal(m514.water(null),null);assert.equal(m514.hydraulic(1,2,30,1,20,Number.MIN_VALUE),null);assert.equal(m514.mass(1,50,Number.MIN_VALUE,"element",0,0),null);
for(const [ec,expected] of [[.69,"No restriction indicated"],[.7,"Slight to moderate restriction indicated"],[3,"Slight to moderate restriction indicated"],[3.01,"Severe restriction indicated"]])assert.equal(m514.water({...w514,ec}).salinity,expected);
for(const [sar,threshold,severe] of [[1,.7,.2],[4,1.2,.3],[8,1.9,.5],[15,2.9,1.3],[30,5,2.9]]){const water={...w514,na:sar*Math.sqrt(2)*22.9898};assert.equal(m514.water({...water,ec:threshold+.001}).inf,"No restriction indicated");assert.equal(m514.water({...water,ec:threshold}).inf,"Slight to moderate restriction indicated");assert.equal(m514.water({...water,ec:severe-.001}).inf,"Severe restriction indicated")}
const shell519=fs.readFileSync("v5/shell.js","utf8"),sw519=fs.readFileSync("sw.js","utf8");new vm.Script(shell519);new vm.Script(sw519);assert.ok(!sw519.includes("self.skipWaiting()"));assert.match(sw519,/cache:'reload'/);assert.match(sw519,/cache.match\(key\)/);
const urls519=JSON.parse(sw519.match(/const ASSETS=(\[[^\]]+\])/)[1].replaceAll("'","\""));assert.equal(new Set(urls519).size,urls519.length);for(const url of urls519)assert.ok(fs.existsSync(url),url);for(const m of html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="(\.\/[^"]+)"/g))assert.ok(urls519.includes(m[1]),"Asset not cached "+m[1]);
console.log("V5.1.9 checks passed: inspection schema, extreme finite-output guards, FAO table boundary cases, versioned cache completeness and JavaScript syntax.");

const fin521=fs.readFileSync("v5/ledger.js","utf8"),mark521="/* V5.2.1 source-linked farm finance model";
assert.ok(fin521.includes(mark521));new vm.Script(fin521);const ctx521={window:{}};vm.runInNewContext(fin521.slice(fin521.indexOf(mark521),fin521.indexOf("/* V5.2.2 engineering planning")),ctx521);
const m521=ctx521.window.CAP521_FINANCE,near521=(a,b)=>assert.ok(Math.abs(a-b)<0.001,a+" != "+b);
const x521={...m521.defaults,area:4046.8564224,gross:40,recovery:90,price:50,variable:5,loan:120000,rate:0,term:12,grace:0,equity:0,eligible:100000,subRate:50,subMonth:8,subMode:"cash",lag:1,harvestMonths:8};
const y521=m521.calc(x521);assert.ok(y521);near521(y521.accepted,36000);near521(y521.revenue,1800000);near521(y521.varCost,180000);near521(y521.subsidy,50000);near521(y521.debt,120000);near521(y521.loans[11].balance,0);near521(y521.months.reduce((s,m)=>s+m.receipt,0),y521.revenue);near521(y521.months.reduce((s,m)=>s+m.grant,0),50000);near521(y521.months.reduce((s,m)=>s+m.setup+m.ongoing+m.variable,0),y521.operating);near521(y521.months[11].closing,y521.yearEnd);
assert.ok(y521.extraFunding>0);assert.ok(y521.receivables>0);near521(y521.be,(y521.fixed+y521.alloc+y521.interest)/45);
const l521=m521.loanSchedule(120000,12,12,3);near521(l521[0].interest,1200);near521(l521[2].principal,0);near521(l521.reduce((s,m)=>s+m.principal,0),120000);near521(l521[11].balance,0);near521(l521[3].payment,l521[4].payment);
const v521=m521.variants(x521);assert.equal(v521.a.length,4);assert.equal(v521.sens.length,4);assert.equal(v521.sens[0].length,3);assert.equal(v521.sub[0].grant,0);assert.equal(v521.sub[1].grant,50000);assert.equal(v521.sub[2].grant,0);
assert.equal(m521.calc({...x521,price:0,priceLow:0}).be,null);assert.equal(m521.calc({...x521,gross:0}).breakEvenPrice,null);assert.equal(m521.calc({...x521,harvestStart:12,harvestMonths:2}),null);assert.equal(m521.calc({...x521,loan:1e10}),null);assert.equal(m521.calc({...x521,eligible:1e10}),null);assert.equal(m521.calc({...x521,grace:12}),null);assert.equal(m521.calc({...x521,price:NaN}),null);assert.equal(m521.calc({...x521,subMonth:120}).months.reduce((s,m)=>s+m.grant,0),0);
console.log("V5.2.1 finance checks passed: yield recovery, revenue/cost reconciliation, loan amortization, lagged receipts, cash funding, subsidy cases, sensitivity and bounds.");

const eng522=fs.readFileSync("v5/ledger.js","utf8"),ctx522={window:{}};new vm.Script(eng522);vm.runInNewContext(eng522.slice(eng522.indexOf("/* V5.2.2 engineering planning"),eng522.indexOf("/* V5.2.3 Government subsidy assistant")),ctx522);const m522=ctx522.window.CAP522,x522={...m522.defs,width:20,length:30,plotW:30,plotL:40,setback:5,side:1,end:2,bed:1,path:.5,spacing:.5,rows:2,spans:2,bays:6,eave:4,rise:2,zones:3,laterals:2,emitterSpacing:.5,emitterFlow:2,pulse:30};
assert.ok(m522.valid(x522));const g522=m522.geometry(x522),i522=m522.irrigation(x522);assert.equal(g522.area,600);assert.equal(g522.bedCount,12);assert.equal(g522.plants,1248);assert.equal(g522.gridNodes,21);assert.equal(i522.emitters,1248);assert.equal(i522.worst,416);assert.ok(Math.abs(i522.flow-.832)<1e-6);assert.equal(i522.litres,1248);assert.equal(i522.cycleMin,90);assert.equal(m522.climate(x522).pad,29);assert.equal(m522.layout({...x522,width:21}),null);assert.equal(m522.irrigation({...x522,zones:13}),null);assert.equal(m522.climate({...x522,wet:39}),null);assert.equal(m522.quote(x522,"a"),null);const q522={...x522,quoteA:"TEST vendor 2026-12-08",aComparable:true,aStructure:100,aSite:20,aIrrigation:30,aUtility:40,aSupport:50};assert.equal(m522.quote(q522,"a").total,240);assert.equal(m522.quote({...q522,aSite:0},"a"),null);assert.equal(m522.geometry({...x522,system:"Insect-proof net house"}).film,null);console.log("V5.2.2 engineering layout, quantities, flow, climate, quote scope and invalid input checks passed.");

const sub523=fs.readFileSync("v5/ledger.js","utf8"),ctx523={window:{}};new vm.Script(sub523);vm.runInNewContext(sub523.slice(sub523.indexOf("/* V5.2.3 Government subsidy assistant"),sub523.indexOf("/* V5.2.4 market intelligence")),ctx523);const m523=ctx523.window.CAP523,x523={...m523.defs,area:1000,actual:1300000,cultivation:200000};assert.ok(m523.valid(x523));assert.equal(m523.reference(x523).structure,525000);assert.equal(m523.reference(x523).crop,75000);assert.equal(m523.reference({...x523,area:500}).norm,1200);assert.equal(m523.reference({...x523,area:1008}).norm,1050);assert.equal(m523.reference({...x523,area:1009}).norm,1000);assert.equal(m523.reference({...x523,area:2501}).structure,null);assert.equal(m523.reference({...x523,priorArea:3500}).structure,null);assert.equal(m523.reference({...x523,route:"nhb"}).structure,null);assert.equal(m523.scenario(x523),null);const y523={...x523,norm:1050,approvedBase:1000000,rate:50,ceiling:400000,authority:"TEST written evidence"};assert.equal(m523.scenario(y523).amount,400000);assert.equal(m523.scenario({...y523,area:4001}),null);assert.equal(m523.scenario({...y523,route:"nhb",area:4000,rate:50}),null);assert.equal(m523.scenario({...y523,route:"nhb",area:4000,rate:35}).mode,"held");assert.equal(m523.valid({...x523,docs:["bad"]}),false);assert.equal(m523.valid({...x523,events:[{id:"x",date:"2026-02-30",stage:"Enquiry",evidence:"test"}]}),false);const d523={...m521.defaults,area:1000};const comp523=m523.compare(y523,d523,m521);assert.ok(comp523);assert.equal(comp523.zero.subsidy,0);assert.equal(comp523.hyp.subsidy,400000);assert.equal(m523.compare({...y523,area:999},d523,m521),null);console.log("V5.2.3 subsidy checks passed: historical bands, area caps, documented scenarios, held assistance, DPR reconciliation and record schema.");

const mk524=fs.readFileSync("v5/ledger.js","utf8"),ctx524={window:{}};new vm.Script(mk524);vm.runInNewContext(mk524.slice(mk524.indexOf("/* V5.2.4 market intelligence"),mk524.indexOf("/* V5.2.5 local agricultural CRM")),ctx524);const m524=ctx524.window.CAP524,r524={id:"test",date:"2026-12-01",region:"Kanpur",market:"Fixture",colour:"red",variety:"Fixture",grade:"A",kind:"buyer-quote",source:"TEST only",price:80,arrivals:null};
assert.ok(m524.validRows([r524]));assert.equal(m524.validRow({...r524,arrivals:100}),false);assert.equal(m524.validRows([r524,{...r524,id:"other"}]),false);assert.equal(m524.mergeRows([r524],[{...r524,id:"dup"}]).duplicates,1);assert.equal(m524.mergeRows([r524],[{...r524,id:"conflict",price:100}]).conflicts,1);
const a524=[r524,{...r524,id:"two",date:"2026-12-02",price:100},{...r524,id:"green",colour:"green",price:10}],t524=m524.trend(a524,m524.seriesKey(r524));assert.equal(t524.rows.length,2);assert.equal(t524.median,90);assert.equal(t524.monthly[0].arrivals,null);assert.equal(t524.season[11].median,null);assert.equal(m524.validRow({...r524,date:"2026-02-30"}),false);
const x524={kg:1000,recovery:90,price:80,salvage:0,fee:5,pack:2,freight:5000,other:1000,lag:1},l524=m524.logistics(x524);assert.equal(l524.accepted,900);assert.equal(l524.sales,72000);assert.equal(l524.cost,11600);assert.equal(l524.net,60400);assert.equal(l524.perDispatched,60.4);assert.equal(m524.logistics({...x524,recovery:0}).perAccepted,null);assert.ok(m524.compare(x524,m521.defaults,m521));assert.equal(m524.compare({...x524,salvage:10},m521.defaults,m521),null);
const f524=m524.fromFeed([{state:"Delhi",district:"Delhi",market:"Fixture",variety:"Capsicum",grade:"Medium",arrival_date:"2026-12-01",modal_price:"4000"}],"Delhi NCR",()=>"feed");assert.equal(f524[0].price,40);assert.equal(f524[0].colour,"unspecified");assert.equal(f524[0].arrivals,null);assert.equal(m524.ledger([{id:"i",detail:{type:"sale",kg:10,price:50}},{detail:{type:"payment",invoiceId:"i",amount:400}}]).receivable,100);
console.log("V5.2.4 checks passed: provenance, duplicate/conflict rejection, homogeneous series, seasonal coverage, shipment economics, DPR and actual receipt accounting.");

const cr525=fs.readFileSync("v5/ledger.js","utf8"),ctx525={window:{}};new vm.Script(cr525);vm.runInNewContext(cr525.slice(cr525.indexOf("/* V5.2.5 local agricultural CRM")),ctx525);const m525=ctx525.window.CAP525,p525={id:"p",name:"TEST buyer",role:"buyer",region:"Kanpur",channel:"wholesaler",source:"TEST source",contact:"",date:"2026-12-01",ledgerCode:"test-code"},q525={id:"q",partyId:"p",date:"2026-12-01",until:"2026-12-31",kind:"written",scope:"red grade",terms:"test",evidence:"test",colour:"red",price:80,weekly:500,days:30,total:null},ev525={id:"e",partyId:"p",date:"2026-12-02",stage:"qualified",note:"test",follow:"2026-12-03",checks:m525.checks};
const x525={parties:[p525],quotes:[q525],events:[ev525]};assert.ok(m525.valid(x525));assert.equal(m525.status(x525,"p","2026-12-08").weekly,500);assert.ok(m525.status(x525,"p","2026-12-08").due);assert.equal(m525.status(x525,"p","2027-01-01").weekly,null);assert.equal(m525.valid({...x525,events:[{...ev525,checks:[]}]}),false);assert.equal(m525.valid({...x525,parties:[p525,{...p525,id:"p2"}]}),false);assert.equal(m525.valid({...x525,quotes:[{...q525,partyId:"bad"}]}),false);assert.equal(m525.status({...x525,quotes:[{...q525,kind:"reported"}]},"p","2026-12-08").weekly,null);assert.ok(m525.dprCompare(q525,m521.defaults,m521,5));assert.equal(m525.dprCompare({...q525,kind:"reported"},m521.defaults,m521,5),null);
const f525=m525.ledger(x525,"p",[{id:"i",detail:{type:"sale",buyer:"test-code",kg:10,price:50}},{id:"j",detail:{type:"sale",buyer:"other",kg:20,price:90}},{detail:{type:"payment",invoiceId:"i",amount:300}}],m524);assert.equal(f525.invoice,500);assert.equal(f525.receivable,200);assert.equal(m525.marketMatches(x525,"p",[{...r524,market:"test-code"}]).length,1);assert.ok(m525.valid({parties:[{...p525,role:"supplier",channel:"polyhouse"}],quotes:[{...q525,colour:"",price:null,weekly:null,days:null,total:10000}],events:[]}));console.log("V5.2.5 CRM checks passed: contact uniqueness, quote scope and expiry, evidence qualification, follow-ups, DPR and exact ledger links.");
