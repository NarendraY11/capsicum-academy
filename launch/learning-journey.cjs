'use strict';
// Public guest learning presentation. The textbook, questions, scores and writers remain canonical.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');

function journey(){
  const completed = new Map();
  const pendingLearning = new Set();
  const key = (id, variant) => id+'|'+variant;
  const labels = (en, hi) => (window.CAP_LOCALE?.get?.() || 'en')==='hi' ? hi : en;
  const viewLabel = (en, hi) => {
    const locale=window.CAP_LOCALE?.get?.() || 'en';
    return '<span lang="'+locale+'">'+h(labels(en,hi))+'</span>';
  };
  const guest = () => !window.CAP_SYNTH_STORAGE?.ready;
  function chapterTitle(){
    return el('lesson')?.querySelector('.cap517chapter > h3');
  }
  function focusTarget(node){
    if(!node)return;
    if(!node.matches('button,select,input,a[href]'))node.tabIndex=-1;
    node.focus({preventScroll:true});
    node.scrollIntoView({block:'start',behavior:'instant'});
  }
  function practiceCopy(){
    const c=by.get(chapter), control=el('mode'), status=el('practiceIntro');
    if(!c||!control||!status)return;
    const useHindi=(window.CAP_LOCALE?.get?.() || 'en')==='hi';
    const n=questions(c,mode).length;
    const count=useHindi ? n+' प्रश्न' : n+' '+(n===1?'question':'questions');
    control.options[0].textContent=labels('Bilingual check','द्विभाषी अभ्यास');
    control.options[1].textContent=labels('Extended paper','विस्तृत प्रश्नपत्र');
    status.lang=useHindi?'hi':'en';
    status.textContent=count+'. '+(questions(c,mode).some(q=>q.kind==='en')?labels('Includes English-only questions.','कुछ प्रश्न केवल अंग्रेज़ी में हैं।')+' ':'')+(guest()?labels('Answers and results stay in this tab only.','उत्तर और परिणाम इसी टैब तक सीमित हैं।'):'');
    const start=el('practiceStart'), discard=el('discardPractice');
    if(start){start.innerHTML=viewLabel('Start or resume chapter exam','अध्याय का अभ्यास शुरू करें या जारी रखें');start.hidden=!!attempt;}
    if(discard){discard.innerHTML=viewLabel('Discard unfinished exam','अधूरा अभ्यास हटाएँ');discard.hidden=!attempt||attempt.submitted;}
  }
  function notesAndActions(readingLabel){
    const title=chapterTitle(), article=title?.parentElement;
    if(!title||!article)return;
    const row=document.createElement('div');row.className='cap517-journey-actions';
    if(readingLabel){
      const select=readingLabel.querySelector('select');
      const caption=document.createElement('span');
      caption.innerHTML=viewLabel('Reading language','पढ़ने की भाषा');
      readingLabel.replaceChildren(caption,select);
      if(window.CAP_LOCALE)select.querySelector('option[value=both]').hidden=true;
      row.append(readingLabel);
    }
    for(const after of [false,true]){
      const jump=document.createElement('button');jump.type='button';
      if(!after)jump.id='cap517CheckJump';
      jump.innerHTML=viewLabel('Try the chapter check','अध्याय का छोटा अभ्यास करें');
      jump.addEventListener('click',()=>{if(!attempt)window.cap517Start();else focusTarget(el('exam').querySelector('#cap517Result,fieldset'))});
      if(after)article.querySelector('.v5links')?.before(jump);else row.append(jump);
    }
    title.after(row);
    const save=article.querySelector('[onclick="cap517SaveLearning()"]');
    if(save)save.innerHTML=guest()?viewLabel('Keep note in this tab','इस टैब में नोट रखें'):viewLabel('Save learning and assignment','अध्ययन और अभ्यास सहेजें');
    const msg=el('guestNote');
    if(msg)msg.hidden=!guest();
    practiceCopy();
  }
  function localizePaperText(p,modeLocale){
    // Missing translations remain the exact source quotation and retain the source language.
    if(modeLocale==='hi'&&p[1]==null)return '<span lang="en">'+h(p[0])+'</span>';
    return pair(p,modeLocale);
  }
  function focusReview(){focusTarget(el('exam')?.querySelector('#cap517Result'))}
  window.cap517ReviewChapter=()=>focusTarget(chapterTitle());
  window.cap517PresentationLanguage=next=>{
    const picker=el('language');
    if(!picker||!el('lesson')||!['en','hi','both'].includes(next))return;
    captureLearningDraft();
    // No mode coercion, question shuffle, answer deletion or chapter-address writes.
    language=next;picker.value=next;
    renderChapter();
    if(attempt)renderExam();
    else practiceCopy();
    refreshRevision();
  };
}

module.exports=function installLearningJourney(out){
  const file=path.join(out,'v5/education.js');let source=fs.readFileSync(file,'utf8');
  function edit(from,to){assert.equal(source.split(from).length,2,'Learning journey anchor drift: '+from.slice(0,100));source=source.replace(from,()=>to)}
  function line(start,newLine){
    const found=source.split('\n').filter(l=>l.startsWith(start));
    assert.equal(found.length,1,'Learning journey line drift: '+start);
    edit(found[0],newLine);
  }
  // Put the helper declarations (not a second scope) in the University closure.
  edit('let uiDrafts=null;',journey.toString().split('\n').slice(1,-1).join('\n')+'\nlet uiDrafts=null;');
  edit('lang==="en"?h(p[0]):h(p[0])+(p[1]===null?', 'lang==="en"?\'<span lang="en">\'+h(p[0])+\'</span>\':\'<span lang="en">\'+h(p[0])+\'</span>\'+(p[1]===null?');
  line('function feedback(q,answer,c)', 'function feedback(q,answer,c){const locale=q.kind==="en"?"en":language;return \'<div class="cap517-feedback"><p><b>\'+viewLabel(answer===0?"Correct":"Incorrect",answer===0?"सही":"गलत")+\'</b></p><p><b>\'+viewLabel("Correct answer:","सही उत्तर:")+\'</b> \'+localizePaperText(q.options[0],locale)+\'</p><p>\'+localizePaperText(q.why,locale)+\'</p><details><summary>\'+viewLabel("Source readings","संदर्भ")+\'</summary><ul>\'+refs(c)+\'</ul></details></div>\'}');
  edit('el("lesson").innerHTML=\'<article class="card cap517chapter">','const readingLabel=el("language")?.closest("label");\nel("lesson").innerHTML=\'<article class="card cap517chapter">');
  edit('window.CAP56Workspaces?.reader(document,c,language);restoreLearningNote();','window.CAP56Workspaces?.reader(document,c,language);notesAndActions(readingLabel);restoreLearningNote();');
  edit('This is self-recorded learning evidence, not field certification.</p><label','This is self-recorded learning evidence, not field certification.</p><p id="cap517guestNote">\'+viewLabel("Guest notes stay in this tab only. Reloading or closing it clears them.","अतिथि नोट केवल इसी टैब में रहते हैं। दोबारा लोड करने या टैब बंद करने पर मिट जाते हैं।")+\'</p><label');
  line('window.cap517SaveLearning=', 'window.cap517SaveLearning=async ()=>{captureLearningDraft();const status=el("learnOut"),id=chapter;if(guest()){status.innerHTML=viewLabel("Note kept in this tab only. Not saved to an account.","नोट इसी टैब में है। खाते में सहेजा नहीं गया।");return}const r=record(id),ok=await persist(id,{...r,read:el("read").checked,note:el("note").value.trim()});if(ok)draftStore()?.clearNote(id);if(chapter===id&&el("learnOut")===status){status.innerHTML=ok?viewLabel("Learning evidence saved.","अध्ययन प्रमाण सहेजा गया।"):viewLabel("Save not confirmed. Keep this tab open.","सहेजने की पुष्टि नहीं हुई। यह टैब खुला रखें।");refreshProgress()}};');
  line('function resetAttempt(){','function resetAttempt(){attempt=draftStore()?.getPaper(chapter,mode)||completed.get(key(chapter,mode))||null;if(attempt)renderExam();else{el("exam").innerHTML="";practiceCopy()}}');
  line('window.cap517Language=', 'window.cap517Language=()=>{const picker=el("language"),hadFocus=document.activeElement===picker;window.cap517PresentationLanguage(picker.value);if(hadFocus)picker.focus({preventScroll:true});window.CAP56ChapterRoute?.(chapter,language)};');
  line('window.cap517Mode=', 'window.cap517Mode=()=>{captureLearningDraft();mode=el("mode").value;resetAttempt();renderChapter()};');
  line('window.cap517Start=', 'window.cap517Start=()=>{captureLearningDraft();const c=by.get(chapter),qs=questions(c,mode);attempt=draftStore()?.getPaper(chapter,mode)||{id:chapter,mode,orders:qs.map(shuffle),answers:qs.map(()=>null),submitted:false};draftStore()?.paper(attempt);renderExam();focusTarget(el("exam").querySelector("fieldset"))};');
  line('window.cap517DiscardAttempt=', 'window.cap517DiscardAttempt=()=>{if(!attempt||attempt.submitted||!window.confirm(labels("Discard this unfinished assessment in this session?","इस टैब का अधूरा अभ्यास हटाएँ?")))return;draftStore()?.clearPaper(chapter,mode);resetAttempt();focusTarget(el("practiceStart").hidden?el("exam").querySelector("#cap517Result"):el("practiceStart"))};');
  line('function renderExam(){', 'function renderExam(){const c=by.get(attempt.id),qs=questions(c,attempt.mode),a=attempt;const s=a.submitted?score(c,a.mode,a.answers):null;const saved=!!a.saved,pending=pendingLearning.has(key(a.id,a.mode));const allowed=a.submitted&&a.entitled&&!saved&&!pending&&!guest();const status=s?(saved?viewLabel("Result saved.","परिणाम सहेजा गया।"):pending?viewLabel("Saving result…","परिणाम सहेजा जा रहा है…"):(!a.entitled||guest())?viewLabel("Not saved. This result is available in this tab only.","सहेजा नहीं गया। यह परिणाम केवल इसी टैब में है।"):viewLabel("Not saved. You can save this result to your account.","सहेजा नहीं गया। आप परिणाम अपने खाते में सहेज सकते हैं।")):"";el("exam").innerHTML=(s?\'<section class="cap517-result" aria-labelledby="cap517Result"><h4 id="cap517Result">\'+viewLabel("Result: "+s.correct+" / "+s.total,"परिणाम: "+s.correct+" / "+s.total)+\'</h4><p id="cap517examOut" role="status">\'+status+\'</p><div class="v5links"><button type="button" onclick="cap517ReviewChapter()">\'+viewLabel("Review chapter","अध्याय फिर पढ़ें")+\'</button><button type="button" onclick="cap517Start()">\'+viewLabel("Try again","फिर कोशिश करें")+\'</button>\'+(el("chapter").selectedIndex+1<el("chapter").options.length?\'<button type="button" onclick="cap517Prev(1)">\'+viewLabel("Next chapter","अगला अध्याय")+\'</button>\':"")+\'\'+(allowed?\'<button type="button" id="cap517SaveResult" onclick="cap517SavePractice()">\'+viewLabel("Save result to account","परिणाम खाते में सहेजें")+\'</button>\':"")+\'</div></section>\':"")+\'<p id="cap517answered" role="status">\'+answeredLabel(a.answers.filter(x=>x!==null).length,qs.length)+\'</p>\'+qs.map((q,i)=>\'<fieldset class="cap517question" data-question-id="\'+h(q.id)+\'"><legend>\'+h(String(i+1)+". ")+localizePaperText(q.prompt,q.kind==="en"?"en":language)+\'</legend>\'+(q.kind==="en"?\'<p class="muted cap517-original">\'+viewLabel("English only","केवल अंग्रेज़ी")+\'</p>\':"")+a.orders[i].map((canonical,j)=>\'<label class="cap517option"><input type="radio" name="cap517q\'+i+\'" data-canonical="\'+canonical+\'" \'+(a.answers[i]===canonical?"checked ":"")+(a.submitted?"disabled ":"")+\'onchange="cap517Answer(\'+i+\',\'+canonical+\')"><span>\'+String.fromCharCode(65+j)+\'. \'+localizePaperText(q.options[canonical],q.kind==="en"?"en":language)+\'</span></label>\').join("")+(a.submitted?feedback(q,a.answers[i],c):"")+\'</fieldset>\').join("")+(s?"":\'<button type="button" onclick="cap517Submit()">\'+viewLabel("Submit chapter exam","उत्तर जाँचें")+\'</button><p id="cap517examOut" role="status"></p>\');practiceCopy()}');
  line('window.cap517Answer=', 'function answeredLabel(n,total){return viewLabel(n+" / "+total+" answered",n+" / "+total+" के उत्तर")}\nwindow.cap517Answer=(i,j)=>{if(!attempt||attempt.submitted||!Number.isInteger(i)||i<0||i>=attempt.answers.length||![0,1,2,3].includes(j))return;attempt.answers[i]=j;draftStore()?.paper(attempt);el("answered").innerHTML=answeredLabel(attempt.answers.filter(x=>x!==null).length,attempt.answers.length);const field=el("exam").querySelectorAll("fieldset")[i];field.removeAttribute("aria-describedby");field.querySelectorAll("[aria-invalid]").forEach(x=>x.removeAttribute("aria-invalid"));el("examOut").textContent=""};');
  line('window.cap517Submit=', 'window.cap517Submit=()=>{if(!attempt||attempt.submitted)return;const c=by.get(attempt.id),s=score(c,attempt.mode,attempt.answers);if(!s){const i=attempt.answers.indexOf(null),field=el("exam").querySelectorAll("fieldset")[i],first=field?.querySelector("input");el("examOut").innerHTML=viewLabel("Answer every question before submitting.","उत्तर जाँचने से पहले सभी प्रश्नों के जवाब दें।");if(field&&first){field.setAttribute("aria-describedby","cap517examOut");first.setAttribute("aria-invalid","true");focusTarget(first)}return}attempt.submitted=true;attempt.entitled=!guest();draftStore()?.clearPaper(attempt.id,attempt.mode);completed.set(key(attempt.id,attempt.mode),attempt);renderExam();focusReview();if(attempt.entitled)void window.cap517SavePractice()};\nwindow.cap517SavePractice=async ()=>{const paper=attempt;if(!paper?.submitted||!paper.entitled||paper.saved||guest())return;const id=paper.id,k=key(id,paper.mode);if(pendingLearning.has(k))return;pendingLearning.add(k);const b=el("SaveResult");if(b)b.disabled=true;const status=el("examOut");if(status)status.innerHTML=viewLabel("Saving result…","परिणाम सहेजा जा रहा है…");let ok=false;try{const r=record(id),a={at:new Date().toISOString(),mode:paper.mode,answers:[...paper.answers]};ok=await persist(id,{...r,attempts:[...r.attempts,a].slice(-10)});if(ok)paper.saved=true;}catch{ok=false;}finally{pendingLearning.delete(k);if(attempt===paper&&el("exam")){renderExam();if(!ok)el("examOut").innerHTML=viewLabel("Save not confirmed. Your result is still available in this tab.","सहेजने की पुष्टि नहीं हुई। परिणाम इसी टैब में उपलब्ध है।");focusReview()}if(ok&&el("progress")){refreshProgress();refreshRevision();}}};');
  edit('el("lesson").scrollIntoView({block:"start"})};\nwindow.cap517Gloss', 'focusTarget(chapterTitle())};\nwindow.cap517Gloss');
  edit('Unfinished notes and assessments are retained in this tab while switching chapters or modes. Reloading or closing the tab may lose them. No automatic save or submission; Phase A HOLD applies.', 'Guest notes and answers stay in this tab only. Reloading or closing the tab clears them. / <span lang="hi">अतिथि नोट और उत्तर इसी टैब में हैं। दोबारा लोड करने या टैब बंद करने पर मिट जाते हैं।</span>');
  edit('onclick="cap517Start()">Start or resume chapter exam', 'id="cap517practiceStart" onclick="cap517Start()">Start or resume chapter exam');
  edit('onclick="cap517DiscardAttempt()">Discard unfinished exam', 'id="cap517discardPractice" onclick="cap517DiscardAttempt()">Discard unfinished exam');
  edit('<p id="cap517examSummary"></p>','<p id="cap517practiceIntro"></p><p id="cap517examSummary"></p>');
  edit('<h3>Chapter examination · अध्याय परीक्षा</h3><label>Paper mode<select id="cap517mode"','<h3>\'+viewLabel("Chapter practice","अध्याय अभ्यास")+\'</h3><label>\'+viewLabel("Paper mode","प्रश्नपत्र का प्रकार")+\'<select id="cap517mode"');
  fs.writeFileSync(file,source);
  fs.appendFileSync(path.join(out,'v5/ux/ui.css'),'\n/* Guest reading-to-practice journey */\n#view .cap517-journey-actions{display:flex;gap:12px;flex-wrap:wrap;align-items:end;margin:12px 0}#view .cap517-journey-actions label{display:grid;gap:4px;margin:0}#view .cap517-journey-actions>*{flex:1 1 9rem;min-width:0}#view .cap517-journey-actions :is(button,select),#view #cap517exam button{min-height:44px}#view #cap517lesson h3,#view #cap517Result,#view .cap517question,#view .cap517question input{scroll-margin-top:100px;scroll-margin-bottom:90px}#view .cap517-feedback{border-inline-start:3px solid var(--accent);padding-inline:12px}#view .cap517-original{font-weight:650}#view .cap517-result{border-block-end:1px solid var(--line);padding-block:8px 12px}\n');
};
