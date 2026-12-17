'use strict';
// Presentation of the public guest gate only. Providers, requests and writers untouched.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
function edit(out,name,fn) {
 const p=path.join(out,name); fs.writeFileSync(p,fn(fs.readFileSync(p,'utf8')));
}
function one(s,a,b) {
 assert.equal(s.split(a).length,2,'Guest locale integration anchor drift: '+a.slice(0,80));
 return s.replace(a,()=>b);
}
module.exports=function guestLocale(out){
 fs.copyFileSync(path.join(__dirname,'privacy-hi.html'),path.join(out,'online/privacy-hi.html'));
 edit(out,'online/storage.js',s=>{
  const source='function say(s){';
  const i=s.indexOf(source);
  assert.ok(i>=0);const end=s.indexOf('\n',i);
  const translated=function translateAccount(){
    return {
      guest:'आप अतिथि के रूप में पढ़ सकते हैं। खाते सक्रिय होने तक पंजीकरण, लॉगिन और ऑनलाइन सहेजना उपलब्ध नहीं है।',
      title:'आपका खाता',
      close:'खाता पैनल बंद करें',
      continue:'अध्ययन जारी रखें',
      privacy:'गोपनीयता और खाता डेटा',
      unavailable:'खाता उपयोग अभी सक्रिय नहीं है। अध्ययन सामग्री उपलब्ध है।',
      pending:'आप अतिथि के रूप में पढ़ सकते हैं।',
      badge:'अतिथि उपयोग',
      draft:'अतिथि · सहेजा नहीं गया',
      access:'खाता उपयोग की जानकारी'
    };
  };
  const helper=function refreshAccountLocale(){
    if(!box)return;
    const L=window.CAP_LOCALE, t=L.t;
    if(launchUnavailable||initializing){
      const title=box.querySelector('#academyAccountTitle');
      if(title&&['Your account',H.title].includes(title.textContent))title.textContent=t('Your account',H.title);
      box.querySelector('.account-close')?.setAttribute('aria-label',t('Close account',H.close));
    }
    const info=box.querySelector('#uxc1GuestInfo');
    const continueButton=box.querySelector('#uxc1ContinueGuest');
    const privacy=box.querySelector('#capGuestPrivacyLink');
    if(info)info.textContent=t('You can continue learning as a guest. Registration, login and online saving are unavailable until account access is activated.',H.guest);
    if(continueButton)continueButton.textContent=t('Continue learning',H.continue);
    if(privacy){privacy.textContent=t('Privacy and account data',H.privacy);privacy.href=L.privacy()}
    if(launchUnavailable){
      accountIcon.setAttribute('aria-label',t('Account access information',H.access));
      accountIcon.title=t('Account access information',H.access);
    }
    say(accountLocaleStatus);
  };
  const old=s.slice(i,end);
  let update=one(old,'if(box){const info=',"accountLocaleStatus=s;const t=window.CAP_LOCALE.t;const shown=s==='Account access is not activated yet. The learning library is available.'?t(s,H.unavailable):s==='Guest learning is available.'?t(s,H.pending):s;if(box){const info=");
  update=one(update,'if(notice)notice.textContent=s;','if(notice&&notice.textContent!==shown)notice.textContent=shown;');
  update=one(update,"dirty?'Guest · unsaved':'Guest access'","dirty?t('Guest · unsaved',H.draft):t('Guest access',H.badge)");
  update=one(update,'el.title=s','el.title=shown');
  s=s.slice(0,i)+'const H=('+translated.toString()+')();let accountLocaleStatus="Guest learning is available.";\n'+helper.toString()+'\n'+update+s.slice(end);
  s=s.replaceAll("launchUnavailable?'Account access information'","launchUnavailable?window.CAP_LOCALE.t('Account access information',H.access)");
  // Make strings inert until the same pre-existing gate resolves.
  s=one(s,"guestInfo.textContent='You can continue learning as a guest. Registration, login and online saving are unavailable until account access is activated. Reload the page to check again. / अतिथि के रूप में अध्ययन जारी रखें। खाता सक्रिय होने तक पंजीकरण, लॉगिन और ऑनलाइन सहेजना उपलब्ध नहीं है।';","guestInfo.textContent='';");
  s=one(s,"button(box,'Continue learning / अध्ययन जारी रखें',()=>{})","button(box,'Continue learning',()=>{})");
  s=one(s,"const privacy=document.createElement('a');privacy.href='./online/privacy.html';","const privacy=document.createElement('a');privacy.id='capGuestPrivacyLink';privacy.href=window.CAP_LOCALE.privacy();");
  s=one(s,"legacyUnsaved=false;say('Browse learning content or sign in to save.');window.CAP_PUBLIC_UI_READY?.();","legacyUnsaved=false;refreshAccountLocale();window.addEventListener('cap:locale',refreshAccountLocale);window.CAP_PUBLIC_UI_READY?.();");
  s=one(s,"finally{initializing=false;paint();if(code||oauth)","finally{initializing=false;paint();refreshAccountLocale();if(code||oauth)");
  s=one(s,'box.showModal();accountIcon.setAttribute(\'aria-expanded\',\'true\')}};','box.showModal();accountIcon.setAttribute(\'aria-expanded\',\'true\');box.querySelector(\'.account-close\')?.focus()}};');
  return s;
 });
 edit(out,'v5/shell.js',s=>{
  // Both entry points lead to the same script-free notice in the selected language.
  const old=s.match(/function backup\(\)\{[^\n]+/u)?.[0];
  assert.ok(old?.includes('publicDataAccount'),'Guest Account & data presentation missing');
  const backup=function backup(){
    const root=el("view"),card=document.createElement("section");
    card.className="card cap530-card";
    card.innerHTML='<h2>'+L.pair('Account & data','खाता और डेटा')+'</h2><p>'+L.pair('Browse lessons as a guest. Registration, sign-in and online saving are unavailable.','अतिथि के रूप में पाठ पढ़ें। पंजीकरण, लॉगिन और ऑनलाइन सहेजना उपलब्ध नहीं है।')+'</p><p>'+L.pair('Closing or reloading this page may erase unsaved entries. The Academy does not import older farm records. Offline saving and backup restoration are unavailable.','पेज बंद करने या फिर से खोलने पर असहेजी गई जानकारी मिट सकती है। अकादमी खेत के पुराने रिकॉर्ड आयात नहीं करती। ऑफ़लाइन सहेजना और बैकअप वापस लाना उपलब्ध नहीं है।')+'</p><button type="button" id="publicDataAccount">'+L.pair('Account information','खाते की जानकारी')+'</button><p><a id="capPrivacyPageLink" href="'+L.privacy()+'">'+L.pair('Privacy and account data','गोपनीयता और खाता डेटा')+'</a></p>';
    root.replaceChildren(card);
    el("crumb").textContent=title("cloud");
    const trigger=el("publicDataAccount");
    trigger.onclick=()=>window.CAP_OPEN_ACCOUNT?.(trigger);
  };
  return one(s,old,backup.toString());
 });
 edit(out,'online/storage.js',s=>{
  // A modal can be opened from its toolbar icon or Account & data page. Restore
  // focus to the actual invoker, not whichever button originally owned the dialog.
  s=one(s,"accountIcon.onclick=()=>{if(!box.open&&!busy&&!initializing){box.showModal();accountIcon.setAttribute('aria-expanded','true');box.querySelector('.account-close')?.focus()}};",
   "let invocation=accountIcon;window.CAP_OPEN_ACCOUNT=trigger=>{if(!box.open&&!busy&&!initializing){invocation=trigger?.isConnected?trigger:accountIcon;box.showModal();accountIcon.setAttribute('aria-expanded','true');box.querySelector('.account-close')?.focus()}};accountIcon.onclick=()=>window.CAP_OPEN_ACCOUNT(accountIcon);");
  s=one(s,"if(!accountIcon.disabled)accountIcon.focus({preventScroll:true})","const trigger=invocation?.isConnected?invocation:accountIcon;if(!trigger.disabled)trigger.focus({preventScroll:true})");
  const wrapTab=function accountTabLoop(event) {
    if(event.key!=='Tab'||!box.open||event.altKey||event.metaKey||event.ctrlKey)return;
    const controls=Array.from(box.querySelectorAll('a[href],button,input,select,textarea,[tabindex]')).filter(
      el=>el.tabIndex>=0&&!el.matches(':disabled')&&!el.closest('[inert],[hidden],[aria-hidden="true"]')&&
        el.getClientRects().length&&getComputedStyle(el).visibility==='visible');
    if(!controls.length)return;
    const first=controls[0],last=controls[controls.length-1],focus=document.activeElement;
    if(!controls.includes(focus)||focus===(event.shiftKey?first:last)){
      event.preventDefault();
      (event.shiftKey?last:first).focus();
    }
  };
  return one(s,'box.addEventListener(\'cancel\',','box.addEventListener(\'keydown\','+wrapTab.toString()+');box.addEventListener(\'cancel\',');
 });
 // Treat the shared-planning fields as labels, not translated numeric state.
 edit(out,'v5/shell.js',s=>{
  const pairs=(en,hi)=>"'+L.pair("+JSON.stringify(en)+','+JSON.stringify(hi)+")+'";
  s=one(s,'<h2>Shared planning profile</h2>','<h2>'+pairs('Shared planning profile','साझा योजना प्रोफ़ाइल')+'</h2>');
  for(const [id,en,hi] of [
    ['v5area','Covered area m²','ढका क्षेत्रफल m²'],
    ['v5target','Target tonnes','उपज लक्ष्य (टन)'],
    ['v5recovery','Accepted recovery %','स्वीकृत उपज %']
  ])s=one(s,'<label>'+en+'<input id="'+id+'"','<label>'+pairs(en,hi)+'<input id="'+id+'"');
  return one(s,'> Target is accepted rather than gross</label>',
    '> '+pairs('Target is accepted rather than gross','लक्ष्य स्वीकृत उपज का है, कुल कटाई का नहीं')+'</label>');
 });
 // Known boot messages, no runtime lookup or sibling text heuristics.
 edit(out,'index.html',s=>{
  const c='<style>#capLaunchBoot [lang]{display:none!important}html[lang="en"] #capLaunchBoot [lang="en"],html[lang="hi"] #capLaunchBoot [lang="hi"]{display:inline!important}html[lang="en"] #capLaunchBoot noscript [lang],html[lang="hi"] #capLaunchBoot noscript [lang]{display:block!important}</style>';
  s=one(s,'<section id="capLaunchBoot" aria-labelledby="capLaunchTitle">',c+'<section id="capLaunchBoot" aria-labelledby="capLaunchTitle">');
  for(const [en,hi] of [
    ['Opening your learning workspace…','अध्ययन पृष्ठ खुल रहा है…'],
    ['This is taking longer than usual. You can wait or try again.','पृष्ठ खुलने में समय लग रहा है। थोड़ा रुकें या फिर से कोशिश करें।'],
    ['Part of this page didn’t load. Check your connection and try again.','पूरा पृष्ठ नहीं खुला। इंटरनेट कनेक्शन जाँचकर फिर से कोशिश करें।'],
    ['Enable JavaScript in your browser to open the Academy.','अकादमी खोलने के लिए अपने ब्राउज़र में JavaScript चालू करें।']
  ])s=one(s,en+'<span lang="hi">'+hi+'</span>','<span lang="en">'+en+'</span><span lang="hi">'+hi+'</span>');
  s=one(s,'Retry loading / <span lang="hi">फिर से खोलें</span>','<span lang="en">Retry loading</span><span lang="hi">फिर से खोलें</span>');
  // Known calculator presentation only. Keep field IDs, input constraints,
  // original guidance in English, math, value formatting and units unchanged.
  const pair=(en,hi)=>'window.CAP_LOCALE.pair('+JSON.stringify(en)+','+JSON.stringify(hi)+')';
  const template=(en,hi)=>'${'+pair(en,hi)+'}';
  for(const [en,hi] of [
    ['01 / Air VPD','01 / वायु का वाष्प दाब घाटा (VPD)'],
    ['02 / Plant population','02 / पौधों की अनुमानित संख्या'],
    ['03 / Irrigation volume','03 / सिंचाई जल की मात्रा'],
    ['04 / Drip uniformity','04 / ड्रिप सिंचाई की एकरूपता'],
    ['05 / Crop economics','05 / फसल का अनुमानित हिसाब'],
    ['06 / Area converter','06 / क्षेत्रफल रूपांतरण']
  ])s=one(s,'<h3>'+en+'</h3>','<h3>'+template(en,hi)+'</h3>');
  for(const [id,en,hi] of [
    ['temp','Air temperature °C','हवा का तापमान °C'],
    ['rh','Relative humidity %','सापेक्ष आर्द्रता %'],
    ['area','Covered area m²','ढका क्षेत्रफल m²'],
    ['use','Effective planted area %','रोपाई में इस्तेमाल होने वाला क्षेत्र %'],
    ['row','Row spacing cm','पंक्तियों की दूरी cm'],
    ['space','Plant spacing cm','पौधों की दूरी cm'],
    ['plants','Plants','पौधों की संख्या'],
    ['emit','Emitters per plant','प्रति पौधा ड्रिपर'],
    ['flow','Actual flow L/hour','वास्तविक प्रवाह L/hour'],
    ['mins','Minutes per pulse','एक बार की सिंचाई (मिनट)'],
    ['pulses','Pulses per day','प्रतिदिन सिंचाई चक्र'],
    ['bizarea','Covered area m²','ढका क्षेत्रफल m²'],
    ['yield','Gross yield kg/m²','कुल उपज kg/m²'],
    ['loss','Rejected / unsold %','अस्वीकृत या नहीं बिकी उपज %'],
    ['price','Net realized ₹/kg','शुद्ध प्राप्त भाव ₹/kg'],
    ['cost','Total allocated crop cost ₹','फसल के हिस्से की कुल लागत ₹'],
    ['acre','Acres','एकड़']
  ])s=one(s,"field('"+id+"','"+en+"',","field('"+id+"',"+pair(en,hi)+",");
  s=one(s,'<label>Volumes in mL, comma separated<input id="duInput"',
    '<label>'+template('Volumes in mL, comma separated','पानी की मात्रा mL में, अल्पविराम से अलग करें')+'<input id="duInput"');
  for(const [en,hi] of [
    ['Approximate air vapour pressure deficit; not leaf VPD.','यह हवा के वाष्प दाब घाटे का अनुमान है, पत्ती का VPD नहीं।'],
    ['Uses effective planted area, not entire plot.','गणना रोपाई में इस्तेमाल होने वाले क्षेत्र पर है, पूरे भूखंड पर नहीं।'],
    ['Illustrative emitter output; check actual flow and crop need.','ड्रिपर का यह अनुमान केवल उदाहरण है। वास्तविक प्रवाह और फसल की ज़रूरत जाँचें।'],
    ['Use 4, 8, 12 or more multiples of four equal-duration emitter collections. This is a sample estimate, not a commissioning certificate. Sample head, middle and tail positions across laterals and zones; a small classroom sample is not representative of the whole house.','एक ही अवधि में 4, 8, 12 या आगे चार के गुणज में ड्रिपरों से पानी इकट्ठा करें। यह नमूने का अनुमान है, प्रणाली चालू करने का प्रमाणपत्र नहीं। अलग-अलग लाइनों और सिंचाई क्षेत्रों में शुरू, बीच और अंत में नमूने लें। कक्षा का छोटा नमूना पूरे पॉलीहाउस का प्रतिनिधित्व नहीं करता।'],
    ['One crop period, illustrative values only. Costs include allocated capex, finance and overhead.','एक फसल अवधि के लिए केवल उदाहरण। लागत में फसल के हिस्से का पूँजी खर्च, वित्त लागत और सामान्य खर्च शामिल हैं।'],
    ['Local bigha varies; verify official land measurements separately.','बीघा का माप जगह के अनुसार बदलता है। स्थानीय आधिकारिक माप अलग से जाँचें।']
  ])s=one(s,'<p class="muted">'+en+'</p>','<p class="muted">'+template(en,hi)+'</p>');
  for(const id of ['vpd','pop','water','du','biz','areas'])
    s=one(s,'<div class="result" id="'+id+'"></div>','<div class="result" id="'+id+'" lang="en"></div>');
  return s;
 });
};
