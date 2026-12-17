'use strict';
const {execFileSync}=require('node:child_process');
const path=require('node:path');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const overlay=require('./curriculum-overlay.json');
const pkg=path.resolve(process.argv[2]||'release-online/public');
const report=JSON.parse(execFileSync(process.execPath,[path.join(__dirname,'audit-curriculum.cjs'),pkg],{encoding:'utf8',maxBuffer:8*1024*1024}));
const expectedPaths=['beginner','grower','science','diagnostics','business','independent','seasonal'];
const expectedSteps={
 beginner:['0-0','0-4','0-1','0-2'], grower:['1-2','1-3','3-1','3-4','5-4','10-0'],
 science:['0-1','0-2','4-2','12-0','12-1'], diagnostics:['8-3','6-0','7-4'], business:['0-4','10-2','10-3'],
 independent:['0-2','12-0','12-1'], seasonal:['3-4','4-4','5-4','10-0','11-0']
};
const paired=(obj,label)=>{
 assert.ok(obj&&Object.getPrototypeOf(obj)===Object.prototype,label+' must be a pair');
 assert.deepEqual(Object.keys(obj).sort(),['en','hi'],label);
 for(const key of ['en','hi']){
  assert.equal(typeof obj[key],'string',label);
  assert.ok(obj[key].trim()===obj[key]&&obj[key].length>=3&&obj[key].length<=320,label+' language bounds');
  assert.ok(!/[<>\u0000-\u001f\u007f]/u.test(obj[key]),label+' plain text only');
 }
 assert.ok(/[a-z]/i.test(obj.en)&&!/\p{Script=Devanagari}/u.test(obj.en),label+' English');
 assert.ok(/\p{Script=Devanagari}/u.test(obj.hi),label+' Hindi');
};
assert.equal(overlay.version,1);
assert.deepEqual(Object.keys(overlay).sort(),['guidance','paths','version']);
assert.deepEqual(overlay.paths.map(p=>p.id),expectedPaths);
const catalogue=new Map(report.rows.map(r=>[r.review_key,r]));
const priorEdgeSet=new Set(report.graph.edges.map(e=>e.prerequisite+'|'+e.dependent));
const byScope=report.summary.access;
assert.deepEqual(byScope,{'exact:anchor':343,'exact:missionAnchor':12,'exact:nativeChapter':147,'fallback:collection':40,'fallback:view':24,'parent:anchor':20,'parent:missionAnchor':12});
assert.equal(report.summary.indexedTopics,598);
assert.equal(report.summary.universityChapters,64);
assert.equal(report.summary.universityQuestionIds,188);
assert.equal(report.summary.universityBilingualQuestions,68);
assert.equal(report.summary.universityEnglishOnlyQuestions,120);
assert.equal(report.companionInventories.fruitQuality.listedTopics,0);
assert.equal(report.companionInventories.fruitQuality.chapters,15);
assert.equal(report.companionInventories.fruitQuality.mountedPanels,1);
assert.equal(report.companionInventories.fruitQuality.mountedVia,'CAP550_VALIDATION');
assert.equal(report.companionInventories.fruitQuality.referenceEntry,'capLearnFruitQuality');
assert.equal(report.graph.cycleDetected,false);
assert.deepEqual(report.graph.isolated,[]);
assert.deepEqual(report.graph.validatedCounts,{records:598,dependencies:1260,pathways:2});
const immutable={
 "CAP517_DATA":"5d2ce66fd717440a1bcf101b4f2135586d428effe92b881e993aa26d76366ac3",
 "CAP517_CONTENT":"023c6d48dc6e478e03e5b14c4273aa08adf9073528002f007eeb4e20b0f26d51",
 "CAP542_PHYSIOLOGY":"d051b35d5e300ed4ee407291516b380dcb356d2b112529020b20390c649c0d28",
 "CAP543_GENETICS":"54d0315e37a58ce449048ac819a7247864440961b5b6c35fe5a50044adc92757",
 "CAP544_NURSERY":"98ab14b274da5bae7059a425fe4841501c3f556c9ad49cb41c81394490c94794",
 "CAP545_SOIL":"b1e806aa7147bb40645b20ff6c25eddda965701afb5265909aab4ceb36418ff6",
 "CAP546_WATER":"e9e1806ec9cbb1d17543f7073d057d66ea0d7ab00c1e05ef37d1824f982cfaae",
 "CAP547_NUTRITION":"b9f04568bf604116094171ca50b0fe15037f5847729c24b8bd63d932761adab4",
 "CAP548_CLIMATE":"37fcefe58deac2890fd73a52378661897ad0eae13e1c75a046edb9db365d751a",
 "CAP5481_NVPH":"dd29571780dd77fd081fd9f44a7193851d5477ae027bc13b8c235020ff735a31",
 "CAP549_IPM":"3cef297447d3e1f927023df00192387a0352895fdbe13c430057efe4f5099eef"
};
assert.deepEqual(report.canonicalPayloadHashes,immutable,'Canonical bilingual content/assessment/supplement data must remain unchanged');
const immutableDefinitions={
 'v5/ux/ui-data.js':'2930d8ad9ec007667a866f1f09e4199281b5e2a84afcd4a6c957455b1cee0390',
 'v5/ux/curriculum.json':'0e1113ab31df151b7d266b306e3e60ae920ef2434a4bc03344fe47ce4aea338d',
 'v5/ux/integration.js':'a0495406234b591ff73449c38d5414c77f3b1d29cdab5e84a6abf24a5fc29920',
 'v5/ux/workspaces.js':'603a6526b513730d4423b9a0b12499f8083e0e3936bcf8d5cda681436bab855a',
 'v5/ux/route-resolver.js':'893d083f5169cd21e2c8a9ba61f42b9f6e37e85c8bdf840f495426245b7007a9',
 'v5/quality5515.js':'b0cd57ac942431385fc15b2d2895460a1791dcb883983914ac4bb012ed4e1dba'
};
assert.deepEqual(report.publicDefinitionHashes,immutableDefinitions,'Exact C5 catalogue/router/subject assets changed');
const u=f=>require(path.join(pkg,'v5/ux',f));
const create=u('route-resolver.js');
const workspace=u('workspaces.js');
const native=report.rows.filter(r=>r.access.kind==='nativeChapter');
const router=workspace.routeController(report.routeRegistry,create,native.map(r=>r.access.chapterId));
const everyLocale=['en','hi'];
for(const row of native)for(const locale of everyLocale){
 const q=router.chapter(row.access.chapterId,locale);
 assert.ok(q.ok);const decoded=router.decode(q.query);
 assert.equal(decoded.kind,'chapter');assert.equal(decoded.item,row.access.chapterId);assert.equal(decoded.lang,locale);
}
assert.ok(!router.chapter('CAP5515:01','en').ok);
assert.ok(!router.chapter('sink','hi').ok);
const guaranteed=new Set();
let checkedDestinations=0;
for(const p of overlay.paths){
 assert.deepEqual(Object.keys(p).sort(),['id','steps','summary','title']);
 paired(p.title,p.id+' title');paired(p.summary,p.id+' summary');
 assert.deepEqual(p.steps.map(s=>s.id),expectedSteps[p.id]);
 for(const [n,s] of p.steps.entries()){
  assert.deepEqual(Object.keys(s).sort(),p.id==='beginner'&&n===3?['id','optional','purpose','title']:['id','purpose','title']);
  if(p.id==='beginner'&&n===3)assert.equal(s.optional,true);
  paired(s.title,p.id+' '+s.id+' title');paired(s.purpose,p.id+' '+s.id+' purpose');
  const prior=catalogue.get(s.id);
  assert.equal(prior?.access.kind,'nativeChapter',s.id+' must have a verified exact canonical reader');
  assert.equal(prior?.recordMapping.chapterId,s.id);
  assert.equal(prior?.recordMapping.kind,'graded university');
  guaranteed.add(s.id);
  for(const l of everyLocale){
   const q=router.chapter(s.id,l);const parsed=router.decode(q.query);
   assert.equal(parsed.intent.entry,'AUX01');assert.equal(parsed.item,s.id);assert.equal(parsed.lang,l);
   checkedDestinations++;
  }
 }
}
assert.equal(checkedDestinations,58);
const incoming=new Map([...guaranteed].map(id=>[id,0]));
const next=new Map([...guaranteed].map(id=>[id,[]]));
const uniq=new Set();
for(const e of overlay.guidance){
 assert.deepEqual(Object.keys(e).sort(),['after','before','why']);
 const {before,after}=e,k=before+'|'+after;
 assert.ok(before!==after&&guaranteed.has(before)&&guaranteed.has(after));
 assert.ok(!uniq.has(k)&&priorEdgeSet.has(k),'Not an audited prior recommendation: '+k);
 uniq.add(k);incoming.set(after,incoming.get(after)+1);next.get(before).push(after);
 paired(e.why,k+' rationale');
}
const order=[...incoming].filter(([,n])=>n===0).map(([id])=>id);
for(let i=0;i<order.length;i++)for(const v of next.get(order[i])){
 const n=incoming.get(v)-1;incoming.set(v,n);if(n===0)order.push(v);
}
assert.equal(order.length,guaranteed.size,'Curated guidance cycle');
// Catalog source stays independent from UI state and optional guidance never becomes a gate.
assert.equal(report.graph.pilot[3].optional,true);
assert.ok(report.graph.pilot.slice(0,3).every(s=>s.optional===false));
if(process.argv[3])fs.writeFileSync(process.argv[3],JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({status:'PASS',baseline:report.productionBaseline,indexed:report.summary.indexedTopics,exact:502,fallback:96,nativeLocalesChecked:native.length*everyLocale.length,paths:overlay.paths.length,curatedStepLocaleChecks:checkedDestinations,optionalGuidance:uniq.size,canonicalPayloads:Object.keys(immutable).length,outOfCatalogueFruitQuality:report.companionInventories.fruitQuality.chapters},null,2));
