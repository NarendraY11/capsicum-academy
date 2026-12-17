'use strict';
// Presentation of the generated online release only; the maintainable legacy shell stays intact.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

module.exports = function guestChrome(out) {
  function inject(file, from, to) {
    const absolute = path.join(out, file);
    const source = fs.readFileSync(absolute, 'utf8');
    assert.equal(source.split(from).length, 2, 'Pinned guest chrome anchor: ' + from);
    fs.writeFileSync(absolute, source.replace(from, to));
  }

  for (const ext of ['js', 'css']) {
    const file = 'ux-guest-chrome.' + ext;
    fs.copyFileSync(path.join(__dirname, file), path.join(out, 'v5/ux', file));
  }
  inject('index.html', '<link rel="stylesheet" href="./v5/ux/ux-c2.css">',
    '<link rel="stylesheet" href="./v5/ux/ux-c2.css"><link rel="stylesheet" href="./v5/ux/ux-guest-chrome.css">');
  inject('index.html', '<script src="./online/storage.js"></script>',
    '<script src="./v5/ux/ux-guest-chrome.js"></script><script src="./online/storage.js"></script>');

  // Shorter initial list, unchanged index, result ordering and Show More continuation.
  const search = 'v5/ux/workbenches.js';
  inject(search, 'let limit=30;const more=', 'const pageSize=10;let limit=pageSize;const more=');
  inject(search, 'limit+=30;draw(q.value,false)', 'limit+=pageSize;draw(q.value,false)');
  inject(search, 'if(reset)limit=30;', 'if(reset)limit=pageSize;');
};
