'use strict';
// Pinned public-only UI transformations; original source and historical tests stay intact.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const ui=[
  [
    "ctx.page==='farm5'?'Farm workbench':ctx.page==='cloud'?'Your account and records':group?group[1]:'Page shortcuts'",
    "ctx.page==='farm5'?'Farm workbench':ctx.page==='cloud'?'Your account and records':(pageTitles[ctx.page]||ctx.title(ctx.page))"
  ],
  [
    " const stages=",
    " const pageTitles={learn:'Learning pathway / अध्ययन मार्ग',mastery:'Practice and examinations / अभ्यास और परीक्षा',plan:'Study schedule / अध्ययन समय-सारणी',playbook:'Field handbook / खेत मार्गदर्शिका',videos:'Learning videos / अध्ययन वीडियो',library:'Knowledge library / ज्ञान संग्रह',globalgrow:'Global growing research / वैश्विक खेती अनुसंधान',production50:'Crop production / फसल उत्पादन',calendar:'Crop calendar / फसल कैलेंडर',journal:'Farm journal / खेत डायरी',hybrid:'Hybrid selection / संकर चयन',rotation:'Crop rotation / फसल चक्र',tools:'Farm calculators / खेत गणक',launch:'Farm readiness / खेत की तैयारी',photos:'Compare plant symptoms / पौध लक्षण तुलना',pesticides:'Crop protection evidence / फसल सुरक्षा प्रमाण',equipment:'Engineering and procurement / अभियांत्रिकी और खरीद',market:'Markets and buyers / बाजार और खरीदार',subsidy:'Subsidy evidence / अनुदान प्रमाण',training:'Training resources / प्रशिक्षण संसाधन',lesson:'Lesson / पाठ'};\n const stages="
  ],
  [
    "panel.append(heading);if(descriptions[ctx.page])",
    "if(pageTitles[ctx.page]){const parts=pageTitles[ctx.page].split(' / ');heading.textContent=parts[0]+' / ';const hi=element('span','',parts[1]);hi.lang='hi';heading.append(hi)}panel.append(heading);if(descriptions[ctx.page])"
  ],
  [
    "const prefs=element('div','ux56-subnav');for(const k of ['settings','cloud'])",
    "const prefs=element('div','ux56-subnav');for(const k of (byId('cap550SettingsButton')?[]:['settings','cloud']))"
  ],
  [
    "n.append(prefs);}",
    "if(prefs.childElementCount)n.append(prefs);}"
  ],
  [
    "const wrap=element('details','ux56-learning');wrap.open=false;wrap.append(element('summary','','Browse curriculum · 598 topics / अध्ययन मार्ग'));",
    "const wrap=element('section','ux56-learning');const disclosure=element('details','uxc1-catalogue-results');disclosure.append(element('summary','','Browse all 598 topics and filters / सभी विषय और फ़िल्टर'));"
  ],
  [
    "wrap.append(desc);const form=",
    "disclosure.append(desc);const form="
  ],
  [
    "labelled('Find a topic / विषय खोजें',search);const sel=",
    "labelled('Find a topic / विषय खोजें',search);const searchLabel=form.lastElementChild;searchLabel.className='uxc1-search-label';wrap.append(searchLabel);search.addEventListener('input',()=>{disclosure.open=true});const sel="
  ],
  [
    "wrap.append(form);const stats=",
    "disclosure.append(form);const stats="
  ],
  [
    "wrap.open=false;ctx.openChapter(native)",
    "disclosure.open=false;ctx.openChapter(native)"
  ],
  [
    "wrap.open=false;ctx.openTarget(ctx.exactTargets.get(r.review_key))",
    "disclosure.open=false;ctx.openTarget(ctx.exactTargets.get(r.review_key))"
  ],
  [
    "wrap.append(stats,list,more);panel.append(wrap);draw()",
    "disclosure.append(stats,list,more);wrap.append(disclosure);panel.insertBefore(wrap,panel.querySelector('.ux56-mainaction'));draw()"
  ]
];
const integration=[
  [
    "tools.open=true;",
    "tools.open=false;"
  ],
  [
    "if(duplicates.length){for(const n of duplicates)tools.append(n);const after=page==='home'?host.querySelector('.cap540-next'):page==='education5'?host.querySelector('#cap517-university'):null;if(after?.after)after.after(tools);else intro.append(tools)}",
    "if(duplicates.length){for(const n of duplicates)tools.append(n);const after=page==='home'?host.querySelector('.cap540-next'):page==='education5'?host.querySelector('#cap517-university'):null;if(after?.after)after.after(tools);else host.append(tools)}\n // Task directories on secondary pages are supplementary; keep their original controls mounted.\n if(!['home','farm5','education5','atlas','dpr'].includes(page)){const journey=intro.querySelector(':scope > .ux56-journey');if(journey){const extra=doc.createElement('details'),label=doc.createElement('summary');extra.className='ux58-page-tools uxc1-related-tasks';label.textContent='Related tasks / संबंधित कार्य';extra.append(label,journey);host.append(extra)}}"
  ]
];
const css="\n/* UX-C1: generated online interface only; no hidden scientific notices or data controls. */\n#view .ux56-intro{margin-bottom:12px}\n#view .ux56-intro .ux56-heading span[lang=hi]{font-size:.86em;font-weight:600}\n#view .uxc1-search-label{display:grid;gap:5px;color:var(--ux56-text);font-size:.9rem;font-weight:650;min-width:0}\n#view .uxc1-search-label input{width:100%;min-width:0;min-height:44px;padding:10px 12px;border:1px solid var(--ux56-line);border-radius:10px;background:var(--ux56-surface);color:var(--ux56-text)}\n#view .uxc1-catalogue-results{margin:6px 0 12px}\n#view .uxc1-catalogue-results>summary{cursor:pointer;min-height:44px;display:flex;align-items:center;padding:8px 10px;border:1px solid var(--ux56-line);border-radius:10px;color:var(--ux56-text);background:var(--ux56-surface);font-size:.88rem;font-weight:650}\n#view .uxc1-catalogue-results[open]>summary{margin-bottom:8px}\n#view .ux56-learning{margin-bottom:10px}\n#view .uxc1-search-label input:focus-visible,#view .uxc1-catalogue-results>summary:focus-visible{outline:3px solid var(--ux56-accent);outline-offset:2px}\n#view .ux58-page-tools:not([open]){background:transparent}\n#view .uxc1-related-tasks .ux56-journey{margin-top:4px}\n@media(max-width:600px){#view .ux56-intro .ux56-heading{line-height:1.25}#view .ux56-desc{line-height:1.55}#view .uxc1-search-label input{font-size:16px}}\n";
// Scope and guest scenario labels, verified against the production source.
ui.push(...[
  [
    "wrap.append(searchLabel);search.addEventListener('input'",
    "wrap.append(searchLabel);const coreCount=root.CAP517_DATA?.chapters?.length;const scope=bilingual('p','ux56-desc',Number.isInteger(coreCount)?`${coreCount} core textbook chapters; 598 indexed topics include additional material. / ${coreCount} मुख्य पाठ्यपुस्तक अध्याय; 598 विषयों में अतिरिक्त सामग्री भी शामिल है।`:'The topic index includes core textbook and supplementary material. / विषय सूची में मुख्य पाठ्यपुस्तक और पूरक सामग्री शामिल है।');scope.id='uxc1CurriculumScope';wrap.append(scope);search.addEventListener('input'"
  ]
]);
const shell=[
  [
    "<h1>Today at your farm</h1><div class=\"cap540-overview\">",
    "<h1>Farm planning scenario / खेत योजना</h1><p class=\"muted\" id=\"uxc1ScenarioNotice\">Planning assumptions, not measured farm records. Guest values are examples or unsaved session inputs. / योजना के अनुमान, वास्तविक खेत रिकॉर्ड नहीं।</p><div class=\"cap540-overview\">"
  ],
  [
    "<h2>Shared planning profile</h2><p>Apply production area and accepted yield to DPR explicitly; other cost assumptions remain unchanged.</p>",
    "<h2>Shared planning profile</h2><p>Apply production area and accepted yield to DPR explicitly; other cost assumptions remain unchanged. Guest values are examples or unsaved inputs, not saved farm records. / अतिथि के मान उदाहरण या बिना सहेजे इनपुट हैं।</p>"
  ],
  [
    "[\"cloud\",\"Data & backup\",\"Protect and recover your records\"]",
    "[\"cloud\",\"Account & data\",\"Guest access, online saving and privacy\"]"
  ],
  [
    "<button type=\"button\" class=\"secondary\" onclick=\"go(\\'cloud\\')\">Open data & backup</button>",
    "<p><a href=\"./online/privacy.html\">Privacy and account data / गोपनीयता और खाता डेटा</a></p>"
  ]
];
module.exports=function(out){function edit(file,pairs){const p=path.join(out,file);let s=fs.readFileSync(p,'utf8');for(const [a,b] of pairs){assert.equal(s.split(a).length,2,'UX-C1 anchor changed: '+a.slice(0,100));s=s.replace(a,b)}fs.writeFileSync(p,s)}edit('v5/ux/ui.js',ui);edit('v5/ux/integration.js',integration);edit('v5/shell.js',shell);fs.appendFileSync(path.join(out,'v5/ux/ui.css'),css)};
