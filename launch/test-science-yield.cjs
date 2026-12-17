'use strict';
// Usage: node launch/test-science-yield.cjs [dist-online]
// Same checks for the source and generated guest release. Synthetic inputs only.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..', process.argv[2] || '.');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const plan = read('ops38/production50.js');
const edu = read('v5/education.js');
const table = 'https://epubs.icar.org.in/index.php/IJAgS/article/download/59814/24626/149750#page=4';
const fields = Object.create(null);
const ctx = {state: {}, document: {getElementById: key => fields[key]}};
ctx.window = ctx;
vm.createContext(ctx);

// The planner composes other panels. Empty stubs avoid initialising unrelated features.
for (const id of ['53_GUIDE','52_START','52_TRANSFER','53_PRACTICE','53_LOSS',
  '51_ATLAS','51_TOOLS','51_VIDEOS','53_TRIAGE','52_REGISTER','52_AUDIT','51_DIALOG']) {
  ctx['CAP' + id] = () => '';
}
vm.runInContext(plan, ctx);
const view = ctx.CAP50_VIEW();
assert.ok(view.includes(table), 'planner should cite the actual marketable-yield table');
assert.match(view, /10\.42 kg\/m² marketable/i);
assert.match(view, /बिक्री योग्य उपज/);
assert.equal(ctx.CAP50_DATA.world[1][1], '11.88 kg/m²');
assert.match(ctx.CAP50_DATA.world[1][3], /abstract.*11\.83/i);
assert.doesNotMatch(view, /42\.17 t gross|35\.84 t accepted|18\.6% above/);
assert.doesNotMatch(edu, /14\.53 kg\/m² over one full acre|लगभग 14\.53 किलो|18\.6% more than this historical|पुराने NVP से करीब 18\.6%/);

// Execute the real NVPH lab and its click handler with the rendered input defaults.
new vm.Script(edu);
const start = edu.indexOf('const N5481=window.CAP5481_NVPH=');
const end = edu.indexOf('const I549=window.CAP549_IPM=', start);
assert.ok(start >= 0 && end > start);
ctx.h = String;
vm.runInContext(edu.slice(start, end), ctx);
assert.equal(ctx.CAP5481_NVPH.sources.iari[1], table);
const lesson = ctx.CAP5481_NVPH.chapters.find(c => c.id === 'NVP01');
const en = lesson.sections.map(p => p[0]).join(' ');
const hi = lesson.sections.map(p => p[1]).join(' ');
assert.match(en, /42\.17 t marketable/);
assert.match(hi, /42\.17 टन बिक्री योग्य/);
assert.match(en, /2,500 m².*20 kg\/m²/);
assert.match(hi, /2,500 वर्ग मीटर.*20 किग्रा/);
const form = ctx.nvphLab();
assert.match(form, /total harvest before sorting/);
assert.match(form, /छँटाई से पहले की कुल तुड़ाई/);
for (const [, key, value] of form.matchAll(/<input id="(n5481-yield-[a-z0-9]+)"[^>]*value="([^"]+)"/g)) {
  fields[key] = {value};
}
assert.notEqual(Number(fields['n5481-yield-kgm2'].value), 10.42, 'never preload marketable trial yield as gross');
const output = fields['n5481-yield-out'] = {};
ctx.cap5481Calculate('yield');
assert.match(output.textContent, /58\.82 t gross required.*14\.54 kg\/m² required/);
fields['n5481-yield-area'].value = '2500';
fields['n5481-yield-kgm2'].value = '20';
ctx.cap5481Calculate('yield');
assert.match(output.textContent, /50 t gross.*42\.5 t hypothetical accepted.*23\.53 kg\/m² required/);
fields['n5481-yield-pack'].value = '0';
ctx.cap5481Calculate('yield');
assert.match(output.textContent, /Invalid inputs/);

// Cross-check gross vs accepted target modes; one international acre = 43,560 ft².
const acre = 43560 * 0.3048 ** 2;
const args = {area: acre, layout: 85, bed: .9, path: .5, rows: 2, spacing: .3,
  stems: 2, survival: 95, weight: 160, recovery: 85, target: 50, weeks: 28,
  actualGross: 0, actualAccepted: 0};
const gross = ctx.CAP50_CALCULATE({...args, marketable: false});
const accepted = ctx.CAP50_CALCULATE({...args, marketable: true});
assert.equal(gross.kgm.toFixed(2), '12.36');
assert.equal(gross.saleable, 42.5);
assert.equal(accepted.gross.toFixed(2), '58.82');
assert.equal(accepted.kgm.toFixed(2), '14.54');
assert.equal(ctx.CAP50_CALCULATE({...args, area: 2500, marketable: false}).kgm, 20);
console.log('NVPH: planner, bilingual source labels, gross vs accepted scenarios and lab checks passed.');
