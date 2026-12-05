'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const context = vm.createContext({ console });
for (const file of [
  'filter/core.js',
  'unicode_filter.js',
  'filter-regex-affixes.js',
  'filter_mode.js'
]) {
  vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'), context, { filename:file });
}
const Core = context.LiveProfanityCore;
assert.ok(context.SWTRegexAffixV3, 'Regex affix extension must be loaded');
assert.equal(Core.defaultSettings().regexAffixesEnabled, true, 'Keep existing behavior on by default');
assert.equal(Core.sanitizeSettings({}).regexAffixesEnabled, true);
assert.equal(Core.sanitizeSettings({regexAffixesEnabled:false}).regexAffixesEnabled, false);

function apply(input, overrides = {}) {
  const settings = Core.sanitizeSettings({
    enabled:true,
    defaultReplacement:'censored',
    preserveCase:false,
    surroundBrackets:false,
    allowlist:[],
    words:[{
      word:'ass', replacement:'butt', match:'regex', enabled:true,
      repeated:false, separators:false
    }],
    ...overrides
  });
  const before = JSON.stringify(settings);
  const output = Core.filterText(input, Core.compileRules(settings), settings);
  assert.equal(JSON.stringify(settings), before, 'Matching must not modify stored rules');
  return output;
}

// Complete tokens and common English inflections/prefixes.
assert.equal(apply('ass'), 'butt');
assert.equal(apply('assing'), 'butt\`ing\`');
assert.equal(apply('assed'), 'butt\`ed\`');
assert.equal(apply('asses'), 'butt\`es\`');
assert.equal(apply('assess'), 'assess'); // "ess" is not a suffix
assert.equal(apply('unass'), '\`un\`butt');
assert.equal(apply('reassing'), '\`re\`butt\`ing\`');
assert.equal(apply('unassing'), '\`un\`butt\`ing\`');
assert.equal(apply('ASSING', {preserveCase:true}), 'BUTT\`ING\`');
assert.equal(apply('UNASSING', {preserveCase:true}), '\`UN\`BUTT\`ING\`');
assert.equal(apply('assing assed'), 'butt\`ing\` butt\`ed\`');
assert.equal(apply('ass-ing'), 'butt-ing'); // Hyphen is a word break.
assert.equal(apply('ass, or ass!'), 'butt, or butt!');
assert.equal(apply('ass🟣ing'), 'butt🟣ing'); // Emoji is a word break.
assert.equal(apply('assing', {surroundBrackets:true}), '[butt]\`ing\`');
assert.equal(apply('assing', {allowlist:['assing']}), 'assing');

// Unrecognized fragments must not result in unwanted partial-word changes.
for (const untouched of [
  'class', 'glass', 'passing', 'pass', 'assistant', 'assistance',
  'assassin', 'assess', 'cassandra', 'grass', 'massive',
  'classing', 'xxassing', 'assxyz', 'xxass', 'assẞing', 'reclassing'
]) {
  assert.equal(apply(untouched), untouched, 'Unexpected partial regex replacement: ' + untouched);
}
assert.equal(apply('passing', {
  words:[{word:'a.s',replacement:'butt',match:'regex'}]
}), 'passing');
assert.equal(apply('xxfoobarbarzz', {
  words:[{word:'foo(bar)\\1',replacement:'ok',match:'regex'}]
}), 'xxfoobarbarzz');
assert.equal(apply('foobarbar', {
  words:[{word:'foo(bar)\\1',replacement:'ok',match:'regex'}]
}), 'ok'); // Custom regex groups/backreferences remain intact.
assert.equal(apply('bad wording', {
  words:[{word:'bad\\s+word',replacement:'nice',match:'regex'}]
}), 'nice\`ing\`');
assert.equal(apply('hello', {
  words:[{word:'(?=hello)',replacement:'bad',match:'regex'}]
}), 'hello'); // Ignore empty matches.

// Unicode lookalikes still match plain regex word patterns.
assert.equal(apply('cocķing', {
  words:[{word:'cock',replacement:'butt',match:'regex'}]
}), 'butt\`ing\`');
assert.equal(apply('coсķing', {
  words:[{word:'cock',replacement:'butt',match:'regex'}]
}), 'butt\`ing\`');

// Common spelling transformations when suffixes change the original root.
const tick = String.fromCharCode(96);
const morphology = [
  ['make','making','build','ing'],
  ['love','loving','like','ing'],
  ['hope','hoping','wish','ing'],
  ['happy','happier','glad','er'],
  ['happy','happiness','glad','ness'],
  ['happy','happily','glad','ly'],
  ['carry','carried','move','ed'],
  ['carry','carries','move','es'],
  ['cry','cried','sob','ed'],
  ['die','dying','end','ing'],
  ['tie','tying','bind','ing'],
  ['run','running','dash','ing'],
  ['stop','stopped','halt','ed'],
  ['plan','planning','arrange','ing']
];
for (const [word, inflected, replacement, suffix] of morphology) {
  assert.equal(apply(inflected,{
    words:[{word,replacement,match:'regex',enabled:true}]
  }),replacement+tick+suffix+tick,'Stem change mismatch for '+word+' -> '+inflected);
}

assert.equal(apply('unhappiness',{
  words:[{word:'happy',replacement:'glad',match:'regex'}]
}),tick+'un'+tick+'glad'+tick+'ness'+tick);
assert.equal(apply('remaking',{
  words:[{word:'make',replacement:'build',match:'regex'}]
}),tick+'re'+tick+'build'+tick+'ing'+tick);
assert.equal(apply('irregular',{
  words:[{word:'regular',replacement:'normal',match:'regex'}]
}),tick+'ir'+tick+'normal');
assert.equal(apply('MAKING',{
  preserveCase:true,
  words:[{word:'make',replacement:'build',match:'regex'}]
}),'BUILD'+tick+'ING'+tick);
assert.equal(apply('maķing',{
  words:[{word:'make',replacement:'build',match:'regex'}]
}),'build'+tick+'ing'+tick);
assert.equal(apply('HAPPIER',{
  preserveCase:true,
  words:[{word:'HAPPY',replacement:'glad',match:'regex',caseSensitive:true}]
}),'GLAD'+tick+'ER'+tick);

// Not every similar-looking substring is an inflected form.
for (const word of ['class','glass','passing','assassin','makeover','makeup','makingup','maling']) {
  assert.equal(apply(word,{
    words:[{word:'make',replacement:'build',match:'regex'}]
  }),word,'Incorrect synthetic e-drop match: '+word);
}
assert.equal(apply('happilybad',{
  words:[{word:'happy',replacement:'glad',match:'regex'}]
}),'happilybad');
assert.equal(apply('stopping',{
  words:[{word:'stop',replacement:'halt',match:'regex',caseSensitive:true}]
}),'halt'+tick+'ing'+tick);
assert.equal(apply('making',{
  words:[{word:'ma.ke',replacement:'build',match:'regex'}]
}),'making'); // Custom regex syntax is not rewritten.

// With the switch off, even inflected words use normal regex semantics.
for (const [word, inflected, replacement] of morphology) {
  const normal = inflected.replace(new RegExp(word,'gi'),replacement);
  assert.equal(apply(inflected,{
    regexAffixesEnabled:false,
    words:[{word,replacement,match:'regex',enabled:true}]
  }),normal,'Off-mode regression for '+word);
}

// Turning the switch off returns to normal regex replacement semantics.
assert.equal(apply('assing', {regexAffixesEnabled:false}), 'butting');
assert.equal(apply('class', {regexAffixesEnabled:false}), 'clbutt');
assert.equal(apply('unassing', {regexAffixesEnabled:false}), 'unbutting');
assert.equal(apply('xxfoobarbarzz', {
  regexAffixesEnabled:false,
  words:[{word:'foo(bar)\\1',replacement:'ok',match:'regex'}]
}), 'xxokzz');
assert.equal(apply('assing', {regexAffixesEnabled:false,surroundBrackets:true}), '[butt]ing');

// Exact, Partial, Whole keep existing semantics regardless of this toggle.
assert.equal(apply('unassing', {
  words:[{word:'ass',replacement:'butt',match:'exact'}]
}), 'unassing');
assert.equal(apply('assing', {
  words:[{word:'ass',replacement:'butt',match:'partial'}]
}), 'butting');

// Legacy settings remain intact through sanitization and compilation.
const current = Core.sanitizeSettings({
  enabled:false,
  regexAffixesEnabled:false,
  siteListMode:'whitelist',
  words:[{id:'stable',word:'ass',replacement:'butt',match:'regex',enabled:true}],
  disabledSites:['example.com']
});
const before = JSON.stringify(current);
Core.compileRules(current);
assert.equal(JSON.stringify(current),before,'Existing settings were modified');
assert.equal(current.regexAffixesEnabled,false);
assert.equal(current.words[0].id,'stable');
assert.equal(current.words[0].replacement,'butt');
// Verify the browser UI and background actually expose and persist the toggle.
const assembledCore = fs.readFileSync(path.join(root,'filter/core.js'),'utf8');
const assembledBg = fs.readFileSync(path.join(root,'filter/background.js'),'utf8');
const settingsHtml = fs.readFileSync(path.join(root,'options.html'),'utf8');
const shell = fs.readFileSync(path.join(root,'options-shell.js'),'utf8');
const assembledContent = fs.readFileSync(path.join(root,'filter/content.js'),'utf8');
const popup = fs.readFileSync(path.join(root,'popup.js'),'utf8');
assert.match(assembledCore,/settings\.regexAffixesEnabled !== false/);
assert.match(assembledBg,/regexAffixesEnabled/);
assert.match(settingsHtml,/id="swtRegexAffixesEnabled"/);
assert.match(shell,/kind:'patch',patch:\{regexAffixesEnabled:/);
assert.match(assembledContent,/swtModeVersion: 4/);
assert.match(popup,/pong\.swtModeVersion===4/);
console.log('Regex affix toggle, conservative affixes, false positives, Unicode and stored rules passed.');
