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


  // Applying defaults to existing words changes exactly three properties.
  const existing = {
    enabled:true,siteListMode:'whitelist',
    words:[
      {id:'one',word:'hello',replacement:'world',enabled:true,
        match:'exact',repeated:false,separators:false,caseSensitive:true},
      {id:'two',word:'bye',replacement:'ciao',enabled:false,
        match:'regex',repeated:true,separators:false,caseSensitive:false},
      {id:'three',word:'nice',replacement:'kind',enabled:true,
        match:'partial',repeated:true,separators:true,caseSensitive:false}
    ]
  };
  const unchanged = JSON.stringify(existing);
  const plan = defaults.planForWords(existing, {match:'regex',repeated:true,separators:true});
  assert.equal(plan.total,3);
  assert.equal(plan.changed,3);
  assert.equal(plan.wordUpdates.length,3);
  assert.equal(plan.wordUpdates[0].id,'one');
  assert.equal(plan.wordUpdates[1].id,'two');
  assert.equal(plan.wordUpdates[2].id,'three');
  assert.equal(JSON.stringify(plan.wordUpdates[0].patch),
    JSON.stringify({match:'regex',repeated:true,separators:true}));
  assert.equal(JSON.stringify(existing),unchanged,'Preview must not modify any filter.');
  const applied = JSON.parse(JSON.stringify(existing));
  for (const update of plan.wordUpdates) {
    const entry=applied.words.find(word => word.id === update.id);
    Object.assign(entry,update.patch);
  }
  assert.deepEqual(applied.words.map(w=>w.word),['hello','bye','nice']);
  assert.deepEqual(applied.words.map(w=>w.replacement),['world','ciao','kind']);
  assert.deepEqual(applied.words.map(w=>w.enabled),[true,false,true]);
  assert.deepEqual(applied.words.map(w=>w.caseSensitive),[true,false,false]);
  assert.deepEqual(applied.words.map(w=>w.id),['one','two','three']);
  assert.equal(applied.siteListMode,'whitelist');
  assert.equal(defaults.planForWords(applied,{match:'regex',repeated:true,separators:true}).changed,0);
  assert.equal(defaults.planForWords({words:[]},first).total,0);

  const options = read('filter/options.html');
  const parent = read('options.html');
  assert.match(options,/filter-new-defaults.js/);
  assert.doesNotMatch(options,/filter-new-defaults-ui.js/, 'Do not nest the settings panel inside the iframe');
  assert.match(parent,/id="swtWordDefaults"/);
  assert.match(parent,/id="swtDefaultMatch"/);
  assert.match(parent,/id="swtDefaultRepeated"/);
  assert.match(parent,/id="swtDefaultSeparators"/);
  assert.match(parent,/id="swtApplyDefaultsToAll"/);
  assert.match(parent,/id="swtApplyDefaultsStatus"/);
  const defaultsUI = read('filter-new-defaults-ui.js');
  assert.match(defaultsUI,/defaults\.planForWords\(current\.settings, chosen\)/);
  assert.match(defaultsUI,/window\.confirm\(description\)/);
  assert.match(defaultsUI,/kind:'batch',wordUpdates:plan\.wordUpdates/);
  assert.match(defaultsUI,/await pending/);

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
