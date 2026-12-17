'use strict';

// Presentation-only additions to the generated guest build. Do not copy these
// transforms to the historical app, change calculations, or change write rules.
function pair(en, hi) {
  if (globalThis.CAP_LOCALE?.pair) return globalThis.CAP_LOCALE.pair(en, hi);
  const esc = value => String(value).replace(/[&<>"]/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'
  })[c]);
  return '<span lang="en">' + esc(en) + '</span> / <span lang="hi">' + esc(hi) + '</span>';
}

const definePair = 'const uxc4AgPair=' + pair.toString() + ';\n';
const call = (en, hi) => 'uxc4AgPair(' + JSON.stringify(en) + ',' + JSON.stringify(hi) + ')';
const html = (en, hi) => "'+" + call(en, hi) + "+'";
const profileButton = ['Apply planning values', 'योजना के मान लागू करें'];
const noSave = ['Applied to the production plan and older cost estimate in this tab only. Not saved online. The Narwal commercial DPR is unchanged.', 'मान केवल इस टैब की फसल योजना और पुराने लागत अनुमान में लागू हुए। ऑनलाइन नहीं सहेजे गए। नरवल की विस्तृत परियोजना रिपोर्ट (DPR) नहीं बदली।'];
const save = ['Saved online. The production plan and older cost estimate changed. The Narwal commercial DPR is unchanged.', 'ऑनलाइन सहेजा गया। फसल योजना और पुराना लागत अनुमान बदले। नरवल की विस्तृत परियोजना रिपोर्ट (DPR) नहीं बदली।'];
const evidence = ['HOLD: The current approved label must be verified for the exact crop and use. If the label is missing or unconfirmed, do not act on a listing.', 'रोक: इसी फसल और उपयोग के लिए वर्तमान अनुमोदित लेबल की पुष्टि करें। लेबल न मिले या पुष्टि न हो, तो सूची देखकर कार्रवाई न करें।'];
const resultHold = ['HOLD: This observation does not establish the cause. No treatment is selected or authorized.', 'रोक: इस अवलोकन से कारण की पुष्टि नहीं होती। कोई उपचार चुना या अधिकृत नहीं किया गया है।'];

exports.apply = ({edit, one}) => {
  edit('v5/shell.js', source => {
    let s = one(source, 'function status(id,t)', definePair + 'function status(id,t)');
    const intro = 'Apply production area and accepted yield to DPR explicitly; other cost assumptions remain unchanged. Guest values are examples or unsaved inputs, not saved farm records. / अतिथि के मान उदाहरण या बिना सहेजे इनपुट हैं।';
    s = one(s, intro, html(
      'Apply covered area and expected harvest to the production plan and older cost estimate. Guest changes stay in this tab. To use these assumptions in Business → Narwal commercial DPR, enter them there separately: use gross tonnes per acre (not total tonnes) and state your expected acceptance percentage.',
      'ढका क्षेत्र और अनुमानित कटाई फसल योजना और पुराने लागत अनुमान में लागू करें। अतिथि के बदलाव इस टैब तक रहते हैं। व्यवसाय → नरवल की विस्तृत परियोजना रिपोर्ट (DPR) में मान अलग से भरें: कुल टन के बजाय प्रति एकड़ कुल कटाई (टन) और अनुमानित स्वीकार प्रतिशत लिखें।'
    ));
    s = one(s, '<button onclick="cap5Profile()">Save profile and apply to DPR</button>',
      '<button id="uxc4-profile-apply" onclick="cap5Profile()">' + html(...profileButton) + '</button>');
    const oldStatus = 'status("v5profileStatus",(await (window.CAP_SYNTH_STORAGE?.ready?CAP_SYNTH_STORAGE.save():save()))===true?"Profile and DPR assumptions saved. Review all other cost assumptions.":"Not persisted. Export backup before leaving.")';
    const newStatus = 'const saved=(await (window.CAP_SYNTH_STORAGE?.ready?CAP_SYNTH_STORAGE.save():save()))===true;' +
      'const result=el("v5profileStatus");if(result)result.innerHTML=saved?' + call(...save) + ':' + call(...noSave);
    return one(s, oldStatus, newStatus);
  });

  edit('v5/ledger.js', source => {
    let s = one(source, 'const D=CAP5_LEDGER_SPEC,', definePair + 'const D=CAP5_LEDGER_SPEC,');
    s = one(s, 'New typed entries share the same IndexedDB database and combined backup.', html(
      'Guest mode does not show or save private farm records. Online records require an active account.',
      'अतिथि मोड निजी खेत रिकॉर्ड न दिखाता है, न सहेजता है। ऑनलाइन रिकॉर्ड के लिए सक्रिय खाता चाहिए।'
    ));
    s = one(s, '/* V5.2.1 source-linked farm finance model; planning assumptions only. */\n(function(){',
      '/* V5.2.1 source-linked farm finance model; planning assumptions only. */\n(function(){\n' + definePair);
    s = one(s, 'e("status").textContent="Calculated — not saved until you choose Save assumptions."',
      'e("status").innerHTML=window.CAP_SYNTH_STORAGE?.ready?' +
      call('Calculated. These assumptions are not saved yet.', 'गणना पूरी हुई। ये मान अभी सहेजे नहीं गए हैं।') + ':' +
      call('Calculated for this tab. Guests cannot save assumptions online.', 'इस टैब के लिए गणना हुई। अतिथि मान ऑनलाइन नहीं सहेज सकते।'));
    s = one(s, 'e("status").textContent="Storage failed; assumptions not saved."',
      'e("status").innerHTML=window.CAP_SYNTH_STORAGE?.ready?' +
      call('Online save not confirmed. Assumptions not saved.', 'ऑनलाइन सहेजने की पुष्टि नहीं हुई। मान नहीं सहेजे गए।') + ':' +
      call('Not saved. Online saving needs an active account.', 'सहेजा नहीं गया। ऑनलाइन सहेजने के लिए सक्रिय खाता चाहिए।'));
    return one(s, 'e("status").textContent="Planning assumptions saved locally; included in combined backup."',
      'e("status").innerHTML=' + call('Planning assumptions saved online.', 'योजना के मान ऑनलाइन सहेजे गए।'));
  });

  edit('v5/ux/workbenches.js', source => {
    const anchor = ' function symptomPanel(doc,source,ctx)';
    let s = one(source, anchor, definePair + anchor);
    s = one(s, "sec.append(el('h3','','Start with what you see / दिखाई देने वाले लक्षण'),el('p','ux56-desc','Select an observation to read the existing inspection guidance. This is not automated diagnosis or treatment advice.'));",
      "const heading=el('h3');heading.innerHTML=" + call('Start with what you see', 'दिखाई देने वाले लक्षण से शुरू करें') +
      ";const scope=el('p','ux56-desc');scope.innerHTML=" + call('Choose a visible symptom to compare observations. This does not diagnose a problem or authorize treatment.', 'अवलोकन की तुलना के लिए दिखाई देने वाला लक्षण चुनें। इससे निदान नहीं होता और उपचार की अनुमति नहीं मिलती।') +
      ';sec.append(heading,scope);');
    s = one(s, "out.setAttribute('role','status');out.textContent='No observation selected / अवलोकन चुनें';",
      "out.innerHTML=" + call('Choose an observation to see its inspection notes.', 'निरीक्षण के नोट देखने के लिए एक लक्षण चुनें।') + ';');
    s = one(s, "out.replaceChildren(el('h4','',row[1]),el('p','',row[2]),el('p','ux56-hold','HOLD: confirm cause and applicable evidence independently. No treatment is selected.'));",
      "const title=el('h4','uxc4-symptom-heading');const [en,hi]=row[1].split(' / ');title.innerHTML=uxc4AgPair(en,hi||en);" +
      "const hold=el('p','ux56-hold');hold.innerHTML=" + call(...resultHold) + ';' +
      "const notes=el('p','ux56-desc');notes.innerHTML=" + call('Original inspection notes (English)', 'निरीक्षण के मूल नोट (अंग्रेज़ी में)') + ';' +
      "const body=el('p','',row[2]);body.lang='en';const back=button('','',()=>{const choice=[...grid.children].find(b=>b.dataset.observation===id);if(choice)ctx.jump(choice)},'ux56-button');" +
      'back.innerHTML=' + call('Back to symptom choices', 'लक्षणों की सूची पर लौटें') + ';out.replaceChildren(title,hold,notes,body,back);');
    s = one(s, "const b=button(en,hi,()=>select(row[0]));b.dataset.observation=row[0];",
      "const b=button(en,hi,()=>{if(select(row[0]))ctx.jumpId('ux57-observation')});b.dataset.observation=row[0];b.setAttribute('aria-controls','ux57-observation');");
    return one(s, "else if(['photos','pesticides'].includes(page)){const d=el('details','ux57-labdrawer');",
      "else if(['photos','pesticides'].includes(page)){if(page==='pesticides'){const note=el('p','ux56-hold');note.id='uxc4-evidence-hold';note.innerHTML=" + call(...evidence) + ";wrap.append(note)}const d=el('details','ux57-labdrawer');");
  });

  // Journal downloads are local copies, not online saves or restore files.
  edit('index.html', source => {
    const localized = (en, hi) => '$' + '{(' + pair.toString() + ')(' +
      JSON.stringify(en) + ',' + JSON.stringify(hi) + ')}';
    let s = one(source, '<button onclick="addLog()">Save journal entry</button>',
      '<p id="uxc4-journal-scope" class="muted">' + localized(
        'Guest entries added here stay in this tab until you close or reload it. Downloads are copies, not online saves.',
        'यहाँ जोड़ी गई अतिथि प्रविष्टियाँ टैब बंद करने या फिर से खोलने तक इसी टैब में रहती हैं। डाउनलोड केवल प्रतियाँ हैं, ऑनलाइन सहेजे गए रिकॉर्ड नहीं।'
      ) + '</p><button onclick="addLog()">' + localized('Add journal entry', 'डायरी में जोड़ें') + '</button>');
    s = one(s, '<h3>Backup your learning</h3><p>R2 HOLD: progress, notes and journal changes are temporary. Export a private draft before closing. Do not clear storage.</p>',
      '<h3>' + localized('Draft download and file validation', 'ड्राफ़्ट डाउनलोड और फ़ाइल जाँच') + '</h3><p>' + localized(
        'Export CSV copies the journal. A JSON draft can include other changes made in this tab. Neither file restores data in this version.',
        'CSV में डायरी की प्रति मिलती है। JSON ड्राफ़्ट में इस टैब के दूसरे बदलाव भी हो सकते हैं। इस संस्करण में किसी भी फ़ाइल से डेटा बहाल नहीं होता।'
      ) + '</p>');
    s = one(s, 'onclick="cap5ExportLegacy()">Export backup</button><label>Inspect backup (no import)<input',
      'onclick="cap5ExportLegacy()">' + localized('Download draft (not restorable)', 'ड्राफ़्ट डाउनलोड करें (बहाली नहीं)') + '</button><label>' +
      localized('Validate JSON (no restore)', 'JSON जाँचें (बहाली नहीं)') + '<input');
    return one(s, 'onclick="exportLog()">Export CSV</button>', 'onclick="exportLog()">' + localized('Export CSV', 'CSV निकालें') + '</button>');
  });

  edit('v5/ux/ui.css', source => source + '\n#view #ux57-observation {scroll-margin-top:96px}\n' +
    '#view .uxc4-symptom-heading:focus {outline:3px solid var(--c2-focus);outline-offset:3px}\n' +
    '@media(forced-colors:active){#view .uxc4-symptom-heading:focus{outline-color:Highlight}}\n');
};
