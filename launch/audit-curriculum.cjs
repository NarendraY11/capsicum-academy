'use strict';
// Read shipped public definitions only. No server, user-state globals, browser storage, fetches or writer calls.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||'.'), read=f=>fs.readFileSync(path.join(root,f),'utf8'), sha=s=>require('node:crypto').createHash('sha256').update(s).digest('hex');
const x={esc:s=>String(s??'')};x.window=x;vm.createContext(x);
const origin={};
const files=['textbook/part-1.js','textbook/part-2.js','textbook/part-3.js','study33/hindi-1.js','study33/hindi-2.js','study32/exams.js','study32/glossary.js','study32/mastery.js','study33/materials.js','study33/drills.js','integration35/catalog.js','ops38/core.js','ops38/chapters.js','v5/education.js','v5/flowering5410.js','v5/canopy5411.js','v5/yield5412.js','v5/postharvest5413.js','v5/cycle5414.js','v5/validation550.js','v5/entomology5512.js','v5/entomology55121.js','v5/stress5513.js','v5/genetics5514.js','v5/quality5515.js','v5/ux/ui-data.js'];
for(const f of files){const before=new Set(Object.keys(x));vm.runInContext(read(f),x,{timeout:1000,filename:f});for(const k of Object.keys(x).filter(k=>!before.has(k)))origin[k]=f}
const p=f=>require(path.join(root,'v5/ux',f));
const i=p('integration.js'),w=p('workspaces.js'),s=p('workbenches.js'),j=x.CAP56_UI_DATA;
const native=w.publicChapters(x), exact=i.publicTargets(j.curriculum.records,x);
const routes=w.routeController(j.routes,p('route-resolver.js'),[...native.keys()],i.anchorRegistry(j.routes,exact));
const index=new Map(s.buildIndex({records:j.curriculum.records,entries:native,source:x,exactTargets:exact}).filter(a=>a.kind==='Learning').map(a=>[a.id,a]));
const by=new Map(j.curriculum.records.map(r=>[r.review_key,r]));
assert.equal(by.size,j.curriculum.records.length);
const count=(rows,fn)=>Object.fromEntries([...rows.reduce((m,r)=>{const k=fn(r);m.set(k,(m.get(k)||0)+1);return m},new Map())].sort(([a],[b])=>a.localeCompare(b)));
const norm=s=>String(s??'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ');
const core=new Map(x.CAP517_DATA.chapters.map(c=>[c.id,c]));
const addons=new Map(), bib=new Map(), sourceLinks=new Map();
for(const [name,ds] of Object.entries(x)){
 if(!name.startsWith('CAP')||!ds||typeof ds!=='object')continue;
 if(name!=='CAP517_DATA')for(const c of ds.chapters||[])if(c&&typeof c.id==='string'&&typeof c.parent==='string')addons.set(c.id,{c,name});
 const refs=ds.sources||ds.refs;
 if(!refs||typeof refs!=='object')continue;
 for(const [local,meta] of Object.entries(refs)){
   if(!Array.isArray(meta))continue;
   const url=meta.find(z=>typeof z==='string'&&/^https?:\/\//i.test(z));if(!url)continue;
   const id=name+':'+local, at=meta.indexOf(url);
   bib.set(id,{id,module:name,sourceFile:origin[name],citationKey:local,label:String(meta[0]),url,sourceNote:meta.slice(at+1).filter(v=>typeof v==='string').join(' · '),verification:'existing publisher locator; link, licence, applicability and claim fidelity not independently verified'});
 }
}
for(const name of ['CAP33_PAPERS','CAP33_MEDIA','CAP33_PHOTOS'])for(const [n,row] of (x[name]||[]).entries()){
 const url=row.find(z=>typeof z==='string'&&/^https?:\/\//i.test(z));if(!url)continue;
 const id=name+':'+n;bib.set(id,{id,module:name,sourceFile:origin[name],citationKey:String(n),label:row[0],url,sourceNote:row.slice(row.indexOf(url)+1).filter(v=>typeof v==='string').join(' · '),verification:'existing source; link/licence not independently verified'});
}
for(const [key,ds] of Object.entries(x)){
 if(!/^CAP5\d+$/.test(key)||!Array.isArray(ds?.chapters))continue;
 for(const c of ds.chapters)if(Array.isArray(c)){
   const hits=ds.chapters.filter(z=>Array.isArray(z)&&norm(z[0])===norm(c[0]));if(hits.length!==1)continue;
   const sourceIds=c.at(-1);
   if(Array.isArray(sourceIds)&&sourceIds.every(z=>Number.isSafeInteger(z)))sourceLinks.set(key+'\0'+norm(c[0]),sourceIds.map(n=>key+':'+n));
 }
}
function pointer(ok){return ok?.ok?ok.query:null}
function access(y){
 const t=y.target;
 if(t.kind==='chapter'){
   const query=pointer(routes.chapter(t.id));assert.equal(routes.decode(query).item,t.id);
   return {level:'exact',kind:'nativeChapter',query,chapterId:t.id,parentChapterId:native.get(t.id).parent||null};
 }
 if(t.kind==='anchor'||t.kind==='missionAnchor'){
   const view=t.kind==='missionAnchor'?'production50':t.view,section=t.kind==='missionAnchor'?t.id:undefined,dom=t.anchor||t.id;
   const query=pointer(t.exact?routes.contentAnchor(view,section,dom):routes.view(view,section));
   assert.ok(query);
   if(t.exact)assert.equal(routes.decode(query).anchor,dom);
   return {level:t.exact?'exact':'parent',kind:t.kind,view,section:section||null,domAnchor:dom,query,queryScope:t.exact?'child section':'parent view only; existing click dispatch jumps to module'};
 }
 if(t.kind==='collection'){
   const c={
     foundation:['cap35Go','foundation'],
     'operations-chapters':['o38Go','chapters'],
     tutorials:['cap33Go','tutorials']
   }[t.id];
   assert.ok(c);
   return {level:'fallback',kind:t.kind,collection:t.id,initialHandler:c,query:pointer(routes.handler(...c)),queryScope:t.id==='tutorials'?'in-app only; no dedicated registered share URL':'collection, not item'};
 }
 if(t.kind==='view')return {level:'fallback',kind:t.kind,view:t.view,query:pointer(routes.view(t.view)),queryScope:'view, not individual item'};
 throw new Error('Unclassified indexed target');
}
function content(r){
 const pool=r.review_key.split(':')[0], a=core.get(r.native_id), z=addons.get(r.native_id);
 const sources=a?a.sources.map(k=>'CAP517_CONTENT:'+k):z?z.c.refs.map(k=>z.name+':'+k):sourceLinks.get(pool+'\0'+norm(r.title_en))||[];
 const linked=sources.filter(v=>bib.has(v));assert.ok(!a||linked.length===sources.length,'missing core bibliography id');
 const context=(() => {
   if(a)return {kind:'graded university',scope:'state.v5.university517[canonicalChapterId]',chapterId:a.id,questionIds:a.questions.map(q=>q.id),paperModes:['bi','en'],guestDurability:'this tab only; no public account or persistence'};
   if(z)return {kind:'supplement self-check; no independent record',scope:'parent chapter only where original authorized writer allows',chapterId:z.c.parent,guestDurability:'do not promise save'};
   if(pool==='MASTERY32')return {kind:'legacy workspace',scope:'state.v32.attempts; no review-key rewrite',guestDurability:'not authorization to write'};
   if(pool==='TUTORIAL33')return {kind:'legacy workspace',scope:'state.v33.tutorials and separately state.v33.results; no review-key rewrite',guestDurability:'not authorization to write'};
   if(pool.startsWith('BAG'))return {kind:'legacy workspace',scope:'state.v35.foundation; do not treat review key as University ID',guestDurability:'not authorization to write'};
   return {kind:'not a University record; original module behavior only',scope:null,guestDurability:'not authorization to write'};
 })();
 return {references:linked,unresolvedReferenceKeys:sources.filter(v=>!bib.has(v)),citationCoverage:linked.length?'locators extracted at row level; claim validation still open':pool.startsWith('CAP')?'module/original source only; row references not assumed':'original source only; row references not assumed',assessment:a?{bilingual:a.questions.filter(q=>q.kind==='bi').length,englishOnly:a.questions.filter(q=>q.kind==='en').length}:z?{ungraded:z.c.qs.length}:null,sections:a?{english:a.en.length,hindi:a.hi.length}:z?{structurallyPaired:z.c.sections.length}:null,recordMapping:context};
}
const rows=j.curriculum.records.map(r=>{
 const y=index.get(r.review_key);assert.ok(y);
 const locator=r.source.match(/\/blob\/[a-f0-9]{40}\/(.*)$/)?.[1]||null;
 return {...r,sourceLocatorAtBaseline:locator,discoveryHindiTitle:y.hi||null,access:access(y),...content(r)};
});
const graph=p('curriculum-index.js')(j.curriculum), inc=new Map(rows.map(r=>[r.review_key,0])), out=new Map(inc), seen=new Set();
for(const e of j.curriculum.edges){const a=e.prerequisite,b=e.dependent,k=a+'|'+b;assert.ok(a!==b&&by.has(a)&&by.has(b)&&!seen.has(k));seen.add(k);inc.set(b,inc.get(b)+1);out.set(a,out.get(a)+1)}
const rootKeys=rows.filter(r=>!inc.get(r.review_key)).map(r=>r.review_key);
const leafKeys=rows.filter(r=>!out.get(r.review_key)).map(r=>r.review_key);
const isolated=rows.filter(r=>!out.get(r.review_key)&&!inc.get(r.review_key)).map(r=>r.review_key);
const reversals=j.curriculum.edges.filter(e=>+by.get(e.prerequisite).stage>+by.get(e.dependent).stage);
const reverseDifficulty=j.curriculum.edges.filter(e=>+by.get(e.prerequisite).difficulty>+by.get(e.dependent).difficulty);
const cataloguedAssets=rows.reduce((m,r)=>(r.native_id&&(m[r.native_id]??=[]).push(r.review_key),m),{});
assert.equal(new Set(j.curriculum.pathways.map(r=>r.Pathway+'|'+r.Position)).size,j.curriculum.pathways.length);
const coreQuestionIds=[...core.values()].flatMap(c=>c.questions.map(q=>q.id));assert.equal(new Set(coreQuestionIds).size,coreQuestionIds.length);
const overlay=require('./curriculum-overlay.json');
const pilot=overlay.paths.find(p=>p.id==='beginner').steps.map((step,n)=>({
  position:n+1,reviewKey:step.id,title:step.title,purpose:step.purpose,optional:step.optional===true,
  queryByLocale:Object.fromEntries(['en','hi'].map(l=>[l,pointer(routes.chapter(step.id,l))])),
  recommendationOnly:true
}));
const canonicalNames=['CAP517_DATA','CAP517_CONTENT','CAP542_PHYSIOLOGY','CAP543_GENETICS','CAP544_NURSERY','CAP545_SOIL','CAP546_WATER','CAP547_NUTRITION','CAP548_CLIMATE','CAP5481_NVPH','CAP549_IPM'];
const canonicalPayloadHashes=Object.fromEntries(canonicalNames.map(k=>[k,sha(JSON.stringify(x[k]))]));
const jregister=JSON.parse(read('research/V5.5.0-REVIEW-REGISTER.json')), jlatest=JSON.parse(read('research/V5.5.15-REVIEW.json'));
const fruitQualityPanels=(x.CAP550_VALIDATION().match(/id="cap5515"/g)||[]).length;
const fruitQualityReferenceEntry=read('v5/shell.js').includes("'capLearnFruitQuality','outline'")?'capLearnFruitQuality':null;
const archive={
  scope:'Public indexed curriculum, selected companion definitions and bibliography metadata; no learning/farm records, credentials, external reads or writes. Source-only counts are not promises of public availability.',
  productionBaseline:'8f70ab696fbd171c78b677eacf40dc38b2409e70',
  publicDefinitionHashes:Object.fromEntries(['v5/ux/ui-data.js','v5/ux/curriculum.json','v5/ux/integration.js','v5/ux/workspaces.js','v5/ux/route-resolver.js','v5/quality5515.js'].map(f=>[f,sha(read(f))])),
  catalogueRevision:j.curriculum.baseline,
  canonicalPayloadHashes,
  overlay,
  routeRegistry:j.routes,
  summary:{indexedTopics:rows.length,access:count(rows,r=>r.access.level+':'+r.access.kind),byType:count(rows,r=>r.asset_type),byStage:count(rows,r=>r.stage),byDifficulty:count(rows,r=>r.difficulty),catalogueHindiTitles:rows.filter(r=>r.title_hi).length,mergedHindiTitles:rows.filter(r=>r.discoveryHindiTitle).length,linkedBibliographyRows:rows.filter(r=>r.references.length).length,bibliographyLocators:bib.size,distinctBibliographyUrls:new Set([...bib.values()].map(v=>v.url)).size,nativeReaderIds:native.size,universityChapters:core.size,universityQuestionIds:coreQuestionIds.length,universityBilingualQuestions:[...core.values()].flatMap(c=>c.questions.filter(q=>q.kind==='bi')).length,universityEnglishOnlyQuestions:[...core.values()].flatMap(c=>c.questions.filter(q=>q.kind==='en')).length,partOfPathways:count(j.curriculum.pathways,r=>r.Pathway+': '+r.Scope)},
  rows,
  bibliography:[...bib.values()],
  graph:{note:'Non-gating guidance only. No qualification, prerequisites for access, force sequence, save migration, science evidence or operational authorization.',validatedCounts:graph.counts,rootKeys,leafKeys,isolated,cycleDetected:false,suggestedStageReversals:reversals,suggestedDifficultyReversals:reverseDifficulty,nativeIdCollisionGroups:Object.fromEntries(Object.entries(cataloguedAssets).filter(([,a])=>a.length>1)),edges:j.curriculum.edges,pathways:j.curriculum.pathways,pilot},
  companionInventories:{
    glossary:{source:'study32/glossary.js',count:x.CAPSICUM_GLOSSARY.length,scope:'public glossary, not separately indexed as 97 lessons'},
    legacyPapers:{source:'study33/materials.js',count:x.CAP33_PAPERS.length,scope:'curated research references; not the built-in graded chapter papers'},
    legacyMedia:{source:'study33/materials.js',videos:x.CAP33_MEDIA.length,photos:x.CAP33_PHOTOS.length},
    numericalSkills:{source:'study33/drills.js',count:x.CAP33_DRILLS.skills.length},
    clinic:{source:'v5/education.js',profiles:x.CAP5491_ENCYCLOPEDIA.profiles.length,symptomGuides:x.CAP549_IPM.triage.length,scope:'observation and evidence; not diagnosis or approval'},
    fruitQuality:{source:'v5/quality5515.js',chapters:x.CAP5515.chapters.length,labs:x.CAP5515.labs.length,diagrams:x.CAP5515.diagrams.length,calculatorFunctions:Object.keys(x.CAP5515.calc).length,listedTopics:rows.filter(r=>r.review_key.startsWith('CAP5515:')).length,mountedPanels:fruitQualityPanels,mountedVia:'CAP550_VALIDATION',referenceEntry:fruitQualityReferenceEntry,scope:'mounted in the original University reference classroom; 15 research notes are outside the 598-topic catalogue, without independent reader IDs or deep links'},
    scientificReviewRegister:{source:'research/V5.5.0-REVIEW-REGISTER.json',units:jregister.units.length,statusSummarySource:'research/V5.5.15-REVIEW.json',total:jlatest.total,checked:jlatest.checked,partial:jlatest.partial,unreviewed:jlatest.unreviewed,scope:'separate claim review register; completeness is not verification of curriculum content, app safety or future changes'}
  }
};
assert.equal(archive.summary.indexedTopics,598);assert.equal(archive.summary.access['exact:nativeChapter'],147);assert.equal(archive.summary.access['exact:anchor'],343);assert.equal(archive.summary.access['exact:missionAnchor'],12);assert.equal(archive.summary.access['parent:anchor'],20);assert.equal(archive.summary.access['parent:missionAnchor'],12);assert.equal(archive.summary.access['fallback:collection'],40);assert.equal(archive.summary.access['fallback:view'],24);assert.equal(isolated.length,0);
process.stdout.write(JSON.stringify(archive,null,2)+'\n');
