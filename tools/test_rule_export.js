'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
let downloaded;
const context = vm.createContext({
  console,
  SWTBackup: {
    download: (filename, payload) => { downloaded = { filename, payload }; }
  }
});
for (const file of ['rules/shared.js', 'shared/rule-export.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
}
const { SWTRuleExport, SiteRuleUtils } = context;
assert.ok(SWTRuleExport);
const original = {
  cssRules: [
    {id:'css-1',title:'Hide banners',pattern:'example.com',selector:'.banner',enabled:true},
    {id:'css-2',title:'Hide sidebar',pattern:'*.example.net',selector:'.sidebar',enabled:false},
    {id:'css-3',title:'Hide floats',pattern:'site.io',selector:'.floaty',enabled:true}
  ],
  jsRules: [
    {id:'js-1',title:'Change chat background',pattern:'chat.example.com',code:'document.body.style.background="blue";',enabled:true},
    {id:'js-2',title:'Auto click',pattern:'example.net',code:'document.querySelector("#go")?.click();',enabled:false}
  ]
};
const snapshot = JSON.stringify(original);
const oneCss = SWTRuleExport.select(original, ['css-2'], []);
assert.equal(oneCss.cssRules.length, 1);
assert.equal(oneCss.jsRules.length, 0);
assert.equal(oneCss.cssRules[0].id,'css-2');
assert.equal(oneCss.cssRules[0].enabled,false);
assert.equal(oneCss.cssRules[0].selector,'.sidebar');
assert.equal(oneCss.cssRules[0].title,'Hide sidebar');
assert.match(SWTRuleExport.name(oneCss), /^site-rule-css-Hide-sidebar\.json$/);

const oneJs = SWTRuleExport.select(original, [], ['js-1']);
assert.equal(oneJs.cssRules.length,0);
assert.equal(oneJs.jsRules.length,1);
assert.equal(oneJs.jsRules[0].code,original.jsRules[0].code);
assert.equal(oneJs.jsRules[0].pattern,'chat.example.com');
assert.match(SWTRuleExport.name(oneJs),/^site-rule-js-Change-chat-background\.json$/);

const chosen = SWTRuleExport.select(original, ['css-1','css-3','css-1'], ['js-2','non-existent']);
assert.equal(chosen.version,2);
assert.equal(chosen.cssRules.length,2);
assert.equal(chosen.jsRules.length,1);
assert.equal(chosen.jsRules[0].enabled,false);
assert.equal(SWTRuleExport.download(chosen),3);
assert.equal(downloaded.filename,'site-rules-3-selected.json');
assert.equal(downloaded.payload,chosen);
assert.equal(JSON.stringify(original),snapshot,'Selecting must never modify stored rules');
assert.deepEqual(
  JSON.parse(JSON.stringify(SiteRuleUtils.normalizeConfig(JSON.parse(JSON.stringify(chosen))))),
  {cssRules:JSON.parse(JSON.stringify(chosen.cssRules)),jsRules:JSON.parse(JSON.stringify(chosen.jsRules))}
);
const empty=SWTRuleExport.select(original,[],[]);
assert.throws(()=>SWTRuleExport.download(empty),/Select one or more/);
assert.equal(downloaded.payload,chosen,'Empty export must not overwrite previous download');

const noCss=SWTRuleExport.select(original,[],['js-1','js-2']);
assert.equal(noCss.cssRules.length,0);
assert.equal(noCss.jsRules.length,2);
assert.equal(SWTRuleExport.name(noCss),'site-rules-js-2-selected.json');
console.log('Individual, multi-select and mixed CSS/JS exports are compatible with the existing importer.');
