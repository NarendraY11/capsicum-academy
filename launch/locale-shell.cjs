'use strict';
// Explicit public-copy localization. No raw-HTML inference, storage migrations or third-party dependencies.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const routes = {
 home:'घर', education5:'शिमला मिर्च अध्ययन केंद्र', learn:'अध्ययन मार्ग', mastery:'अभ्यास',
 plan:'अध्ययन समय-सारणी', playbook:'खेत की पुस्तिका', videos:'वीडियो', library:'अध्ययन सामग्री',
 globalgrow:'विश्व में खेती', production50:'एक एकड़ में 50 टन का लक्ष्य', farm5:'मेरा खेत',
 calendar:'खेत का कैलेंडर', journal:'खेत की डायरी', hybrid:'संकर किस्में', rotation:'फसल चक्र',
 tools:'गणना उपकरण', launch:'तैयारी की जाँच', atlas:'पौध स्वास्थ्य', photos:'फ़ोटो तुलना',
 pesticides:'भारतीय IPM और लेबल', dpr:'बजट और परियोजना', equipment:'उपकरण और खरीद',
 market:'बाज़ार और खरीदार', subsidy:'सब्सिडी प्रमाण', training:'प्रशिक्षण', settings:'सेटिंग्स',
 cloud:'खाता और डेटा',
};
const copy = {
"Reading and accessibility / पठन और सुगमता":"पठन और सुगमता",
"Reading width / पठन चौड़ाई":"पठन की चौड़ाई",
"Motion / गति":"गतिशीलता",
"Wide":"चौड़ा",
"Focused":"केंद्रित",
"Reduce motion":"गति कम करें",
"Session preference applied.":"सत्र की सेटिंग बदल गई है।",
"Additional session preferences reset.":"अतिरिक्त सत्र सेटिंग रीसेट हो गई हैं।",
"Other clinic workbenches / अन्य क्लिनिक कार्य":"पौध स्वास्थ्य के अन्य उपकरण",
"Clinic tools / क्लिनिक कार्य":"पौध स्वास्थ्य उपकरण",
"Commercial workflow / व्यावसायिक कार्य":"व्यवसाय के कार्य",
"Other commercial workbenches / अन्य व्यावसायिक कार्य":"व्यवसाय के अन्य उपकरण",
"Laboratories and calculators / प्रयोगशालाएँ और गणना":"जाँच और गणना उपकरण",
"Find an existing tool / गणना खोजें":"उपकरण खोजें",
"Farm calculators / खेत गणक":"खेत की गणना",
"Original calculations only. Units, examples, reference limits and HOLD notices are retained; no new prescriptions.":"केवल मूल गणनाएँ। इकाइयाँ, उदाहरण, संदर्भ की सीमाएँ और HOLD चेतावनियाँ बनी हुई हैं। कोई नई अनुशंसा नहीं है।",
"Original profiles, label evidence and separate diagnosis pathways.":"मूल प्रोफ़ाइल, लेबल प्रमाण और निदान के अलग रास्ते।",
"Keep observation, evidence and authorization separate.":"अवलोकन, प्रमाण और स्वीकृति अलग रखें।",
"Planning, buying, selling and actual records remain separate.":"योजना, खरीद, बिक्री और वास्तविक रिकॉर्ड अलग रखें।",
 'Overview':'एक नज़र में', 'Narwal · Farm workspace':'नरवल · खेत का कार्यक्षेत्र', 'Home':'घर', 'Learn':'अध्ययन', 'Farm':'खेत', 'Farm intelligence':'खेती की जानकारी', 'Built for Narwal, Kanpur':'नरवल, कानपुर के लिए',
 'Self-paced · Online':'अपनी गति से · ऑनलाइन', 'Primary navigation':'मुख्य नेविगेशन',
 'Home workspace':'मुख पृष्ठ', 'Learn workspace':'अध्ययन', 'Farm workspace':'खेत',
 'Clinic workspace':'पौध स्वास्थ्य', 'Business workspace':'व्यवसाय', 'Preferences & data':'सेटिंग्स और डेटा',
 'Workspace shortcuts':'इस कार्यक्षेत्र के लिंक', 'Sections on this page':'इस पृष्ठ के खंड',
 'Jump to a task':'कार्य पर जाएँ', 'On this page':'इस पृष्ठ पर',
 'More page shortcuts / अन्य पृष्ठ लिंक':'अन्य पृष्ठ लिंक',
 'Explore Capsicum Academy':'शिमला मिर्च अकादमी देखें', 'Search academy':'अकादमी में खोजें',
 'Search public chapters, symptoms, tools or pages':'अध्याय, लक्षण, उपकरण या पृष्ठ खोजें',
 'Browse all pages':'सभी पृष्ठ देखें', 'Close Search academy':'खोज बंद करें', 'Close Browse all pages':'पृष्ठ सूची बंद करें',
 'Skip to main content':'मुख्य सामग्री पर जाएँ', 'Page content':'पृष्ठ की सामग्री',
 'Search category / खोज वर्ग':'खोज का वर्ग', 'All':'सभी', 'Learning':'अध्ययन',
 'Clinic':'पौध स्वास्थ्य', 'Business':'व्यवसाय', 'Tools':'गणना उपकरण', 'Pages':'पृष्ठ',
 'No matching public entry / कोई परिणाम नहीं':'कोई सार्वजनिक परिणाम नहीं मिला',
 'Your learning journey':'आपका अध्ययन मार्ग', 'Study and practice':'अध्ययन और अभ्यास',
 'Plant health':'पौध स्वास्थ्य', 'Farm workbench':'खेत के कार्य', 'Page shortcuts':'पृष्ठ के लिंक',
 'Educational material · operational decisions require verified evidence':'अध्ययन सामग्री · संचालन का निर्णय सत्यापित प्रमाण पर लें',
 'Start learning / अध्ययन शुरू करें':'अध्ययन शुरू करें', 'Start here · शुरुआत':'यहाँ से शुरू करें',
 'Understand the basics':'मूल बातें समझें', 'Learn how a plant works':'पौधे की कार्यप्रणाली समझें',
 'Measure before deciding':'निर्णय से पहले माप लें', 'Understand farm readiness':'खेत की तैयारी समझें',
 'Suggested sequence; open any chapter. Not a readiness certificate.':'यह सुझाया क्रम है; कोई भी अध्याय खोलें। यह तैयारी का प्रमाणपत्र नहीं है।',
 'Farm planning scenario / खेत योजना':'खेत की योजना का उदाहरण',
 'Planning assumptions, not measured farm records. Guest values are examples or unsaved session inputs. / योजना के अनुमान, वास्तविक खेत रिकॉर्ड नहीं।':'ये योजना के अनुमान हैं, खेत के मापे हुए रिकॉर्ड नहीं। अतिथि मान उदाहरण हैं या असहेजी गई जानकारी।',
 'Planned area':'नियोजित क्षेत्रफल', 'Yield goal · gross':'कुल उपज का लक्ष्य',
 'Yield goal · accepted':'स्वीकृत उपज का लक्ष्य', 'Next recommended step':'सुझाया गया अगला कदम',
 'Check site and water before buying':'खरीद से पहले जगह और पानी की जाँच करें',
 'Measure the site, obtain soil/water reports and compare structure quotes.':'जगह मापें, मिट्टी और पानी की रिपोर्ट लें और ढाँचे की लिखित कीमतों की तुलना करें।',
 'Planning / bare land':'योजना / खाली ज़मीन', 'Polyhouse installed':'पॉलीहाउस तैयार',
 'Nursery / planting':'नर्सरी / रोपाई', 'First 14 days':'पहले 14 दिन',
 'Vegetative / flowering':'वानस्पतिक वृद्धि / फूल आना', 'Fruit filling / harvest':'फल बढ़ना / कटाई',
 'End of crop':'फसल चक्र का अंत', 'Start next step':'अगला कदम शुरू करें',
 'Review farm stage':'खेत की अवस्था देखें', 'Quick actions':'त्वरित कार्य',
 'Study a chapter':'अध्याय पढ़ें', 'Learn in Hindi or English':'हिंदी या अंग्रेज़ी में पढ़ें',
 'Daily farm operations':'खेत के दैनिक कार्य', 'Check tasks and save evidence':'कार्य और उनका प्रमाण देखें',
 'Test soil & water':'मिट्टी और पानी की जाँच', 'Interpret lab reports':'लैब रिपोर्ट समझें',
 'Identify a plant problem':'पौधे की समस्या पहचानें', 'Start with symptoms':'लक्षणों से शुरू करें',
 'Record my farm':'अपने खेत की जानकारी दर्ज करें', 'Harvest, measurements and costs':'कटाई, माप और लागत',
 'Open calculators':'गणना उपकरण खोलें', 'Farm mathematics and tools':'खेत की गणनाएँ',
 'Learning progress':'अध्ययन की प्रगति', 'University chapters read':'पढ़े गए अध्याय',
 'Lessons complete':'पूरे किए गए पाठ', 'Continue learning':'अध्ययन जारी रखें',
 'Progress is self-reported; production goals are planning values.':'प्रगति आप स्वयं दर्ज करते हैं; उत्पादन के लक्ष्य योजना के मान हैं।',
 'Explore the academy':'अकादमी देखें', '50-ton programme':'50 टन की योजना',
 'Crop strategy and daily operations':'फसल की रणनीति और दैनिक कार्य', 'Business & finances':'व्यवसाय और बजट',
 'Costs, procurement and markets':'लागत, खरीद और बाज़ार', 'Account & data':'खाता और डेटा',
 'Guest access, online saving and privacy':'अतिथि उपयोग, ऑनलाइन सहेजना और गोपनीयता',
 'Farm calendar':'खेत का कैलेंडर', 'Scheduled crop tasks':'फसल के नियोजित कार्य',
 'Equipment':'उपकरण', 'Compare and plan purchases':'तुलना करें और खरीद की योजना बनाएं',
 'Training':'प्रशिक्षण', 'Find institutional learning opportunities':'संस्थागत प्रशिक्षण के अवसर खोजें',
 'International research':'अंतरराष्ट्रीय शोध', 'Compare and trial practices':'तरीकों की तुलना और परीक्षण',
 'Indian IPM & labels':'भारतीय IPM और लेबल', 'Check evidence before use':'उपयोग पहले प्रमाण जाँचें',
 'Before you spend money':'खर्च करने से पहले', 'Review investment readiness':'निवेश की तैयारी देखें',
 'Settings':'सेटिंग्स', 'Appearance':'दिखावट', 'Choose how the academy looks on this device.':'इस डिवाइस पर अकादमी की दिखावट चुनें।',
 'Theme':'रंग थीम', 'Follow device':'डिवाइस के अनुसार', 'Light':'हल्की', 'Dark':'गहरी',
 'Reading text':'पाठ का आकार', 'Standard':'सामान्य', 'Larger':'बड़ा',
 'Reset display preferences':'दिखावट की सेटिंग रीसेट करें', 'Changes apply to this session only.':'बदलाव केवल इस सत्र के लिए हैं।',
 'Appearance applied for this session only.':'दिखावट केवल इस सत्र के लिए बदली गई है।',
 'Farm & data':'खेत और डेटा', 'Farm profile':'खेत की रूपरेखा',
 'Covered area, yield goals and farm records':'ढका क्षेत्रफल, उपज लक्ष्य और खेत के रिकॉर्ड',
 'Online account, export and privacy':'ऑनलाइन खाता, डाउनलोड और गोपनीयता',
 'Study timetable':'अध्ययन समय-सारणी', 'Plan your learning schedule':'अपनी पढ़ाई का समय तय करें',
 'Device & privacy':'डिवाइस और गोपनीयता', 'Device online':'डिवाइस ऑनलाइन है',
 'Device offline · online saves unavailable':'डिवाइस ऑफ़लाइन है · ऑनलाइन सहेजना उपलब्ध नहीं है',
 'Online saving requires an active account. Offline saving and old backup restoration are unavailable. Appearance changes apply to this session only. Do not clear existing data.':'ऑनलाइन सहेजने के लिए सक्रिय खाता चाहिए। ऑफ़लाइन सहेजना और पुराने बैकअप वापस लाना उपलब्ध नहीं है। दिखावट के बदलाव इसी सत्र के लिए हैं। पुराना डेटा न मिटाएँ।',
 'About Capsicum Academy':'शिमला मिर्च अकादमी के बारे में',
 'Online learning and farm planning. Guest browsing is available; online saving requires an active account.':'ऑनलाइन अध्ययन और खेत की योजना। आप अतिथि के रूप में पढ़ सकते हैं; ऑनलाइन सहेजने के लिए सक्रिय खाता चाहिए।',
 'Independent self-study; use current labels and site-specific professional advice before agricultural decisions.':'यह स्व-अध्ययन सामग्री है। खेती के निर्णय से पहले मौजूदा लेबल और अपनी जगह के लिए विशेषज्ञ की सलाह लें।',
 'Choose mission topic':'उत्पादन का विषय चुनें', 'Mission chapters':'उत्पादन के अध्याय',
 'Start here':'यहाँ से शुरू करें', 'Daily operations':'दैनिक कार्य', 'Strategy':'रणनीति',
 'Plan and measure':'योजना और माप', 'Soil & water lab':'मिट्टी और पानी की जाँच',
 'Field handbook':'खेत की पुस्तिका', 'Pests & diseases':'कीट और रोग',
 'Equipment & videos':'उपकरण और वीडियो', 'Readiness & sources':'तैयारी और स्रोत', 'Full handbook / print':'पूरी पुस्तिका / प्रिंट',
 'This link could not be resolved. Use the Academy navigation; no records were changed.':'यह लिंक नहीं खुल सका। अकादमी के मेनू से पृष्ठ चुनें। कोई रिकॉर्ड नहीं बदला गया।',
 'The requested public section is not mounted. Use the workspace links.':'यह खंड नहीं खुल सका। इस कार्यक्षेत्र के लिंक इस्तेमाल करें।',
 'The requested original section is unavailable. Use the workspace links; no data was changed.':'मूल खंड उपलब्ध नहीं है। इस कार्यक्षेत्र के लिंक इस्तेमाल करें। कोई जानकारी नहीं बदली गई।',
};
const english = {
"Reading and accessibility / पठन और सुगमता":"Reading and accessibility",
"Reading width / पठन चौड़ाई":"Reading width",
"Motion / गति":"Motion",
"Other clinic workbenches / अन्य क्लिनिक कार्य":"Other clinic workbenches",
"Clinic tools / क्लिनिक कार्य":"Clinic tools",
"Commercial workflow / व्यावसायिक कार्य":"Commercial workflow",
"Other commercial workbenches / अन्य व्यावसायिक कार्य":"Other commercial workbenches",
"Laboratories and calculators / प्रयोगशालाएँ और गणना":"Laboratories and calculators",
"Find an existing tool / गणना खोजें":"Find an existing tool",
"Farm calculators / खेत गणक":"Farm calculators",
 'More page shortcuts / अन्य पृष्ठ लिंक':'More page shortcuts',
 'Start learning / अध्ययन शुरू करें':'Start learning',
 'Start here · शुरुआत':'Start here',
 'Farm planning scenario / खेत योजना':'Farm planning scenario',
 'Planning assumptions, not measured farm records. Guest values are examples or unsaved session inputs. / योजना के अनुमान, वास्तविक खेत रिकॉर्ड नहीं।':'Planning assumptions, not measured farm records. Guest values are examples or unsaved session inputs.',
 'Search category / खोज वर्ग':'Search category',
 'No matching public entry / कोई परिणाम नहीं':'No matching public entry',
};
function edit(out,file,fn) {
 const p=path.join(out,file);
 fs.writeFileSync(p,fn(fs.readFileSync(p,'utf8')));
}
const q=JSON.stringify;
function replace(s,a,b,label=a) {
 assert.equal(s.split(a).length,2,'Locale integration anchor drift: '+label.slice(0,85));
 return s.replace(a,()=>b);
}
module.exports=function localize(out) {
 const registry=JSON.parse(fs.readFileSync(path.join(out,'v5/ux/routes.json'),'utf8'));
 const keys=Object.fromEntries(registry.filter(r=>!r.transient).map(r=>[r.id,r.path]));
 const core=fs.readFileSync(path.join(__dirname,'locale-core.js'),'utf8').replace('ROUTE_PATHS_FROM_BUILD',()=>q(keys));
 assert.ok(!/<\/script/i.test(core));
 edit(out,'index.html',s=>replace(s,'<html lang="en" data-cap-launch="loading"><head><meta charset="utf-8">','<html lang="en" data-cap-launch="loading"><head><meta charset="utf-8"><script>'+core+'</script>'));
 edit(out,'v5/shell.js',s=>{
  const prelude='const L=window.CAP_LOCALE,routeHindi='+q(routes)+',localizedCopy='+q(copy)+',englishCopy='+q(english)+',boundText=new WeakMap();\n';
  s=replace(s,'const groups=',prelude+'const groups=');
  // Use trusted route IDs instead of guessing whether arbitrary text is translated.
  const start=s.indexOf('function title(k){'),end=s.indexOf('\n',start);
  assert.ok(start>=0&&end>start);
  const base=s.slice(start,end).replace('function title(k)','function titleEnglish(k)');
  s=s.slice(0,start)+base+'\nfunction title(k){return L.t(titleEnglish(k),routeHindi[k])}'+s.slice(end);
  // Language presentation is kept in place; no re-render of active guest fields.
  const local = function localeChrome(){
    const label=(str)=>L.t(englishCopy[str]||str,localizedCopy[str]);
    const markKnown=(root)=>{
      if(!root)return;
      const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
      for(let n; (n=walker.nextNode());){
        const p=n.parentElement;
        if(!p||p.closest('textarea,script,style,[data-cap-en],[data-cap-locale],.ux56-readerbar'))continue;
        const key=boundText.get(n)||n.nodeValue.trim();
        if(!Object.hasOwn(localizedCopy,key))continue;
        boundText.set(n,key);
        const val=label(key);
        if(val!==n.nodeValue.trim())n.nodeValue=n.nodeValue.replace(n.nodeValue.trim(),()=>val);
      }
      for(const n of root.querySelectorAll('[aria-label],[title]')){
        for(const attr of ['aria-label','title']){
          const v=n.getAttribute(attr);
          const map=n.__capLocaleAttrs||(n.__capLocaleAttrs=Object.create(null));
          const key=map[attr]||v;
          if(!Object.hasOwn(localizedCopy,key))continue;
          map[attr]=key; n.setAttribute(attr,label(key));
        }
      }
    };
    for(const sel of ['.brand','.top','#nav','#nav3bottom','#cap550Menu','#cap550Search','#view > .ux56-intro','#view > .ux58-page-tools','#view > .capUX-intro','.v5mission','.v5skip'])markKnown(document.querySelector(sel));
    if(page==='home'||page==='settings')markKnown(el('view'));
    else for(const n of el('view').querySelectorAll('.ux57-root,.capUX-module-nav'))markKnown(n);
    L.apply(el('view'));
    const link=el('capPrivacyPageLink');if(link)link.href=L.privacy();
    const crumb=el('crumb');
    if(crumb&&(routeHindi[page]||page==='lesson'))
      crumb.textContent=L.t(titleEnglish(page==='lesson'?'education5':page),routeHindi[page==='lesson'?'education5':page]);
    document.title='Capsicum Academy | '+title(page==='lesson'?'education5':page);
    const view=el('view');
    if(view)view.setAttribute('aria-label',label('Page content'));
    const skip=document.querySelector('.v5skip');
    if(skip)skip.textContent=label('Skip to main content');
    const input=el('v5search');
    if(input)input.placeholder=L.t('e.g. wilt, soil, VPD, 0-4','जैसे: मुरझाना, मिट्टी, VPD, 0-4');
    const toggle=el('capLocaleSwitch');
    if(toggle){
      toggle.textContent=L.isHindi()?'हि':'EN';
      toggle.setAttribute('aria-label',L.t('Switch to Hindi','अंग्रेज़ी में बदलें'));
      toggle.title=toggle.getAttribute('aria-label');
    }
  };
  s=replace(s,'function openExactContent(t){',local.toString()+'\nfunction openExactContent(t){');
  const insertion='document.querySelector(".brand").append(toolbar);';
  s=replace(s,insertion,'const capLocaleSwitch=document.createElement("button");capLocaleSwitch.id="capLocaleSwitch";capLocaleSwitch.className="capLocaleSwitch";capLocaleSwitch.type="button";capLocaleSwitch.textContent=L.isHindi()?"हि":"EN";capLocaleSwitch.setAttribute("aria-label",L.t("Switch to Hindi","अंग्रेज़ी में बदलें"));toolbar.querySelector("#cap550SearchButton").after(capLocaleSwitch);capLocaleSwitch.addEventListener("click",()=>L.set(L.isHindi()?"en":"hi"));'+insertion);
  // Existing route resolver performs all canonical, path, type and anchor validation.
  s=replace(s,'const decoded=uxRoutes.decode(publicRouteQuery(),location.hash);','const decoded=uxRoutes.decode(publicRouteQuery(),location.hash);L.route(decoded.ok?decoded.intent?.lang:null);');
  const before='if(lang){const select=el("cap517language");select.value=lang==="bi"?"both":lang;cap517Language()}';
  // When pinned explicitly, the source reader decides the active chapter presentation.
  s=replace(s,before,'const readerLang=lang==="bi"?"both":(lang==="en"||lang==="hi"?lang:L.get());window.cap517PresentationLanguage?.(readerLang);');
  s=replace(s,'u.search=result.query;u.hash="";','u.search=L.localizedQuery(result.query,new URLSearchParams(result.query).get("entry")==="AUX01"?(new URLSearchParams(result.query).get("lang")||L.get()):L.get());u.hash="";');
  const from='finally{lock=false}}';
  s=replace(s,from,'finally{lock=false;localeChrome()}}');
  const localeEvent=function handleLocale(event){
    if(event.detail.origin==='user'||event.detail.origin==='reset'){
      if(page==='education5')window.cap517PresentationLanguage?.(L.get());
      const raw=publicRouteQuery();
      const parsed=uxRoutes.decode(raw,location.hash);
      // Never rewrite legacy routes, callbacks, invalid fields, fragments or tracking values.
      if(parsed.ok && new URLSearchParams(raw).has('route') && raw===location.search){
        const u=new URL(location.href);
        u.search=L.localizedQuery(u.search,L.get());
        if(u.href!==location.href)history.replaceState(history.state,'',u);
      }
    }
    syncNav();localeChrome();
  };
  s=replace(s,'window.addEventListener("resize",syncNav);','window.addEventListener("resize",()=>{syncNav();localeChrome()});window.addEventListener("cap:locale",'+localeEvent.toString()+');');
  s=replace(s,'document.title="Capsicum Academy | Settings";return','document.title="Capsicum Academy | Settings";localeChrome();return');
  s=replace(s,'document.title="Capsicum Academy | "+title(page)}','document.title="Capsicum Academy | "+title(page);localeChrome()}');
  s=replace(s,'el("cap550DeviceStatus").textContent=connectivity.textContent;root.querySelector','el("cap550DeviceStatus").textContent=connectivity.textContent;const resetLanguage=document.createElement("button");resetLanguage.id="capLocaleReset";resetLanguage.type="button";resetLanguage.className="secondary";L.mark(resetLanguage,"Reset language to English","भाषा अंग्रेज़ी पर रीसेट करें");resetLanguage.onclick=()=>L.reset();el("cap550ResetAppearance").after(resetLanguage);root.querySelector');
  s=replace(s,'const selected=el("cap517language")?.value;pushUXRoute(uxRoutes.chapter(id,selected==="both"?"bi":selected))','const selected=el("cap517language")?.value;pushUXRoute(uxRoutes.chapter(id,selected==="both"?"bi":(selected==="en"||selected==="hi"?selected:L.get())))');
  s=replace(s,'pages:ids.map(k=>({view:k,en:title(k)}))','pages:ids.map(k=>({view:k,en:titleEnglish(k),hi:routeHindi[k]||null}))');
  s=replace(s,'el("cap550MenuButton").onclick=()=>{syncNav();directory.showModal()};','el("cap550MenuButton").onclick=()=>{syncNav();localeChrome();directory.showModal()};');
  return s;
 });
 edit(out,'v5/ux/ui.js',s=>{
  s=replace(s,'const primary=','const L=root.CAP_LOCALE; const primary=');
  const exact='const labelBox=element(\'span\',\'\',label);const translated=element(\'small\',\'\',hi);translated.lang=\'hi\';labelBox.append(translated);';
  s=replace(s,exact,"const labelBox=element('span','',L.t(label,hi));");
  s=replace(s,"b.append(element('strong','',label),element('small','',hi));","const text=element('strong','','');L.mark(text,label,hi);b.append(text);");
  const fn="function bilingual(tag,cls,text){const n=element(tag,cls);const parts=text.split(' / ');n.append(doc.createTextNode(parts[0]));if(parts.length===2){n.append(doc.createTextNode(' / '));const hi=element('span','',parts[1]);hi.lang='hi';n.append(hi)}return n}";
  // Known bilingual copy owned by this module only. Do not apply to chapter prose/code or slash units.
  s=replace(s,fn,"function bilingual(tag,cls,text){const n=element(tag,cls);const p=interfacePairs[text];if(p){const leaf=element('span','');L.mark(leaf,...p);n.append(leaf)}else n.textContent=text;return n}");
  const pairs={}; const comp=(en,hi,hindi=hi)=>pairs[en+' / '+hi]=[en,hindi];
  comp('New to capsicum? Start with the basics, then explore farm planning, plant health and business tools.','पहली बार शिमला मिर्च उगा रहे हैं? पहले मूल बातें सीखें।','पहली बार शिमला मिर्च उगा रहे हैं? पहले मूल बातें पढ़ें, फिर खेत की योजना, पौध स्वास्थ्य और व्यवसाय के उपकरण देखें।');
  comp('Read chapters in English or Hindi. Choose a learning path, or search for a topic.','अध्याय पढ़ें या विषय खोजें।','हिंदी या अंग्रेज़ी में अध्याय पढ़ें। अध्ययन मार्ग चुनें या कोई विषय खोजें।');
  comp('Plan your crop and keep farm records. Sign in to save online when account access is available.','फसल की योजना बनाएँ और खेत का रिकॉर्ड रखें।','फसल की योजना बनाएँ और खेत के रिकॉर्ड देखें। खाते उपलब्ध होने पर ऑनलाइन सहेज सकेंगे।');
  comp('Start with visible symptoms. Identifying a problem does not authorize treatment.','पहले दिखाई देने वाले लक्षण देखें।','पहले दिखाई देने वाले लक्षण देखें। समस्या की पहचान उपचार की अनुमति नहीं है।');
  comp('Compare costs, buyers and quotations before investing.','निवेश से पहले लागत और खरीदारों की तुलना करें।','निवेश से पहले लागत, खरीदारों और लिखित कीमतों की तुलना करें।');
  comp('Explore 598 existing topics. Choose a stage or search by topic. Suggested learning links (1,260) are not verified prerequisites or permission to act.','598 विषय खोजें। सीखने का सुझाया क्रम अनिवार्य नहीं है।','598 विषय देखें। स्तर चुनें या विषय खोजें। अध्ययन के 1,260 सुझाए गए लिंक न तो सत्यापित पूर्व-शर्तें हैं और न कार्य करने की अनुमति।');
  comp('Find a topic','विषय खोजें');comp('Learning stage','अध्ययन स्तर');comp('Learning path','अध्ययन मार्ग');
  comp('No topics found. Try another word or clear the filters.','कोई विषय नहीं मिला। दूसरा शब्द आज़माएँ या फ़िल्टर हटाएँ।');
  s=replace(s,' const descriptions=',' const interfacePairs='+q(pairs)+';\n const descriptions=');
  const h="article.append(meta,element('strong','',r.title_en));if(r.title_hi){const hi=element('span','',r.title_hi);hi.lang='hi';article.append(hi)}";
  s=replace(s,h,"const name=element('strong','ux-locale-chapter-title');name.innerHTML=L.pair(r.title_en,r.title_hi||'');article.append(meta,name);if(!r.title_hi){const fallback=element('small','ux56-desc');L.mark(fallback,'','शीर्षक अंग्रेज़ी में');article.append(fallback)}");
  return s;
 });
 edit(out,'v5/ux/workspaces.js',s=>{
  const a="b.append(el('strong','',label));const h=el('small','',hi);h.lang='hi';b.append(h);";
  return replace(s,a,"const caption=el('strong','','');if(doc.defaultView?.CAP_LOCALE)doc.defaultView.CAP_LOCALE.mark(caption,label,hi);else caption.textContent=label;b.append(caption);");
 });
 edit(out,'v5/ux/workbenches.js',s=>{
  s=replace(s,"b.append(el('strong','',en));if(hi){const h=el('small','',hi);h.lang='hi';b.append(h)}","const title=el('strong','',en);doc.defaultView?.CAP_LOCALE?.mark(title,en,hi);b.append(title);");
  const a=s.indexOf(' function mountSearch(doc,index,activate){');
  const b=s.indexOf('\n',a);
  assert.ok(a>=0&&b>a);
  let search=s.slice(a,b);
  search=replace(search,"const b=button(row.en,row.hi,()=>activate(row.target));","const b=button(row.en,'',()=>activate(row.target));const title=b.querySelector('strong');if(title)window.CAP_LOCALE.mark(title,row.en,row.hi||'');");
  search=replace(search,"'Enter a topic, symptom, chapter ID or scientific name. / विषय खोजें।'","window.CAP_LOCALE.t('Enter a topic, symptom, chapter ID or scientific name.','विषय, लक्षण, अध्याय का ID या वैज्ञानिक नाम दर्ज करें।')");
  search=replace(search,'${r.total} matches · showing ${rows.length}. Public content only.','${window.CAP_LOCALE.t(r.total+" matches · showing "+rows.length+". Public content only.",r.total+" परिणाम · "+rows.length+" दिख रहे हैं। केवल सार्वजनिक सामग्री।")}');
  search=replace(search,"'No matching public entry / कोई परिणाम नहीं'","window.CAP_LOCALE.t('No matching public entry','कोई सार्वजनिक परिणाम नहीं मिला')");
  search=replace(search,"draw('');return draw","draw('');window.addEventListener('cap:locale',()=>draw(q.value,false));return draw");
  return s.slice(0,a)+search+s.slice(b);
 });
};
