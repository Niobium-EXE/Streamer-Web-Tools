'use strict';
// Smoke-test the assembled UI assets so the Chrome Web Store ZIP and unpacked
// package cannot silently drop the scrollbox or toggle stylesheet.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');
const manifest = JSON.parse(read('manifest.json'));
assert.match(manifest.version, /^[0-9]+[.][0-9]+[.][0-9]+$/);
const styles = read('toggle-switches.css');
assert.match(styles, /input\[type="checkbox"\]:not\(\.toggle input\)/);
assert.match(styles, /:checked::before/);
assert.match(styles, /:focus-visible/);
assert.match(styles, /prefers-reduced-motion/);
assert.match(styles, /!important/);
const embedded = read('filter-embedded.css');
assert.match(embedded, /\.table-wrap\s*\{[^}]*max-height:\s*430px[^}]*overflow:\s*auto/s);
assert.match(embedded, /\.table-wrap thead th\s*\{[^}]*position:\s*sticky;[^}]*top:\s*0/s);
assert.match(embedded, /max-width:620px/);
for (const file of ['popup.html','options.html','filter/options.html']) {
  assert.match(read(file), /toggle-switches\.css/, file + ' must load switches');
}
assert.match(read('filter/options.html'), /filter-embedded\.css/);
assert.match(read('filter/options.html'), /id="wordRows"/);
assert.match(read('filter/options.html'), /class="table-wrap"/);
// Keep Site Rule Runner's custom slider without painting a duplicate.
assert.match(read('rules/ui.css'), /\.toggle input/);
console.log('Scrollbox, sticky table headers, and accessible switches are packaged.');
