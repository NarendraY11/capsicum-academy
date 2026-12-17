'use strict';

// Byte-level boundary for the presentation-only C5 candidate. Child browser suites
// separately assert that all existing content is still reachable through the UI.
const assert = require('node:assert/strict');
const child = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const C08 = 'c08caf6f982da44baf1420e93f43bf6a119a1ebb';
const C08_MANIFEST = '55dd46e2bec24c914cb848f4c6c15aca50ac0215f4543653f0c8f44f6536422c';
const baseline = path.resolve(process.argv[2] || '.uxc5-baseline');
const candidate = path.resolve(__dirname, '..');
const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const git = (root, ...args) => child.execFileSync('git', ['-C', root, ...args], {encoding:'utf8'});
const read = (root, file) => fs.readFileSync(path.join(root, file));

// Any exception must name a reviewed exact path, never an entire directory.
const editableSource = new Set([
  '.github/workflows/public-release.yml',
  '.github/workflows/operations.yml',
  'launch/build.cjs',
  'launch/test-ux-c1.py',
  'launch/test-ux-c2.py',
  'launch/test-online.py',
  'launch/test-public-matrix.py',
  'launch/test-learning-journey.py',
]);
const newSource = new Set([
  'launch/test-ux-c5-integrity.cjs',
  'launch/ux-action-icons.cjs',
  'launch/test-ux-action-icons.py',
  'launch/ux-settings-polish.cjs',
  'launch/ux-settings-polish.js',
  'launch/ux-settings-polish.css',
  'launch/test-settings-polish.py',
  'launch/learn-dashboard.cjs',
  'launch/test-learn-dashboard.py',
]);
const editableRelease = new Set([
  'public/index.html',
  'public/v5/shell.js',
  'public/v5/education.js',
  'public/v5/ux/ui.css',
  'public/v5/ux/ux-c2.css',
  'public/v5/ux/workbenches.js',
]);
const newRelease = new Set(['public/v5/ux/settings-polish.js']);

function source(root) {
  // CI compares committed paths; locally first stage only the reviewed exact files.
  // Other untracked files include disposable test screenshots and build products.
  const files = git(root, 'ls-files', '--cached', '-z').split('\0').filter(Boolean);
  const map = new Map();
  for (const file of files) {
    const absolute = path.join(root,file);
    const info = fs.lstatSync(absolute);
    assert.ok(info.isFile(), 'Unexpected source non-file: ' + file);
    map.set(file, sha(read(root,file)));
  }
  return map;
}

function released(repo) {
  const release = path.join(repo, 'release-online');
  const map = new Map();
  function walk(root) {
    for (const entry of fs.readdirSync(root, {withFileTypes:true})) {
      const absolute = path.join(root,entry.name);
      if (entry.isDirectory()) walk(absolute);
      else {
        assert.ok(entry.isFile(), 'Unexpected release non-file: ' + absolute);
        const file = path.relative(release,absolute).split(path.sep).join('/');
        map.set(file, sha(fs.readFileSync(absolute)));
      }
    }
  }
  walk(release);
  return map;
}

function compare(label, before, after, allowChange, allowNew) {
  const changed = [], added = [];
  for (const [file, checksum] of before) {
    assert.ok(after.has(file), label + ': removed ' + file);
    if (after.get(file)!==checksum) {
      assert.ok(allowChange.has(file), label + ': out-of-scope change: ' + file);
      changed.push(file);
    }
  }
  for (const file of after.keys()) if (!before.has(file)) {
    assert.ok(allowNew.has(file), label + ': out-of-scope new file: ' + file);
    added.push(file);
  }
  return {compared: before.size, sourceOrReleaseItems: after.size, removed:0, changed:changed.sort(), added:added.sort()};
}

assert.notEqual(baseline, candidate, 'Candidate and baseline must be separate checkouts');
assert.equal(git(baseline, 'rev-parse', 'HEAD').trim(), C08, 'Wrong immutable baseline');
assert.equal(sha(read(baseline, 'release-online-manifest.json')), C08_MANIFEST, 'Baseline build is not byte-equivalent to live C08');
const protectedSource = compare('Git content/storage/routes', source(baseline), source(candidate), editableSource, newSource);
const payload = compare('Final packaged output', released(baseline), released(candidate), editableRelease, newRelease);
// The only allowed compiled education.js differences are the exact decorative
// class and SVG prefix on existing shortcuts, plus two presentation mount hooks.
// No quiz, writer, calculation, or lesson payload bytes may differ.
const education = 'release-online/public/v5/education.js';
let expectedEducation = read(baseline, education).toString('utf8');
for (const [oldToken, newToken] of [
  ['window.cap517OpenChapter=id=>{if(!by.has(id))return;captureLearningDraft();',
   'window.cap517OpenChapter=id=>{if(!by.has(id))return;window.CAP_LEARN_BEFORE_CORE?.(id);captureLearningDraft();'],
  ['notesAndActions(readingLabel);restoreLearningNote();',
   'notesAndActions(readingLabel);window.CAP_LEARN_READER_NAV?.();restoreLearningNote();'],
  ["if(!after)jump.id='cap517CheckJump';", "jump.classList.add('capGuestQuietCheck');if(!after)jump.id='cap517CheckJump';"],
  ["jump.innerHTML=viewLabel('Try the chapter check'", "jump.innerHTML=(window.CAP_GUEST_ACTION_ICON?.('practice')||'')+viewLabel('Try the chapter check'"],
]) {
  assert.equal(expectedEducation.split(oldToken).length,2,'Incorrect exact pre-C5 education presentation token');
  expectedEducation = expectedEducation.replace(oldToken,() => newToken);
}
assert.equal(sha(read(candidate, education)),sha(Buffer.from(expectedEducation)), 'Other education engine or lesson bytes changed');
const workbenches = 'release-online/public/v5/ux/workbenches.js';
let expectedWorkbenches = read(baseline, workbenches).toString('utf8');
for (const [oldToken,newToken] of [
  ["status.textContent='Session preference applied.'", "status.textContent=window.CAP_LOCALE.t('Reading width or motion changed in this tab.','इस टैब में पठन की चौड़ाई या गति बदल गई है।')"],
  ["status.textContent='Additional session preferences reset.'","status.textContent=window.CAP_LOCALE.t('Reading width and motion were reset.','पठन की चौड़ाई और गति रीसेट हो गई है।')"]
]) {
  assert.equal(expectedWorkbenches.split(oldToken).length,2,'Incorrect exact pre-C5 Settings status token');
  expectedWorkbenches = expectedWorkbenches.replace(oldToken,() => newToken);
}
assert.equal(sha(read(candidate, workbenches)),sha(Buffer.from(expectedWorkbenches)), 'Other workbench/controller bytes changed');
const deploymentDisabled = JSON.parse(read(candidate,'vercel.json')).git?.deploymentEnabled === false;
assert.ok(deploymentDisabled, 'Git deployments must remain disabled');
console.log(JSON.stringify({
  status:'PASS', baseline:C08, baselineManifest:C08_MANIFEST,
  candidateManifest:sha(read(candidate,'release-online-manifest.json')),
  source:protectedSource, release:payload, deploymentDisabled
},null,2));
