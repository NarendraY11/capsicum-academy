'use strict';
// Generated viewer metadata and presentation only. No change to education bodies,
// exams, storage, saved revision records, or canonical navigation handlers.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

function learnerFlowUi() {
  const focusCopy = Object.freeze({
    '0-0': ['Tell a polyhouse apart from the method used to grow plants: they are separate decisions.',
      'पॉलीहाउस जैसी सुरक्षा संरचना और पौधे उगाने की विधि में फर्क पहचानें। ये अलग निर्णय हैं।'],
    '0-4': ['Use the same area and yield units before comparing two estimates.',
      'दो अनुमानों की तुलना से पहले क्षेत्रफल और उपज की इकाइयाँ एक जैसी करें।'],
    '0-1': ['Identify the main plant parts so later lessons on how the plant works are easier to follow.',
      'पौधे के मुख्य भाग पहचानें, ताकि आगे उसकी कार्यप्रणाली समझ सकें।'],
    '0-2': ['Distinguish how plants make sugar, use it and lose water vapour.',
      'पौधे शर्करा कैसे बनाते और इस्तेमाल करते हैं, और जलवाष्प कैसे छोड़ते हैं—इनमें अंतर समझें।']
  });
  const prior = Object.freeze({'0-2':'0-1'});
  const originals = new WeakMap();
  let key = null;
  let queued = false;

  function capture(event) {
    const button = event.target?.closest?.('button');
    const row = button?.closest('article[data-cap-learner-result]');
    // Keyboard and assistive activation fire a trusted click with no pointer count.
    // Synthetic event replay and pointer taps do not carry a focus origin.
    key = event.isTrusted && event.detail === 0 && row ? row.dataset.capLearnerResult : null;
  }
  function take() {
    const result = key;
    key = null;
    return result;
  }
  function destination(result) {
    const title = document.getElementById('capLearnDashboardTitle');
    if (!result) return title;
    const row = Array.from(document.querySelectorAll('#capLearnDashboard article[data-cap-learner-result]'))
      .find(node => node.dataset.capLearnerResult === result);
    const button = row?.querySelector(':scope > button');
    const visible = el => el?.getClientRects().length && getComputedStyle(el).visibility === 'visible';
    return visible(button) && !button.disabled ? button :
      document.getElementById('capLearnTopicSearch') || title;
  }

  function restore(result, focus) {
    const target = destination(result);
    const row = result && target?.closest('article[data-cap-learner-result]');
    const style = getComputedStyle(document.documentElement);
    const padding = (parseFloat(style.scrollPaddingBlockStart)||0) +
      (parseFloat(style.scrollPaddingBlockEnd)||0);
    // If both the result title and button fit, retain that visual context too.
    // Native focus stays on the activated button even when a row is too tall.
    if (row && row.getBoundingClientRect().height <= innerHeight-padding-8) {
      row.scrollIntoView({block:'start',behavior:'instant'});
      target.focus({preventScroll:true});
    } else {
      focus(target);
    }
  }

  function guestRevision(root, hi) {
    const notice = root.querySelector('#cap517revision');
    const wrapper = notice?.closest('details');
    const summary = wrapper?.querySelector(':scope > summary');
    const description = wrapper?.querySelector(':scope > p');
    if (!notice || !summary || !description) return;
    if (window.CAP_SYNTH_STORAGE?.ready) {
      const original = originals.get(summary);
      if (original) {
        summary.textContent = original.summary;
        description.hidden = original.descriptionHidden;
        originals.delete(summary);
      }
      return;
    }
    if (!originals.has(summary)) originals.set(summary, {
      summary:summary.textContent, descriptionHidden:description.hidden
    });
    summary.textContent = hi ? 'अभ्यास की समीक्षा' : 'Practice review';
    description.hidden = true;
    const p = document.createElement('p');
    p.lang = hi ? 'hi' : 'en';
    p.textContent = hi
      ? 'खाते में सहेजी गई दोहराव सूची अतिथि के लिए उपलब्ध नहीं है। इसी टैब में अध्याय अभ्यास पर लौटकर उत्तरों की प्रतिक्रिया देखें। टैब दोबारा लोड करने या बंद करने पर ये उत्तर मिट जाएँगे।'
      : 'The saved revision list is unavailable to guests. Return to the chapter practice in this tab to review answer feedback. Reloading or closing the tab clears guest answers.';
    notice.replaceChildren(p);
  }

  function queueReader() {
    if (queued) return;
    queued = true;
    // Core refreshes its original revision contents synchronously after its mount
    // hook. Decorate only the rendered guest view, before a browser paint.
    queueMicrotask(() => {
      queued = false;
      const root = document.getElementById('view');
      if (root?.dataset.capLearnSurface !== 'reader') return;
      const id = root.querySelector('#cap517chapter')?.value;
      const article = root.querySelector('#cap517lesson > .cap517chapter');
      const heading = article?.querySelector(':scope > h3');
      const language = root.querySelector('#cap517language')?.value;
      const hi = language === 'hi' || (!['en','hi'].includes(language) && window.CAP_LOCALE?.get?.() === 'hi');
      guestRevision(root, hi);
      const contextualGuide = root.querySelector('#capLearnGuideReader');
      if (!heading || contextualGuide?.getClientRects().length ||
          !Object.hasOwn(focusCopy,id) || article.querySelector('#capLearnReaderCue')) return;
      const panel = document.createElement('div');
      panel.id = 'capLearnReaderCue';
      panel.dataset.capLearnerObjective = id;
      panel.lang = hi ? 'hi' : 'en';
      const p = document.createElement('p');
      const label = document.createElement('strong');
      label.textContent = hi ? 'इस अध्याय पर ध्यान दें: ' : 'Focus for this chapter: ';
      p.append(label, document.createTextNode(focusCopy[id][Number(hi)]));
      panel.append(p);

      const previous = Object.hasOwn(prior,id) &&
        window.CAP517_DATA?.chapters.find(c => c.id === prior[id]);
      if (previous?.title?.[Number(hi)]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.capLearnerPrior = previous.id;
        button.textContent = (hi ? 'वैकल्पिक पठन: ' : 'Optional reading: ') + previous.title[Number(hi)];
        button.addEventListener('click', () => window.cap517OpenChapter?.(previous.id));
        panel.append(button);
      }

      (article.querySelector('#capLearnReaderNav') || heading).after(panel);
    });
  }
  return Object.freeze({capture,take,restore,queueReader,reset:()=>{key=null;}});
}

const css = `
/* Scoped guided reading cues. Use the existing theme, focus ring, and controls. */
@media screen {
  #view #capLearnReaderCue {
    margin-block:8px 12px;padding:8px 10px;
    border-inline-start:3px solid var(--c2-accent);
    background:var(--c2-raised);color:var(--c2-ink);
    border-radius:6px;min-width:0;overflow-wrap:anywhere;
  }
  #view #capLearnReaderCue p{margin:0;font-size:.9rem;line-height:1.48}
  html[data-cap518-reading=large] #view #capLearnReaderCue p {font-size:1.06rem;line-height:1.55}
  #view #capLearnReaderCue button {
    display:block;min-height:44px;max-width:100%;margin-top:6px;padding:7px 10px;
    color:var(--c2-ink);background:var(--c2-panel);border:1px solid var(--c2-muted);
    text-align:start;white-space:normal;overflow-wrap:anywhere;
  }
  #view #capLearnReaderCue button:focus-visible {
    outline:3px solid var(--c2-focus);outline-offset:2px;
  }
}
@media print {#capLearnReaderCue{display:none}}
`;

module.exports = function installLearnerFlow(out) {
  function edit(file, pairs) {
    const name = path.join(out,file);
    let source = fs.readFileSync(name,'utf8');
    for (const [anchor,replacement] of pairs) {
      assert.equal(source.split(anchor).length,2,'Pinned learner-flow anchor: '+anchor);
      source=source.replace(anchor,()=>replacement);
    }
    fs.writeFileSync(name,source);
  }
  edit('v5/ux/ui.js',[
    ["const article=element('article','ux56-chapter');",
      "const article=element('article','ux56-chapter');article.dataset.capLearnerResult=r.review_key;"],
  ]);
  edit('v5/shell.js',[
    ['const capLearn=(', 'const capLearnerFlow=('+learnerFlowUi.toString()+')();\nconst capLearn=('],
    ["dash=el('section','capLearnDashboard','cap-learn-dashboard');",
      "dash=el('section','capLearnDashboard','cap-learn-dashboard');dash.addEventListener('click',capLearnerFlow.capture,true);"],
    ["delete host.dataset.capLearnSurface;root=dash=nav=search=summary=null;",
      "capLearnerFlow.reset();delete host.dataset.capLearnSurface;root=dash=nav=search=summary=null;"],
    ["api.go('education5');focus(document.getElementById('capLearnDashboardTitle'));",
      "const returnOrigin=capLearnerFlow.take();api.go('education5');capLearnerFlow.restore(returnOrigin,focus);"],
    ['window.CAP_LEARN_READER_NAV=()=>capLearn.readerNav();',
      'window.CAP_LEARN_READER_NAV=()=>{capLearn.readerNav();capLearnerFlow.queueReader();};'],
  ]);
  fs.appendFileSync(path.join(out,'v5/ux/ui.css'),css);
};
