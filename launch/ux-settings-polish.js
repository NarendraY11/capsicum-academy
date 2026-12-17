/* Scoped Settings presentation. Controls are moved, never cloned. */
(() => {
  'use strict';
  const locale=window.CAP_LOCALE, doc=document;
  const byId=id=>doc.getElementById(id);
  const that=(el,en,hi)=>{locale.mark(el,en,hi);return el};
  const create=(tag,cls='',en='',hi='')=>{
    const n=doc.createElement(tag);
    if(cls)n.className=cls;
    if(en||hi)that(n,en,hi);
    return n;
  };
  const section=(id,en,hi)=>{
    const card=create('section','card capSettingsCard');
    const name=create('h2','',en,hi);name.id=id;
    card.setAttribute('aria-labelledby',id);card.append(name);
    return card;
  };
  function renderSettings(){
    const page=byId('view');
    if(!page||page.querySelector('#capSettingsPageTitle'))return;
    const cards=page.querySelectorAll(':scope > .cap550-settings');
    if(cards.length!==4)return;
    const [appearance,related,privacy,about]=cards;
    const access=page.querySelector(':scope > .ux57-settings');
    const size=byId('cap518reading'),theme=byId('cap518theme');
    const legacyOptions=access&&Array.from(access.querySelectorAll('select'));
    const resetAppearance=byId('cap550ResetAppearance'),resetLanguage=byId('capLocaleReset');
    const resetReading=access?.querySelector('button');
    const previewStatus=byId('cap518prefStatus'),readingStatus=access?.querySelector('[role="status"]');
    const device=byId('cap550DeviceStatus');
    const rows=Array.from(related.querySelectorAll('.cap550-settingsList button'));
    const policy=privacy.querySelector('a[href$="privacy.html"]');
    if(!size||!theme||legacyOptions?.length!==2||!resetAppearance||!resetLanguage||
       !resetReading||!previewStatus||!readingStatus||!device||rows.length!==3||!policy)return;
    const [width,motion]=legacyOptions;
    const controls=[theme,size,width,motion];
    const labels=controls.map(control=>control.labels[0]);
    if(labels.some(label=>!label))return;
    page.classList.add('capSettingsScreen');
    const title=create('h1','capSettingsTitle','Settings','सेटिंग्स');
    title.id='capSettingsPageTitle';
    const display=section('capSettingsDisplay','Display and reading','दिखावट और पठन');
    display.append(create('p','capSettingsHint','These changes apply to this tab until you reload or close it.','ये बदलाव केवल इस टैब में हैं। पेज रीफ़्रेश करने या टैब बंद करने पर रीसेट हो जाएँगे।'));
    const fields=create('div','capSettingsFields');
    // Move original label/select nodes. Their exact values, change listeners,
    // keyboard behavior and stored-in-memory state stay with them.
    fields.append(...labels);display.append(fields);
    const resets=create('div','capSettingsResets');
    that(resetAppearance,'Reset theme and text size','थीम और पाठ का आकार रीसेट करें');
    that(resetReading.querySelector('strong')||resetReading,'Reset reading width and motion','पठन की चौड़ाई और गति रीसेट करें');
    resets.append(resetAppearance,resetReading);
    display.append(resets);
    previewStatus.textContent='';
    previewStatus.classList.add('capSettingsStatus');
    readingStatus.classList.add('capSettingsStatus');
    display.append(previewStatus,readingStatus);

    const language=section('capSettingsLanguage','Language','भाषा');
    const langSummary=create('p','capSettingsCurrentLanguage','Current: English','वर्तमान: हिंदी');
    language.append(langSummary,create('p','capSettingsHint','Use the language button in the header to switch. This browser remembers your choice.','भाषा बदलने के लिए ऊपर दिया बटन दबाएँ। यह ब्राउज़र आपकी पसंद याद रखता है।'),resetLanguage);

    const account=section('capSettingsPrivacyGroup','Account and privacy','खाता और गोपनीयता');
    account.append(create('p','capSettingsHint','You can browse as a guest. Registration, sign-in and online saving are unavailable.','अतिथि के रूप में सामग्री देखें। पंजीकरण, लॉगिन और ऑनलाइन सहेजना उपलब्ध नहीं है।'));
    const links=create('div','cap550-settingsList capSettingsLinks');
    const [profile,accountData,timetable]=rows;
    that(accountData.querySelector('b'),'Account & data','खाता और डेटा');
    that(accountData.querySelector('small'),'What is and is not kept when you browse as a guest','अतिथि उपयोग के दौरान क्या सहेजा जाता है और क्या नहीं');
    policy.id='capSettingsPrivacyLink';
    that(policy,'Privacy and account data','गोपनीयता और खाता डेटा');
    const privacyRow=create('p','capSettingsPrivacyLinkRow');
    privacyRow.append(policy);
    links.append(accountData);
    account.append(links,privacyRow,device);

    const other=section('capSettingsRelated','Related pages','संबंधित पृष्ठ');
    const shortcuts=create('div','capSettingsShortcutGrid cap550-settingsList');
    shortcuts.append(profile,timetable);other.append(shortcuts);
    const description=create('details','capSettingsAbout');
    description.append(create('summary','','About Capsicum Academy','शिमला मिर्च अकादमी के बारे में'));
    for(const p of Array.from(about.querySelectorAll('p')))description.append(p);
    other.append(description);

    page.replaceChildren(title,display,language,account,other);
    refresh('settings');
  }
  function refresh(pageName){
    if(pageName!=='settings')byId('view')?.classList.remove('capSettingsScreen');
    if(pageName==='settings'){
      const policy=byId('capSettingsPrivacyLink');
      if(policy)policy.href=locale.privacy();
      // A Settings route used to keep an English demo subtitle because it
      // returned early. Use the same localized identity as other routes.
      const caption=doc.querySelector('.brand small');
      if(caption)caption.textContent=locale.t('Farm intelligence','खेती की जानकारी');
    }
  }
  window.CAP_SETTINGS_POLISH=Object.freeze({renderSettings,refresh});
})();
