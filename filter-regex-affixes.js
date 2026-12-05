/* Conservative English morphology for regex word filters.
 *
 * Includes recognized affixes plus these spelling changes:
 *   make -> making (drop silent e)
 *   happy -> happier / happiness (consonant+y -> i)
 *   die -> dying (ie -> y)
 *   run -> running / stop -> stopped (double final consonant)
 *
 * Only plain Latin-letter regex rules receive spelling transformations.
 * Real regex syntax is never rewritten, and saved rules are never mutated.
 * Turning off regexAffixesEnabled restores standard regex replacement.
 */
(() => {
  'use strict';
  if (globalThis.SWTRegexAffixV3) return;

  const PREFIXES = new Set([
    'anti','auto','bi','co','counter','de','dis','ex',
    'hyper','hypo','il','im','in','inter','intra','ir',
    'macro','micro','mis','multi','non','over','post',
    'pre','pro','re','semi','sub','super','trans','tri',
    'un','under'
  ]);
  const SUFFIXES = new Set([
    's','es','ies','ed','ing','er','ers','est',
    'ly','ness','ment','ments','ful','fully','less',
    'able','ible','ability','ish','y','al','ally',
    'ity','ities','ation','ations','tion','tions',
    'ization','isation','ize','ise','izes','ises',
    'ized','ised','izing','ising','en','hood',
    'ship','ships','ward','wards','wise'
  ]);

  const WORD_CHAR = /[\p{L}\p{N}\p{M}_]/u;
  const TOKEN_RE = /[\p{L}\p{N}\p{M}_]+/gu;
  const PLAIN_LATIN = /^[a-z]{3,}$/i;
  const SUFFIX_DROP_E = ['ing', 'able', 'ible'];
  const SUFFIX_Y_TO_I = [
    'ed','es','er','ers','est','ly','ness','ful',
    'less','ment','ments','able','ability','hood'
  ];
  const SUFFIX_DOUBLE = ['ing','ed','er','ers','est','y'];
  const compiledCache = new WeakMap();
  const TICK = String.fromCharCode(96);

  function previousChar(text, end) {
    const low = text.charCodeAt(end - 1);
    const start = end > 1 && low >= 0xdc00 && low <= 0xdfff
      && text.charCodeAt(end - 2) >= 0xd800 && text.charCodeAt(end - 2) <= 0xdbff
      ? end - 2 : end - 1;
    return text.slice(start, end);
  }
  function partIsKnown(part, list) {
    return !part || list.has(part.toLowerCase());
  }
  function combined(prefix, replacement, suffix) {
    return (prefix ? TICK + prefix + TICK : '') + replacement
      + (suffix ? TICK + suffix + TICK : '');
  }

  // Use the existing Unicode-aware compiler for candidate spelling stems.
  // Its case-sensitivity and Unicode lookalike rules remain in effect.
  function transformedForms(rule) {
    if (compiledCache.has(rule)) return compiledCache.get(rule);
    const forms = [];
    if (PLAIN_LATIN.test(rule.word)) {
      const base = rule.word;
      const low = base.toLowerCase();
      const pairs = [];
      function add(stem, endings) {
        if (stem.length < 2) return;
        for (const suffix of endings) pairs.push({stem, suffix});
      }
      // make -> mak+ing; love -> lov+able
      if (low.endsWith('e') && !low.endsWith('ee') && base.length >= 4) {
        add(base.slice(0, -1), SUFFIX_DROP_E);
        // love -> love+d, make -> make+r
        add(base, ['d','r']);
      }
      // happy -> happi+ness, carry -> carri+ed/es
      if (/[bcdfghjklmnpqrstvwxz]y$/i.test(base)) {
        add(base.slice(0,-1) + (base.slice(-1) === 'Y' ? 'I' : 'i'), SUFFIX_Y_TO_I);
      }
      // die -> dy+ing, tie -> ty+ing, lie -> ly+ing
      if (low.endsWith('ie')) {
        add(base.slice(0,-2) + (base === base.toUpperCase() ? 'Y' : 'y'), ['ing']);
      }
      // run -> runn+ing, stop -> stopp+ed.
      // Restrict to short, single-vowel CVC bases to avoid false doubles.
      if (/^[a-z]*[aeiou][bcdfghjklmnpqrstvz]$/i.test(base)
          && (low.match(/[aeiou]/g) || []).length === 1
          && base.length <= 5) {
        add(base + base.slice(-1), SUFFIX_DOUBLE);
      }
      const Core = globalThis.LiveProfanityCore;
      const seen = new Set();
      for (const {stem, suffix} of pairs) {
        const key = stem.toLowerCase() + ':' + suffix;
        if (seen.has(key)) continue;
        seen.add(key);
        const compiled = Core?.compileRules({
          words:[{...rule, word:stem, match:'regex', enabled:true}]
        })?.[0];
        if (!compiled?.regex) continue;
        const flags = compiled.regex.flags.replace(/g/g,'');
        forms.push({
          suffix,
          stemPattern:new RegExp('^(?:' + compiled.regex.source + ')$', flags)
        });
      }
    }
    compiledCache.set(rule, forms);
    return forms;
  }

  function ordinaryMatches(text, rule, settings, chooseReplacement) {
    const flags = rule.regex.flags.includes('g')
      ? rule.regex.flags : rule.regex.flags + 'g';
    const regex = new RegExp(rule.regex.source, flags);
    const changes = [];
    for (const found of text.matchAll(regex)) {
      if (!found[0]) continue;
      const start = found.index;
      const end = start + found[0].length;
      let left = start;
      while (left > 0) {
        const ch = previousChar(text, left);
        if (!WORD_CHAR.test(ch)) break;
        left -= ch.length;
      }
      let right = end;
      while (right < text.length) {
        const ch = String.fromCodePoint(text.codePointAt(right));
        if (!WORD_CHAR.test(ch)) break;
        right += ch.length;
      }
      const prefix = text.slice(left, start);
      const suffix = text.slice(end, right);
      if (!partIsKnown(prefix, PREFIXES) || !partIsKnown(suffix, SUFFIXES)) continue;
      changes.push({
        start:left, end:right, priority:0,
        value:combined(prefix,chooseReplacement(rule,settings,found[0]),suffix)
      });
    }
    return changes;
  }

  function spellingMatches(text, rule, settings, chooseReplacement) {
    const forms = transformedForms(rule);
    if (!forms.length) return [];
    const changes = [];
    for (const found of text.matchAll(TOKEN_RE)) {
      const word = found[0];
      const wordLower = word.toLowerCase();
      let selected = null;
      for (const form of forms) {
        if (!wordLower.endsWith(form.suffix)) continue;
        const suffix = word.slice(word.length - form.suffix.length);
        const remaining = word.slice(0,-suffix.length);
        for (const prefix of ['', ...PREFIXES]) {
          if (!remaining.toLowerCase().startsWith(prefix)) continue;
          const stem = remaining.slice(prefix.length);
          if (!stem || !form.stemPattern.test(stem)) continue;
          const typedPrefix = remaining.slice(0,prefix.length);
          selected = {
            start:found.index,
            end:found.index + word.length,
            priority:1,
            value:combined(typedPrefix,chooseReplacement(rule,settings,word),suffix)
          };
          break;
        }
        if (selected) break;
      }
      if (selected) changes.push(selected);
    }
    return changes;
  }

  function replace(text, rule, settings, chooseReplacement) {
    if (!rule?.regex || !text) return text;
    const candidates = ordinaryMatches(text,rule,settings,chooseReplacement)
      .concat(spellingMatches(text,rule,settings,chooseReplacement));
    if (!candidates.length) return text;
    // Always rewrite against the original text, not newly inserted replacements.
    candidates.sort((a,b)=>a.start-b.start || a.priority-b.priority || b.end-a.end);
    let output = '';
    let cursor = 0;
    for (const item of candidates) {
      if (item.start < cursor) continue;
      output += text.slice(cursor,item.start) + item.value;
      cursor = item.end;
    }
    return output + text.slice(cursor);
  }

  Object.defineProperty(globalThis,'SWTRegexAffixV3',{
    configurable:true,
    value:Object.freeze({replace})
  });
})();
