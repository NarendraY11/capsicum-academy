'use strict';
// Master learning architecture, first release slice. This adapter consumes the
// reviewed additive overlay; the native curriculum, router, progress and farm
// record writers are intentionally outside its authority.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');

function studyPathways(overlay){
 const paths=new Map(overlay.paths.map(p=>[p.id,p]));
 const choices=new Map();
 const unordered=new Set(['independent','seasonal']);
 const fullSpines=new Map([['Commercial grower','grower'],['Scientific','science']]);
 const openedHighlights=new Set();
 let active=null,pending=null,board,api;
 const locale=()=>window.CAP_LOCALE;
 const mark=(n,en,hi)=>locale().mark(n,en,hi);
 const pair=(n,p)=>mark(n,p.en,p.hi);
 const tag=(name,id)=>{const n=document.createElement(name);if(id)n.id=id;return n;};
 const chapter=id=>window.CAP517_DATA?.chapters.find(x=>x.id===id);
 function remember(id){
  if(!choices.has(id))choices.set(id,{position:0,opened:new Set()});
  return choices.get(id);
 }
 function node(name,en,hi,id){
  const n=tag(name,id);mark(n,en,hi);return n;
 }
 function action(en,hi,id,doIt){
  const b=node('button',en,hi,id);b.type='button';
  if(doIt)b.addEventListener('click',doIt);
  return b;
 }
 function openStep(pathway,step,move=false){
  if(!api||!chapter(step.id))return;
  const next=pathway.steps.findIndex(s=>s.id===step.id);
  pending={path:pathway.id,id:step.id,move,next};
  try{api.open(step.id);}
  finally{pending=null;}
 }
 function native(id){
  active=pending?.id===id?pending:null;
  if(active){
   const m=remember(active.path);
   m.opened.add(id);
   if(active.move)m.position=active.next;
  }
 }
 function changed(id){if(active&&active.id!==id)active=null;}
 function appendPathAction(parent, p, step, id, title, move){
  const b=action(title[0],title[1],id,()=>openStep(p,step,move));
  b.dataset.capLearnPathAction=step.id;
  parent.append(b);
  return b;
 }
 function draw(detail,p){
  const m=remember(p.id), ordered=!unordered.has(p.id);
  detail.replaceChildren();
  const title=tag('h3');pair(title,p.title);
  const summary=tag('p');pair(summary,p.summary);
  detail.append(title);
  if(ordered){
   const step=p.steps[m.position]||p.steps[0];
   const box=tag('div','capLearnGuideSuggestion');
   if(step.optional)box.append(node('p','Optional follow-up','वैकल्पिक अगला पाठ'));
   else box.append(node('p','Suggested next lesson','सुझाया गया अगला पाठ'));
   if(m.opened.has(step.id))box.append(node('p','Open chapters in any order. Opening is not completion.','अध्याय किसी भी क्रम में खोलें। खोलना पूरा करना नहीं है।'));
   const b=appendPathAction(box,p,step,'capLearnGuideNext',[step.title.en,step.title.hi],true);
   b.className='cap-study-primary';
   detail.append(box);
  }
  detail.append(summary);
  if(p.id==='independent'){
   detail.append(action('Search the complete curriculum','पूरी विषय सूची में खोजें','capLearnPathExplore',()=>{
    const search=document.getElementById('capLearnTopicSearch');
    if(search){search.focus({preventScroll:true});search.scrollIntoView({block:'center',behavior:'instant'});}
   }));
  }
  const required=p.steps.filter(s=>!s.optional);
  if(m.opened.size){
   const count=required.filter(s=>m.opened.has(s.id)).length;
   const msg=node('p',count+' of '+required.length+' core topics opened in this tab.',
    'इस टैब में '+required.length+' में से '+count+' मुख्य विषय खोले गए।','capLearnPathOpened');
   msg.className='cap-study-meta';detail.append(msg);
  }
  const list=tag(ordered?'ol':'ul');
  list.className='cap-study-step-list';
  for(const step of p.steps){
   if(!chapter(step.id))continue;
   const row=tag('li');
   const b=appendPathAction(row,p,step,undefined,[step.title.en,step.title.hi],false);
   b.dataset.capLearnPathStep=step.id;
   const purpose=tag('p');pair(purpose,step.purpose);row.append(purpose);
   if(step.optional)row.append(node('small','Optional follow-up','वैकल्पिक अगला पाठ'));
   if(m.opened.has(step.id))row.append(node('small','Opened in this tab','इस टैब में खोला गया'));
   list.append(row);
  }
  detail.append(list);
 }
 function extraChoices(){
  return overlay.paths.filter(p=>!['grower','science'].includes(p.id)).map(p=>[p.id,p.title.en,p.title.hi]);
 }
 function renderPanel(host,name,actions){
  if(!host)return;
  board=host;api=actions;host.replaceChildren();
  const isFull=fullSpines.has(name),pid=fullSpines.get(name)||name,p=paths.get(pid);
  if(!p)return;
  const panel=tag('section','capLearnPathDetail');
  panel.dataset.capLearnCuratedPath=pid;
  const scope=node('p','Learning and simulated examples only. Real farm records and operational decisions are separate.',
   'केवल सीखने और नमूना अभ्यास के लिए। वास्तविक खेत रिकॉर्ड और संचालन के फैसले अलग हैं।','capLearnGuideBoundary');
  scope.className='cap-study-meta';
  draw(panel,p);
  if(!isFull){host.append(scope,panel);return;}
  const short=tag('details','capLearnGuidedHighlight');
  short.open=openedHighlights.has(name);
  short.append(node('summary','Short practical highlights','कुछ उपयोगी मुख्य विषय'),scope,panel);
  short.addEventListener('toggle',()=>{
   if(!short.isConnected)return;
   if(short.open)openedHighlights.add(name);else openedHighlights.delete(name);
  });
  host.append(short);
 }
 function currentGuide(root){
  const id=root?.querySelector('#cap517chapter')?.value;
  const p=active&&active.id===id?paths.get(active.path):null;
  const i=p?.steps.findIndex(s=>s.id===id);
  return p&&i>=0?{path:p,step:p.steps[i],next:unordered.has(p.id)?null:p.steps[i+1],index:i}:null;
 }
 function reader(root,heading){
  if(!heading||!root)return;
  const article=heading.parentElement, record=currentGuide(root);
  article.querySelector('#capLearnGuideReader')?.remove();
  article.querySelector('#capLearnGuideReaderNext')?.remove();
  if(!record)return;
  const {path:p,step,next,index}=record;
  const n=tag('details','capLearnGuideReader');
  n.className='cap-study-cue';
  const dist=p.steps.filter(s=>!s.optional).length;
  const label=unordered.has(p.id)?['Study topic','अध्ययन विषय']:step.optional?['Optional follow-up','वैकल्पिक अगला पाठ']:
   ['Study step '+(index+1)+' of '+dist,'अध्ययन चरण '+(index+1)+' / '+dist];
  n.append(node('summary',...label));
  const title=tag('p');pair(title,p.title);n.append(title);
  const purpose=tag('p');pair(purpose,step.purpose);n.append(purpose);
  n.append(node('p','Suggested learning only. Not a field approval.','यह पढ़ाई का सुझाव है, खेत में कार्रवाई की मंज़ूरी नहीं।'));
  window.CAP_LEARN_SIMULATED_CASE?.(n,step.id);
  const where=article.querySelector('.cap517-journey-actions')||heading;
  where.after(n);
  if(next){
   const b=action(next.optional?'Optional follow-up':'Next in this path',next.optional?'वैकल्पिक अगला पाठ':'इस रास्ते में अगला पाठ',
    'capLearnGuideReaderNext',()=>openStep(p,next,true));
   b.dataset.capLearnPathAction=next.id;
   const links=article.querySelector('.v5links');
   if(links)links.before(b);else article.append(b);
  }
 }
 function result(root){
  if(!root)return;
  const target=root.querySelector('#cap517Result')?.closest('.cap517-result');
  const record=currentGuide(root);
  if(!target||!record?.next)return;
  const {path:p,next}=record;
  if(target.querySelector('#capLearnGuideResultNext'))return;
  const b=action(next.optional?'Optional follow-up':'Next in this path',next.optional?'वैकल्पिक अगला पाठ':'इस रास्ते में अगला पाठ',
   'capLearnGuideResultNext',()=>openStep(p,next,true));
  b.dataset.capLearnPathAction=next.id;
  target.append(b);
 }
 window.addEventListener('cap:locale',()=>{
  if(board?.isConnected)locale()?.apply(board);
 });
 return Object.freeze({extraChoices,renderPanel,native,changed,reader,result});
}

const css=[
 '#view #capLearnGuided :is(#capLearnGuidedStatus,#capLearnGuidedItems,.cap-learn-path-pages)[hidden]{display:none!important}',
 '#view :is(#capLearnGuidedHighlight,.cap-study-cue)>summary{min-height:44px;padding:10px 12px;font-weight:650;cursor:pointer}',
 '#view #capLearnGuidedHighlight{margin:3px 0 8px;border:1px solid var(--line);border-radius:9px;padding-inline:6px}',
 '#view #capLearnPathDetail button,#view :is(#capLearnGuideReaderNext,#capLearnGuideResultNext),#view .cap-study-cue button{min-height:44px;max-width:100%;white-space:normal;overflow-wrap:anywhere}',
 '#view .cap-study-meta{font-size:.88rem}',
 '#view #capLearnPathDetail>*{margin-block:8px}',
 '#view .cap-study-step-list{display:grid;gap:8px;padding-inline-start:25px}',
 '#view .cap-study-step-list>li>p{margin-block:6px}',
 '#view .cap-study-step-list>li>small{display:block;margin-block:2px}',
 '#view #capLearnGuideSuggestion{padding:10px;border:1px solid var(--line);border-radius:9px}',
 '#view #capLearnGuideSuggestion p{margin-block:3px 7px}',
 '#view .cap-study-step-list button,#view .cap-study-cue button,#view #capLearnGuideReaderNext,#view #capLearnGuideResultNext{background:var(--surface);color:var(--text);border:1px solid var(--line)}',
 '#view .cap-study-cue{margin-block:6px 10px;border:1px solid var(--line);border-radius:9px}',
 '#view .cap-study-cue> :not(summary){margin-inline:12px}',
 '#view :is(#capLearnPathDetail,#capLearnGuidedHighlight,.cap-study-cue) :is(button,select,summary):focus-visible{outline:3px solid var(--accent);outline-offset:2px}'
].join('\n');

module.exports=function install(out){
 const overlay=JSON.parse(fs.readFileSync(path.join(__dirname,'curriculum-overlay.json'),'utf8'));
 assert.equal(overlay.version,1);
 assert.deepEqual(overlay.paths.map(p=>p.id),['beginner','grower','science','diagnostics','business','independent','seasonal']);
 assert.deepEqual(overlay.paths[0].steps.map(s=>s.id),['0-0','0-4','0-1','0-2']);
 assert.equal(overlay.paths[0].steps[3].optional,true);
 function edit(file,fn){const f=path.join(out,file);fs.writeFileSync(f,fn(fs.readFileSync(f,'utf8')));}
 function one(s,a,b){assert.equal(s.split(a).length,2,'Study-pathways anchor drift: '+a.slice(0,115));return s.replace(a,()=>b);}
 edit('v5/shell.js',s=>{
  const start='const capLearn=(function learningShell(){';
  s=one(s,start,'const capStudy=('+studyPathways.toString()+')('+JSON.stringify({paths:overlay.paths})+');'+start);
  const picker="for(const p of names){const o=el('option',null,null,p);o.value=p[0];picker.append(o);}";
  s=one(s,picker,picker+"for(const p of capStudy.extraChoices()){const o=el('option',null,null,p.slice(1));o.value=p[0];picker.append(o);}");
  const nodes="controls.append(prev,next);body.append(status,rows,controls);section.append(body);";
  s=one(s,nodes,"const curated=el('div','capLearnGuidedCurated');controls.append(prev,next);body.append(curated,status,rows,controls);section.append(body);");
  const core='const all=index.pathway(guidedPath,{guidedOnly:true});';
  s=one(s,core,"const full=names.some(n=>n[0]===guidedPath);status.hidden=rows.hidden=controls.hidden=!full;capStudy.renderPanel(curated,guidedPath,api);if(!full){lang()?.apply(section);return;}"+core);
  s=one(s,'if(heading)heading.after(nav);','if(heading){heading.after(nav);capStudy.reader(root,heading);}');
  s=one(s,"chapter(id){if(root?.dataset.capLearnSurface){show('reader');track(id,root.querySelector('#cap517language')?.value);}}",
   "chapter(id){if(root?.dataset.capLearnSurface){capStudy.native(id);show('reader');track(id,root.querySelector('#cap517language')?.value);}}");
  s=one(s,'function track(id,l){','function track(id,l){capStudy.changed(id);');
  s=one(s,'window.CAP_LEARN_READER_NAV=()=>capLearn.readerNav();',
   'window.CAP_LEARN_READER_NAV=()=>capLearn.readerNav();window.CAP_LEARN_GUIDE_RESULT=()=>capStudy.result(el("view"));');
  return s;
 });
 edit('v5/education.js',s=>{
  // Only attach a guided action after the native result has already rendered.
  const line=s.split('\n').find(x=>x.startsWith('function renderExam(){'));
  assert.ok(line?.endsWith(';practiceCopy()}'));
  return one(s,line,line.slice(0,-1)+';window.CAP_LEARN_GUIDE_RESULT?.()}');
 });
 fs.appendFileSync(path.join(out,'v5/ux/ui.css'),'\n/* Guided study paths, presentation-only */\n'+css+'\n');
};
