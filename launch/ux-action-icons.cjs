'use strict';
// Generated guest UI only: one outline vocabulary and visual action hierarchy.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const leaf = '<path d="M20 4c-2 3-5 4-8 4a7 7 0 1 0 7 7c0-3 1-7 1-11zM4 20c3-4 7-7 12-9"/>';
const page = '<path d="M6 3h8l5 5v13H6zM14 3v6h5M9 13h7m-7 4h7"/>';
const actionGlyphs = {
  read: '<path d="M12 6v15M3 4h4a5 5 0 0 1 5 3 5 5 0 0 1 5-3h4v15h-4a5 5 0 0 0-5 2 5 5 0 0 0-5-2H3z"/>',
  outline: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  practice: '<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2m-6 8 2 2 4-4m-6 7h6"/>',
  note: page,
  prev: '<path d="m14 6-6 6 6 6"/>',
  next: '<path d="m10 6 6 6-6 6"/>',
  retry: '<path d="M4 10a8 8 0 1 1 1 7m-1-7V4m0 6h6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
};

const styles = `
/* Local action hierarchy, no changes to route layout or interaction. */
@media screen {
  #view .capActionGlyph {
    display:inline-block; inline-size:1.15em; block-size:1.15em;
    vertical-align:-.23em; margin-inline-end:.45em; flex:none;
  }
  #view #cap517lesson button.capGuestQuietCheck,
  #view #cap517discardPractice {
    min-height:44px; white-space:normal; overflow-wrap:anywhere;
    color:var(--c2-ink)!important; background:var(--c2-panel)!important;
    border:1px solid var(--c2-line)!important; box-shadow:none;
  }
  #view #cap517lesson button.capGuestQuietCheck:hover,
  #view #cap517discardPractice:hover {
    background:var(--c2-raised)!important; border-color:var(--c2-accent)!important;
  }
  #view #cap517lesson button.capGuestQuietCheck:focus-visible,
  #view #cap517discardPractice:focus-visible {
    outline:3px solid var(--c2-focus)!important; outline-offset:2px;
  }
  @media (forced-colors:active) {
    #view #cap517lesson button.capGuestQuietCheck:focus-visible,
    #view #cap517discardPractice:focus-visible {outline-color:Highlight!important}
  }
}
`;

module.exports = function installActionIcons(out) {
  function edit(file, anchor, next) {
    const target = path.join(out, file);
    const source = fs.readFileSync(target, 'utf8');
    assert.equal(source.split(anchor).length, 2, 'Pinned icon UI anchor: ' + anchor);
    fs.writeFileSync(target, source.replace(anchor, () => next));
  }

  const additional = Object.fromEntries(Object.entries(actionGlyphs)
    .map(([key, glyph]) => ['cap-action-' + key, glyph]));
  const names = JSON.stringify(Object.keys(actionGlyphs));
  const declaration = 'Object.assign(navGlyphs,' + JSON.stringify({
    atlas: leaf, clinic: leaf, cloud: page, ...additional,
  }) + ');';
  const api = 'Object.defineProperty(window,"CAP_GUEST_ACTION_ICON",{value:key=>'
    + names + '.includes(key)?navIcon("cap-action-"+key).replace(\'class="v5navicon"\',\'class="v5navicon capActionGlyph"\'):""});';
  const icon = 'function navIcon(k){';
  edit('v5/shell.js', icon, declaration + api + icon);

  // The same localized text and native handler remain on both chapter shortcuts.
  const jump = "if(!after)jump.id='cap517CheckJump';";
  edit('v5/education.js', jump, "jump.classList.add('capGuestQuietCheck');"+jump);
  const text = "jump.innerHTML=viewLabel('Try the chapter check'";
  edit('v5/education.js', text,
    "jump.innerHTML=(window.CAP_GUEST_ACTION_ICON?.('practice')||'')+viewLabel('Try the chapter check'");

  fs.appendFileSync(path.join(out,'v5/ux/ui.css'), styles);
};
