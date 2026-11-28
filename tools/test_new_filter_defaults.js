'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');

async function main() {
  const state = {
    settings:{
      enabled:true, words:[{id:'keep-this',word:'hello',replacement:'world'}],
      disabledSites:['example.com']
    }
  };
  const chrome = {
    storage:{local:{
      async get(key) {
        if (typeof key === 'string') return {[key]:state[key]};
        if (Array.isArray(key)) return Object.fromEntries(key.map(x=>[x,state[x]]));
        throw Error('Unsupported get');
      },
      async set(values){Object.assign(state,values);}
    }}
  };
  const context = vm.createContext({console,chrome});
  vm.runInContext(read('filter-new-defaults.js'),context,{filename:'filter-new-defaults.js'});
  const defaults = context.SWTWordDefaults;
  assert.equal(defaults.KEY,'swtNewWordDefaults');
  assert.equal(defaults.normalize({match:'invalid',repeated:1,separators:'true'}).match,'regex');
  const first = await defaults.load();
  assert.equal(first.match,'regex');
  assert.equal(first.repeated,false);
  assert.equal(first.separators,false);
  const wordList = JSON.stringify(state.settings);
  await defaults.save({match:'partial',repeated:true,separators:true});
  const second = await defaults.load();
  assert.equal(second.match,'partial');
  assert.equal(second.repeated,true);
  assert.equal(second.separators,true);
  assert.equal(JSON.stringify(state.settings),wordList,'Defaults must never modify saved filters');
  const fields = {
    newMatch:{value:'exact'},newRepeated:{checked:false},newSeparators:{checked:false}
  };
  defaults.useInForm({getElementById:id=>fields[id]}, second);
  assert.equal(fields.newMatch.value,'partial');
  assert.equal(fields.newRepeated.checked,true);
  assert.equal(fields.newSeparators.checked,true);
  const reset = await defaults.save({match:'regex',repeated:false,separators:false});
  assert.equal(reset.match,'regex');
  assert.equal(reset.repeated,false);

  const options = read('filter/options.html');
  const parent = read('options.html');
  assert.match(options,/filter-new-defaults.js/);
  assert.doesNotMatch(options,/filter-new-defaults-ui.js/, 'Do not nest the settings panel inside the iframe');
  assert.match(parent,/id="swtWordDefaults"/);
  assert.match(parent,/id="swtDefaultMatch"/);
  assert.match(parent,/id="swtDefaultRepeated"/);
  assert.match(parent,/id="swtDefaultSeparators"/);
  assert.match(parent,/<script src="filter-new-defaults.js"><\/script>/);
  assert.match(parent,/<script src="filter-new-defaults-ui.js"><\/script>/);
  assert.ok(parent.indexOf('id="swtWordDefaults"') < parent.indexOf('id="filterSettingsFrame"'),
    'New filter defaults should appear above the word editor iframe');
  assert.match(read('filter-new-defaults-ui.js'),/frame.addEventListener\('load'/);
  assert.match(read('filter-new-defaults-ui.js'),/defaults.save/);
  assert.match(read('options.css'),/\.swt-defaults-card/);
  assert.match(read('filter/options.js'),/SWTWordDefaults\.useInForm/);
  assert.match(read('filter/background.js'),/SWTWordDefaults\.load/);
  assert.match(read('filter-embedded.css'),/swt-new-defaults/);
  const popup = read('popup.html');
  assert.doesNotMatch(popup,/data-view="backup"/);
  assert.doesNotMatch(popup,/id="siteName"/);
  assert.match(popup,/filter-new-defaults.js/);
  assert.match(read('popup.js'),/SWTWordDefaults\.load/);
  assert.match(read('options.js'),/exportGroup\.append\(exportOne, pick\)/);
  console.log('New filter defaults, popup cleanup, export-toggle ordering tests passed.');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
