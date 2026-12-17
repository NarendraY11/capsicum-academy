'use strict';
// Independently verify the *assembled* release, including files used on upgrade.
// Run from any working directory: node launch/test-release-package.cjs
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const root = path.join(__dirname, '..');
const release = path.join(root, 'release-online');
const read = p => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const {files} = read('release-online-manifest.json');
const expected = new Map(files.map(entry => [entry.path, entry]));
assert.equal(expected.size, files.length, 'Duplicate manifest paths');
for (const item of ['public/index.html', 'public/sw.js', 'public/online/privacy.html',
                    'public/online/privacy-hi.html', 'api/public-account.js', 'vercel.json']) {
  assert.ok(expected.has(item), 'Missing release file: ' + item);
}
assert.deepEqual(fs.readFileSync(path.join(release, 'public/sw.js')),
                 fs.readFileSync(path.join(__dirname, 'retire-worker.js')));
for (const notice of ['privacy.html', 'privacy-hi.html']) {
  assert.deepEqual(fs.readFileSync(path.join(release, 'public/online', notice)),
                   fs.readFileSync(path.join(__dirname, notice)), notice);
}
for (const config of ['vercel.json', 'release-online/vercel.json']) {
  assert.equal(read(config).git.deploymentEnabled, false, 'Git deployments must remain disabled');
}

let bytes = 0;
function verify(dir) {
  for (const name of fs.readdirSync(dir)) {
    const absolute = path.join(dir, name);
    const file = path.relative(release, absolute).split(path.sep).join('/');
    const stat = fs.lstatSync(absolute);
    if (stat.isDirectory()) {
      verify(absolute);
      continue;
    }
    assert.ok(stat.isFile(), 'Unexpected link or special file: ' + file);
    const entry = expected.get(file);
    assert.ok(entry, 'Unlisted file: ' + file);
    const data = fs.readFileSync(absolute);
    assert.equal(data.length, entry.bytes, file);
    assert.equal(crypto.createHash('sha256').update(data).digest('hex'), entry.sha256, file);
    bytes += data.length;
    expected.delete(file);
  }
}
verify(release);
assert.deepEqual([...expected.keys()], [], 'Manifest references missing files');
console.log('Verified final release manifest:', files.length, 'files,', bytes, 'bytes');
