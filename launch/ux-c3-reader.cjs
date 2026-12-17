'use strict';
// Only touch generated reader presentation. Original chapter bodies, assignments,
// exam mappings, storage adapters and source reader remain the release baseline.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

// This function is embedded in the existing workspace module, not run at build time.
function readerTools(doc, article, sections, chapter, outline) {
  const title = article.querySelector('h3');
  const create = (tag, cls, text, lang) => {
    const el = doc.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    if (lang) el.lang = lang;
    return el;
  };
  const jump = (text, lang, target) => {
    const button = create('button', 'ux56-button uxc3-jump', text, lang);
    button.type = 'button';
    button.addEventListener('click', () => {
      target.tabIndex = -1;
      target.focus({preventScroll: true});
      target.scrollIntoView({block: 'start', behavior: 'instant'});
    });
    return button;
  };
  // Jump to the original body instead of switching modes or rerendering notes.
  // Headings and counts may differ: never assume that paragraph N translates N.
  if (sections.length === 2) {
    const choices = create('div', 'uxc3-languages');
    choices.setAttribute('role', 'group');
    choices.setAttribute('aria-label', 'Jump to text / पाठ पर जाएँ');
    for (const sec of sections) {
      choices.append(jump(sec.lang === 'hi' ? 'हिंदी में पढ़ें' : 'Read English',
                          sec.lang, sec.querySelector('h4')));
    }
    outline.before(choices);
  } else if (sections[0].lang === 'hi' && chapter.hi.length === 4 &&
             chapter.en.length === 5 && chapter.en[4]) {
    // The Hindi-only source omits the English fifth section. Offer the original
    // verbatim, clearly labelled, rather than claiming a reviewed translation.
    const note = create('details', 'uxc3-limits');
    note.append(create('summary', '', 'सामान्य गलतियाँ और सीमाएँ (अंग्रेज़ी में)', 'hi'),
                create('p', '', chapter.en[4], 'en'));
    outline.before(note);
  }
  if (title) {
    for (const sec of sections) {
      const back = jump(sec.lang === 'hi' ? 'अध्याय की शुरुआत पर जाएँ' : 'Back to chapter start',
                        sec.lang, title);
      back.className += ' uxc3-back';
      sec.append(back);
    }
  }
  // Keep native chapter semantics, including the selected level filter.
  const picker = doc.getElementById('cap517chapter');
  if (picker && picker.selectedIndex >= 0) {
    const prev = article.querySelector('[data-uxc3-step="prev"]');
    const next = article.querySelector('[data-uxc3-step="next"]');
    if (prev) prev.disabled = picker.selectedIndex === 0;
    if (next) next.disabled = picker.selectedIndex === picker.options.length - 1;
  }
}

const css = `
/* Reader-only UX-C3: use C2 tokens and existing large-text defaults. */
@media screen {
  #cap517lesson :is(h3,h4) {scroll-margin-top:6rem}
  #cap517lesson .uxc3-languages {display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}
  #view #cap517lesson .uxc3-jump {
    min-height:44px;min-width:44px;max-width:100%;padding:9px 12px;
    line-height:1.5;white-space:normal;overflow-wrap:anywhere;
    text-align:center;font-size:1rem;font-weight:650;
    background:var(--c2-panel)!important;color:var(--c2-accent)!important;
    border:1px solid var(--c2-accent)!important;
  }
  #view #cap517lesson .uxc3-languages .uxc3-jump {flex:1 1 8rem}
  #view #cap517lesson .uxc3-back {margin-block:4px 12px}
  #view #cap517lesson .uxc3-limits {margin-top:8px}
  #view #cap517lesson .uxc3-limits summary {
    min-height:44px;line-height:1.6;color:var(--c2-accent);overflow-wrap:anywhere;
  }
  #view #cap517lesson :is(h3,h4)[tabindex="-1"]:focus,
  #view #cap517lesson :is(.uxc3-jump,.uxc3-limits summary):focus-visible {
    outline:3px solid var(--c2-focus)!important;outline-offset:3px
  }
  #view #cap517lesson [data-uxc3-step]:disabled {
    color:var(--c2-muted)!important;background:var(--c2-raised)!important;
    border:1px dashed var(--c2-muted)!important;opacity:1
  }
}
@media print {#cap517lesson .uxc3-jump {display:none}}
`;

module.exports = function installReader(out) {
  function transform(file, pairs) {
    const name = path.join(out, file);
    let source = fs.readFileSync(name, 'utf8');
    for (const [anchor, replacement] of pairs) {
      assert.equal(source.split(anchor).length, 2, 'UX-C3 reader anchor drift: ' + anchor.slice(0, 80));
      source = source.replace(anchor, () => replacement);
    }
    fs.writeFileSync(name, source);
  }
  const reader = 'function reader(doc,chapter,language){';
  const end = 'article.dataset.readerLanguage=language;return true';
  transform('v5/ux/workspaces.js', [
    [reader, readerTools.toString() + '\n' + reader],
    [end, 'readerTools(doc,article,sections,chapter,outline);' + end]
  ]);
  const advance = 'el("chapter").value=opts[i+delta].value;cap517ChangeChapter()';
  transform('v5/education.js', [
    ['<button type="button" onclick="cap517Prev(-1)">', '<button type="button" data-uxc3-step="prev" onclick="cap517Prev(-1)">'],
    ['<button type="button" onclick="cap517Prev(1)">', '<button type="button" data-uxc3-step="next" onclick="cap517Prev(1)">'],
    [advance, advance + ';const heading=el("lesson").querySelector(".cap517chapter > h3");if(heading){heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:"start",behavior:"instant"})}'],
    ['Readings, questions and glossary are available offline after the release cache installs. External publisher links need internet. Save and export combined backup to protect your learning records.',
     'Online reading only. Guest notes and answers may be lost when you close or reload this tab. / <span lang="hi">अध्ययन के लिए इंटरनेट चाहिए। टैब बंद करने या दोबारा लोड करने पर अतिथि के नोट्स और उत्तर खो सकते हैं।</span>'],
    ['Last 10 completed attempts per chapter are retained locally.',
     'Guest attempts are not saved to an account. / <span lang="hi">अतिथि के प्रयास किसी खाते में सहेजे नहीं जाते।</span>'],
    ['Learning evidence saved locally.', 'Learning evidence saved.'],
    ['Result saved locally.', 'Result saved.']
  ]);
  fs.appendFileSync(path.join(out,'v5/ux/ui.css'), css);
};
