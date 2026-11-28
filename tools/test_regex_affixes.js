'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const context = vm.createContext({console});
for(const file of ['filter/core.js','unicode_filter.js','filter-regex-affixes.js','filter_mode.js']){
  vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),context,{filename:file});
}
const Core=context.LiveProfanityCore;
assert.ok(context.SWTRegexAffix,'Regex affix runtime not loaded');

function apply(input, options={}) {
  const settings=Core.sanitizeSettings({
    enabled:true,
    defaultReplacement:'censored',
    preserveCase:false,
    surroundBrackets:false,
    allowlist:[],
    words:[{
      word:'ass',replacement:'butt',match:'regex',enabled:true,
      repeated:false,separators:false
    }],
    ...options
  });
  const original=JSON.stringify(settings);
  const result=Core.filterText(input,Core.compileRules(settings),settings);
  assert.equal(JSON.stringify(settings),original,'Never modify saved rules');
  return result;
}
assert.equal(apply('ass'), 'butt');
assert.equal(apply('assing'), 'butt\`ing\`');
assert.equal(apply('unass'), '\`un\`butt');
assert.equal(apply('unassing'), '\`un\`butt\`ing\`');
assert.equal(apply('assing assed'), 'butt\`ing\` butt\`ed\`');
assert.equal(apply('ass-ing'), 'butt-ing');
assert.equal(apply('ass, or ass!'), 'butt, or butt!');
assert.equal(apply('class'), '\`cl\`butt');
assert.equal(apply('ass🟣ing'), 'butt🟣ing');
assert.equal(apply('glass'), '\`gl\`butt');
assert.equal(apply('cocķing', {
  words:[{word:'cock',replacement:'butt',match:'regex'}]
}), 'butt\`ing\`');
assert.equal(apply('coсķing', {
  words:[{word:'cock',replacement:'butt',match:'regex'}]
}), 'butt\`ing\`');
assert.equal(apply('assẞing', {
  words:[{word:'ass',replacement:'butt',match:'regex'}]
}), 'butt\`ẞing\`');
assert.equal(apply('assing', {surroundBrackets:true}), '[butt]\`ing\`');
assert.equal(apply('ASSING', {preserveCase:true}), 'BUTT\`ING\`');
assert.equal(apply('assing', {allowlist:['assing']}),'assing');
assert.equal(apply('unassing', {words:[{word:'ass',replacement:'butt',match:'exact'}]}),'unassing');
assert.equal(apply('assing', {words:[{word:'ass',replacement:'butt',match:'partial'}]}),'butting');

assert.equal(apply('passing', {
  words:[{word:'a.s',replacement:'butt',match:'regex'}]
}), '\`p\`butt\`ing\`');
assert.equal(apply('xxfoobarbarzz', {
  words:[{word:'foo(bar)\\1',replacement:'ok',match:'regex'}]
}), '\`xx\`ok\`zz\`');
assert.equal(apply('bad wording', {
  words:[{word:'bad\\s+word',replacement:'nice',match:'regex'}]
}), 'nice\`ing\`');
assert.equal(apply('hello', {
  words:[{word:'(?=hello)',replacement:'bad',match:'regex'}]
}), 'hello'); // zero-length matches ignored

const list=Core.sanitizeSettings({
  enabled:false,
  words:[{id:'stable',word:'ass',replacement:'butt',match:'regex',enabled:true}],
  disabledSites:['example.com']
});
const saved=JSON.stringify(list);
Core.compileRules(list);
assert.equal(JSON.stringify(list),saved,'No saved-settings migration');
console.log('Regex affix preservation, Unicode matching, raw regex syntax and original filter modes passed.');
