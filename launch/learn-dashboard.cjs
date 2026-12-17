'use strict';
// UI composition only; native source, route decoder, assets and writers remain canonical.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
function learningShell(){
 let root,dash,nav,search,summary,api,resume,catalogueState;
 let guidedPath='Commercial grower',guidedPage=0,guidedOpen=false,referenceReturn=null;
 const groups=[
  [['Plants and cultivation','पौधे और खेती की बुनियाद'],['0-1','0-3']],
  [['Soil, water and climate','मिट्टी, पानी और जलवायु'],['1-0','1-2','5-1']],
  [['Pests and disease','कीट और रोग'],['6-0','7-4']],
  [['Harvest and markets','कटाई और बाज़ार'],['10-0','10-2']]
 ];
 const routes=[
  [['Learning pathway','अध्ययन मार्ग'],'learn'],[['Practice and revision','अभ्यास और दोहराव'],'mastery'],
  [['Study timetable','अध्ययन समय-सारणी'],'plan'],[['Field handbook','खेत की मार्गदर्शिका'],'playbook'],
  [['Learning videos','अध्ययन वीडियो'],'videos'],[['Reference library','संदर्भ संग्रह'],'library']
 ];
 const get=id=>window.CAP517_DATA.chapters.find(c=>c.id===id);
 const lang=()=>window.CAP_LOCALE;
 const t=p=>lang()?.t(...p)??p[0];
 function el(tag,id,cls,p){
  const n=document.createElement(tag);
  if(id)n.id=id;if(cls)n.className=cls;if(p)lang()?.mark(n,...p);
  return n;
 }
 function b(p,fn,id,icon){
  const n=el('button',id,'cap-learn-action');n.type='button';
  const svg=icon&&window.CAP_GUEST_ACTION_ICON?.(icon);
  if(svg){const g=el('span',null,'capActionGlyph');g.setAttribute('aria-hidden','true');g.innerHTML=svg;n.append(g);}
  n.append(el('span',null,null,p));n.addEventListener('click',fn);return n;
 }
 function focus(n,block='start'){
  if(!n)return;
  if(!n.matches('button,select,input,a[href]'))n.tabIndex=-1;
  n.focus({preventScroll:true});n.scrollIntoView({block,behavior:'instant'});
 }
 function show(mode,node,returnTo=null){
  if(!root)return;
  referenceReturn=returnTo;
  root.dataset.capLearnSurface=mode;
  if(mode!=='reader'&&nav&&root.firstElementChild!==nav)root.prepend(nav);
  root.querySelector(':scope > [data-cap-learn-picked]')?.removeAttribute('data-cap-learn-picked');
  if(mode==='module'&&node){
   let owner=node;while(owner.parentElement&&owner.parentElement!==root)owner=owner.parentElement;
   if(owner.parentElement===root)owner.dataset.capLearnPicked='';
  }
  if(mode==='reader')readerNav();
 }
 function readerNav(){
  if(root?.dataset.capLearnSurface!=='reader'||!nav)return;
  const heading=root.querySelector('#cap517lesson article.cap517chapter > h3');
  if(heading)heading.after(nav);
 }
 function exact(node){
  if(!root?.contains(node)||root.dataset.cap518Page!=='education5')return;
  if(root.dataset.capLearnSurface==='reader'&&node.closest('#cap517-university')&&node.getClientRects().length)return;
  show(node.closest('#cap517lesson')?'reader':'module',node);
 }
 function localize(){
  if(!dash?.isConnected||root?.dataset.cap518Page!=='education5')return;
  if(search)search.placeholder=t(['Search topics or chapter ID','विषय या अध्याय खोजें']);
  if(summary)lang()?.mark(summary,'Browse all topics and filters','सभी विषय और फ़िल्टर');
  nav.setAttribute('aria-label',t(['Learning navigation','अध्ययन नेविगेशन']));
  const start=dash.querySelector('#capLearnStart'),title=dash.querySelector('#capLearnNextTitle');
  const id=resume?.id||'0-0', ch=get(id);
  if(ch){
   lang()?.mark(title,...ch.title);
   lang()?.mark(dash.querySelector('#capLearnNextCaption'),...(resume?['Last opened chapter','पिछला खोला गया अध्याय']:['Suggested starting chapter','शुरुआत के लिए सुझाया अध्याय']));
   const p=resume?['Continue in this tab','इस टैब में जारी रखें']:['Start first chapter','पहला अध्याय शुरू करें'];
   lang()?.mark(start.lastElementChild,...p);start.dataset.capLearnChapter=id;
  }
  lang()?.apply(dash);lang()?.apply(nav);
 }
 function track(id,l){
  if(!get(id))return;
  resume={id,lang:['en','hi','both','bi'].includes(l)?l:lang()?.get()};
  localize();
 }
 window.addEventListener('cap:locale',event=>{
  if(resume&&['user','reset'].includes(event.detail?.origin))resume.lang=event.detail.lang;
  localize();
 });
 function rememberCatalogue(){
  if(root?.dataset.capLearnSurface!=='dashboard'||!dash?.isConnected)return;
  const drawer=summary?.parentElement;
  if(!drawer||!search)return;
  catalogueState={query:search.value,filters:[...drawer.querySelectorAll('.ux56-filter select')].map(n=>n.value),
   open:drawer.open,shown:drawer.querySelectorAll('.ux56-chapterlist>article').length};
 }
 function bindCatalogue(catalog,drawer){
  if(!search||!drawer)return;
  if(catalogueState){
   const saved=catalogueState;
   const filters=[...drawer.querySelectorAll('.ux56-filter select')];
   for(let i=0;i<filters.length;i++)if([...filters[i].options].some(n=>n.value===saved.filters[i]))filters[i].value=saved.filters[i];
   search.value=saved.query;
   search.dispatchEvent(new Event('input',{bubbles:true}));
   const list=drawer.querySelector('.ux56-chapterlist'),more=list?.nextElementSibling;
   for(let i=0;more&&!more.hidden&&list.children.length<saved.shown&&i<25;i++)more.click();
   drawer.open=saved.open;
  }
  catalog.addEventListener('click',rememberCatalogue,true);
  catalog.addEventListener('input',rememberCatalogue);
  catalog.addEventListener('change',rememberCatalogue);
  drawer.addEventListener('toggle',rememberCatalogue);
 }
 function guidedSection(){
  const index=window.CAP56CreateCurriculumIndex(window.CAP56_UI_DATA.curriculum);
  const allowlist=window.CAP517_DATA.chapters.map(ch=>ch.id);
  const names=[['Commercial grower','व्यावसायिक उत्पादक'],['Scientific','वैज्ञानिक अध्ययन']];
  const section=el('details','capLearnGuided','cap-learn-resources');
  section.open=guidedOpen;
  section.append(el('summary',null,null,['Guided study paths','निर्देशित अध्ययन मार्ग']));
  const body=el('div',null,'cap-learn-resource-items');
  body.append(el('p',null,'muted',['Suggested sequences only. All topics remain open; learning links are awaiting editorial validation.','केवल सुझाया क्रम। सभी विषय खुले हैं; अध्ययन संबंधों की संपादकीय समीक्षा शेष है।']));
  const label=el('label',null,null);
  label.append(el('span',null,null,['Choose a study path','अध्ययन मार्ग चुनें']));
  const picker=el('select','capLearnGuidedPath');
  for(const p of names){const o=el('option',null,null,p);o.value=p[0];picker.append(o);}
  picker.value=guidedPath;label.append(picker);body.append(label);
  const status=el('p','capLearnGuidedStatus','muted');status.setAttribute('role','status');
  const rows=el('div','capLearnGuidedItems','cap-learn-resource-items');
  const controls=el('div',null,'cap-learn-path-pages');
  const prev=b(['Previous','पिछला'],()=>{guidedPage--;draw();},'capLearnGuidedPrev','prev');
  const next=b(['Next','अगला'],()=>{guidedPage++;draw();},'capLearnGuidedNext');
  controls.append(prev,next);body.append(status,rows,controls);section.append(body);
  function draw(){
   const all=index.pathway(guidedPath,{guidedOnly:true});
   const size=6;guidedPage=Math.max(0,Math.min(guidedPage,Math.ceil(all.length/size)-1));
   const start=guidedPage*size, end=Math.min(start+size,all.length);
   lang()?.mark(status,(start+1)+'–'+end+' of '+all.length+' suggested core records',(start+1)+'–'+end+' / '+all.length+' सुझाए गए मुख्य विषय');
   status.dataset.total=String(all.length);rows.replaceChildren();
   for(const item of all.slice(start,end)){
    const r=item.record,native=index.publicContentId(r.review_key,allowlist);
    const title=[r.title_en,r.title_hi||r.title_en];
    const open=b(title,()=>{
     if(native){api.open(native);return;}
     const drawer=summary?.parentElement;
     if(!drawer||!search)return;
     for(const select of drawer.querySelectorAll('.ux56-filter select'))select.selectedIndex=0;
     search.value=r.review_key;search.dispatchEvent(new Event('input',{bubbles:true}));drawer.open=true;focus(search);
    },null,native?'read':'outline');
    open.dataset.capGuidedKey=r.review_key;
    open.dataset.capGuidedAction=native?'chapter':'catalogue';
    if(!r.title_hi){const note=el('small',null,'muted',['Source title in English','मूल शीर्षक अंग्रेज़ी में']);rows.append(note);}
    rows.append(open);
   }
   prev.disabled=guidedPage===0;next.disabled=end>=all.length;
   lang()?.apply(section);
  }
  picker.addEventListener('change',()=>{guidedPath=picker.value;guidedPage=0;draw();});
  section.addEventListener('toggle',()=>{guidedOpen=section.open;});
  draw();return section;
 }
 function mount(host,ctx){
  if(!host)return;
  if(ctx.page!=='education5'){
   referenceReturn=null;delete host.dataset.capLearnSurface;root=dash=nav=search=summary=null;return;
  }
  const u=host.querySelector('#cap517-university'), catalog=host.querySelector(':scope>.ux56-intro .ux56-learning');
  if(!u||!catalog)return;
  root=host;api=ctx;
  for(const child of host.children)child.dataset.capLearnBlock=child===u?'university':'other';
  for(const n of [u.querySelector('#cap517lesson'),u.querySelector('#cap517chapter')?.closest('.fields'),
   u.querySelector('#cap517exam')?.closest('section'),u.querySelector('#cap517revision')?.closest('details'),
   u.querySelector('#cap517glossSearch')?.closest('details'),u.querySelector('.ux56-module-library')]){
   if(n?.parentElement===u)n.dataset.capLearnReader='';
  }
  nav=el('nav','capLearnReaderNav','cap-learn-reader-nav');
  nav.append(b(['Back to Learn','अध्ययन पर वापस'],()=>{
   const returnTo=referenceReturn;
   if(returnTo){
    // Return to the still-mounted dashboard instead of rewriting route, locale or history.
    show('dashboard');
    const opener=root?.querySelector('#'+returnTo);
    const resources=opener?.closest('details');
    if(resources)resources.open=true;
    focus(opener||document.getElementById('capLearnDashboardTitle'),'center');
    return;
   }
   api.go('education5');focus(document.getElementById('capLearnDashboardTitle'));
  },'capLearnBack','prev'));
  dash=el('section','capLearnDashboard','cap-learn-dashboard');
  dash.setAttribute('aria-labelledby','capLearnDashboardTitle');
  dash.append(el('h1','capLearnDashboardTitle',null,['Learn','अध्ययन']));
  const next=el('section','capLearnNext','cap-learn-next');
  next.append(el('p','capLearnNextCaption',null,['Suggested starting chapter','शुरुआत के लिए सुझाया अध्याय']),el('h2','capLearnNextTitle'));
  const start=b(['Start first chapter','पहला अध्याय शुरू करें'],()=>api.open(resume?.id||'0-0',resume?.lang==='both'?'bi':resume?.lang),'capLearnStart','read');
  start.dataset.capActionTone='primary';next.append(start);dash.append(next);

  const catalogArea=el('section','capLearnCatalog');
  catalogArea.append(el('h2',null,null,['Find a topic','विषय खोजें']),catalog);
  search=catalog.querySelector('input[type=search]');if(search)search.id='capLearnTopicSearch';
  const drawer=catalog.querySelector('.uxc1-catalogue-results');
  summary=drawer?.querySelector(':scope > summary');
  const scope=catalog.querySelector('#uxc1CurriculumScope');
  if(scope&&summary)summary.after(scope);
  bindCatalogue(catalog,drawer);
  const label=catalog.querySelector('.uxc1-search-label');
  if(label&&search)search.setAttribute('aria-labelledby',catalogArea.firstElementChild.id='capLearnSearchHeading');
  dash.append(catalogArea);
  dash.append(guidedSection());

  const topics=el('section','capLearnTopics');
  topics.append(el('h2',null,null,['Browse by topic','विषय के अनुसार देखें']));
  const grid=el('div',null,'cap-learn-topics');
  for(const [p,ids] of groups){
   const group=el('details');group.append(el('summary',null,null,p));
   const items=el('div',null,'cap-learn-topic-items');
   for(const id of ids){const ch=get(id);if(ch){const n=b(ch.title,()=>api.open(id),null,'read');n.dataset.capLearnChapter=id;items.append(n);}}
   group.append(items);grid.append(group);
  }
  topics.append(grid);dash.append(topics);
  const more=el('details','capLearnResources','cap-learn-resources');
  more.append(el('summary',null,null,['More learning resources','अधिक अध्ययन संसाधन']));
  const rows=el('div',null,'cap-learn-resource-items');
  for(const [p,key] of routes)rows.append(b(p,()=>api.go(key)));
  const goPanel=selector=>{
   const n=root.querySelector(selector);
   if(n){show('module',n);api.jump(n);}
  };
  rows.append(b(['Glossary','शब्दकोश'],()=>goPanel('#cap517glossSearch'),null,'outline'));
  rows.append(b(['Scientific supplements and labs','वैज्ञानिक परिशिष्ट और प्रयोगशालाएँ'],()=>goPanel('.ux56-module-library'),null,'outline'));
  rows.append(b(['Original classroom and advanced modules','मूल कक्षा और उन्नत विषय'],()=>{
   show('reference');focus(root.querySelector(':scope > .ux56-intro .ux56-heading'));
  },null,'outline'));
  // Reveal the original reference surface only. No synthetic lesson ID, route, or writer.
  if(root.querySelector(':scope > #cap5515 > h2')){
   rows.append(b(['Fruit quality science (research notes)','फल गुणवत्ता विज्ञान (शोध-नोट्स)'],()=>{
    const panel=root.querySelector(':scope > #cap5515'),heading=panel?.querySelector(':scope > h2');
    if(!heading)return;
    show('reference',null,'capLearnFruitQuality');
    // Move the one existing Back control next to the focused original heading.
    panel.before(nav);
    focus(heading,'center');
   },'capLearnFruitQuality','outline'));
  }
  more.append(rows);dash.append(more);root.prepend(nav,dash);show('dashboard');localize();
 }
 return Object.freeze({
  mount,exact,readerNav,rememberCatalogue,
  chapter(id){if(root?.dataset.capLearnSurface){show('reader');track(id,root.querySelector('#cap517language')?.value);}},
  track
 });
}

const CSS=[
 '#view[data-cap-learn-surface=dashboard] > :is([data-cap-learn-block],#capLearnReaderNav){display:none!important}',
 '#view[data-cap-learn-surface]:not([data-cap-learn-surface=dashboard]) > #capLearnDashboard{display:none!important}',
 '#view[data-cap-learn-surface=reader] > [data-cap-learn-block=other]{display:none!important}',
 '#view[data-cap-learn-surface=reader] #cap517-university > :not([data-cap-learn-reader]){display:none!important}',
 '#view[data-cap-learn-surface=module] > [data-cap-learn-block]:not([data-cap-learn-picked]){display:none!important}',
 '#view .cap-learn-dashboard{width:min(100%,56rem);margin-inline:auto;display:grid;gap:14px;padding-block:0 16px}',
 '#view .cap-learn-dashboard h1{margin:0;font-size:clamp(1.5rem,4vw,2.1rem);line-height:1.15}',
 '#view .cap-learn-dashboard h2{margin:0 0 8px;font-size:1.06rem;line-height:1.35}',
 '#view .cap-learn-next{padding:14px 15px;border:1px solid var(--line);border-radius:14px;background:var(--surface)}',
 '#view .cap-learn-next p{margin:0 0 4px;font-size:.85rem;color:var(--muted)}',
 '#view .cap-learn-action{display:inline-flex;gap:8px;align-items:center;justify-content:flex-start;min-height:44px;max-width:100%;min-width:0;text-align:start;overflow-wrap:anywhere}',
 '#view .cap-learn-action[data-cap-action-tone=primary]{width:100%;justify-content:center}',
 '#view .cap-learn-topics{display:grid;gap:6px}',
 '#view :is(.cap-learn-topics>details,.cap-learn-resources){border:1px solid var(--line);border-radius:11px;background:var(--surface);margin:0}',
 '#view :is(.cap-learn-topics>details,.cap-learn-resources)>summary{min-height:44px;padding:10px 12px;font-weight:650;cursor:pointer}',
 '#view :is(.cap-learn-topic-items,.cap-learn-resource-items){display:grid;gap:7px;padding:0 10px 10px}',
 '#view :is(.cap-learn-topic-items,.cap-learn-resource-items) .cap-learn-action,#view .cap-learn-reader-nav .cap-learn-action{background:var(--surface);color:var(--text);border:1px solid var(--line)}',
 '#view #capLearnCatalog .ux56-learning{margin:0;padding:0}',
 '#view #capLearnCatalog .uxc1-catalogue-results{margin-block:7px 0}',
 '#view #capLearnCatalog .uxc1-search-label{font-size:0}',
 '#view #capLearnCatalog .uxc1-search-label input{font-size:1rem}',
 '#view .cap-learn-path-pages{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
 '#view #capLearnGuidedItems{padding:0;gap:6px}',
 '#view .cap-learn-reader-nav{margin-block:6px 8px}',
 '#view .cap-learn-reader-nav button:focus-visible,#view .cap-learn-dashboard :is(button,input,summary):focus-visible,#view[data-cap-learn-surface=reference] #cap5515>h2:focus-visible{outline:3px solid var(--accent);outline-offset:2px}',
 '#view :is(#capLearnDashboardTitle,#capLearnCatalog,#capLearnTopics){scroll-margin-top:80px}',
 '@media(min-width:650px){#view .cap-learn-topics{grid-template-columns:1fr 1fr;align-items:start}}'
].join('\n');

module.exports=function install(out){
 const shell=path.join(out,'v5/shell.js'),edu=path.join(out,'v5/education.js');
 function one(s,a,b){assert.equal(s.split(a).length,2,'Learn dashboard anchor drift: '+a.slice(0,110));return s.replace(a,()=>b)}
 function edit(p,fn){fs.writeFileSync(p,fn(fs.readFileSync(p,'utf8')))}
 edit(shell,s=>{
  const start='render=function(){if(page==="education5"&&el("cap517note"))';
  s=one(s,start,'const capLearn=('+learningShell.toString()+')();render=function(){capLearn.rememberCatalogue();if(page!=="education5")capLearn.mount(el("view"),{page});if(page==="education5"&&el("cap517note"))');
  s=one(s,'function uxJump(node){if(!node)return;if(node.tagName', 'function uxJump(node){if(!node)return;window.CAP_LEARN_SHOW_EXACT?.(node);if(node.tagName');
  for(const id of ['cap5410','cap5411']){
   const old='go("education5");document.getElementById("'+id+'")?.scrollIntoView({block:"start"})';
   s=one(s,old,'go("education5");uxJump(el("'+id+'"))');
  }
  const tail='document.title="Capsicum Academy | "+title(page);localeChrome()};';
  s=one(s,tail,'document.title="Capsicum Academy | "+title(page);if(page==="education5")capLearn.mount(el("view"),{page,go:k=>go(k),open:(id,lang)=>openUXChapter(id,lang),jump:uxJump});localeChrome()};');
  s=one(s,'const node=el(id);if(!node)return false;uxJump(node)}finally{lock=prior}pushUXRoute(result);return true}',
   'const node=el(id);if(!node)return false;capLearn.exact(node);uxJump(node)}finally{lock=prior}pushUXRoute(result);return true}');
  s=one(s,'if(decoded.anchor){const node=el(decoded.anchor);if(node)uxJump(node);else{',
   'if(decoded.anchor){const node=el(decoded.anchor);if(node){capLearn.exact(node);uxJump(node)}else{');
  s=one(s,'window.CAP56ChapterRoute=(id,lang)=>{if(page==="education5")pushUXRoute(uxRoutes.chapter(id,lang==="both"?"bi":lang))};',
   'window.CAP_LEARN_SHOW_EXACT=node=>capLearn.exact(node);\nwindow.CAP_LEARN_READER_NAV=()=>capLearn.readerNav();\nwindow.CAP_LEARN_BEFORE_CORE=id=>{if(page==="education5")capLearn.chapter(id)};\nwindow.CAP56ChapterRoute=(id,lang)=>{if(page==="education5"){capLearn.track(id,lang);pushUXRoute(uxRoutes.chapter(id,lang==="both"?"bi":lang))}};');
  return s;
 });
 edit(edu,s=>{
  s=one(s,'window.cap517OpenChapter=id=>{if(!by.has(id))return;captureLearningDraft();',
   'window.cap517OpenChapter=id=>{if(!by.has(id))return;window.CAP_LEARN_BEFORE_CORE?.(id);captureLearningDraft();');
  return one(s,'notesAndActions(readingLabel);restoreLearningNote();','notesAndActions(readingLabel);window.CAP_LEARN_READER_NAV?.();restoreLearningNote();');
 });
 fs.appendFileSync(path.join(out,'v5/ux/ui.css'),'\n/* Scoped Learn presentation surfaces */\n'+CSS+'\n');
};
