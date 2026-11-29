/* Conservative English affix handling for regex-filter matches.
 *
 * With this feature ON, a regex match is replaced only when it covers:
 *   - a complete word, or
 *   - a word with a recognized prefix and/or suffix.
 * Recognized affixes are kept in backticks (e.g. "assing" -> "butt\`ing\`").
 * Unrelated partial-word hits (e.g. "class" with regex "ass") are ignored.
 *
 * With this feature OFF, the core filter uses ordinary RegExp.replace,
 * without affix detection or backticks. Original regex syntax is untouched.
 */
(() => {
  'use strict';
  if (globalThis.SWTRegexAffixV2) return;

  // Deliberately limited to common English morphological affixes.
  // Avoid arbitrary one-letter prefixes or unrestricted letter sequences.
  const PREFIXES = new Set([
    'anti', 'auto', 'bi', 'co', 'counter', 'de', 'dis', 'ex',
    'hyper', 'hypo', 'il', 'im', 'in', 'inter', 'intra',
    'macro', 'micro', 'mis', 'multi', 'non', 'over', 'post',
    'pre', 'pro', 're', 'semi', 'sub', 'super', 'trans', 'tri',
    'un', 'under'
  ]);
  const SUFFIXES = new Set([
    's', 'es', 'ies', 'ed', 'ing', 'er', 'ers', 'est',
    'ly', 'ness', 'ment', 'ments', 'ful', 'fully', 'less',
    'able', 'ible', 'ability', 'ish', 'y', 'al', 'ally',
    'ity', 'ities', 'ation', 'ations', 'tion', 'tions',
    'ization', 'isation', 'ize', 'ise', 'izes', 'ises',
    'ized', 'ised', 'izing', 'ising', 'en', 'hood',
    'ship', 'ships', 'ward', 'wards', 'wise'
  ]);
  const WORD_CHAR = /[\p{L}\p{N}\p{M}_]/u;

  function isWordChar(char) {
    return Boolean(char && WORD_CHAR.test(char));
  }
  function previousCodePoint(text, index) {
    const trail = text.charCodeAt(index - 1);
    const start = index > 1 && trail >= 0xdc00 && trail <= 0xdfff
      && text.charCodeAt(index - 2) >= 0xd800 && text.charCodeAt(index - 2) <= 0xdbff
      ? index - 2 : index - 1;
    return text.slice(start, index);
  }
  function allowed(part, list) {
    return !part || list.has(part.toLowerCase());
  }

  function replace(text, rule, settings, chooseReplacement) {
    if (!rule?.regex || !text) return text;
    // Use exactly the compiled expression. No rewriting of user regex syntax.
    const flags = rule.regex.flags.includes('g')
      ? rule.regex.flags : rule.regex.flags + 'g';
    const regex = new RegExp(rule.regex.source, flags);
    let output = '';
    let cursor = 0;
    let replaced = false;

    for (const found of text.matchAll(regex)) {
      const matched = found[0];
      if (!matched || found.index < cursor) continue;
      const start = found.index;
      const end = start + matched.length;

      // Include adjacent characters only within the same word token.
      let left = start;
      while (left > cursor) {
        const ch = previousCodePoint(text, left);
        if (!isWordChar(ch)) break;
        left -= ch.length;
      }
      let right = end;
      while (right < text.length) {
        const ch = String.fromCodePoint(text.codePointAt(right));
        if (!isWordChar(ch)) break;
        right += ch.length;
      }

      const prefix = text.slice(left, start);
      const suffix = text.slice(end, right);

      // An arbitrary substring is NOT an affix. Leave the entire token as
      // typed unless every unmatched part is a known affix.
      if (!allowed(prefix, PREFIXES) || !allowed(suffix, SUFFIXES)) continue;

      output += text.slice(cursor, left);
      if (prefix) output += '\`' + prefix + '\`';
      output += chooseReplacement(rule, settings, matched);
      if (suffix) output += '\`' + suffix + '\`';
      cursor = right;
      replaced = true;
    }
    return replaced ? output + text.slice(cursor) : text;
  }

  Object.defineProperty(globalThis, 'SWTRegexAffixV2', {
    configurable: true,
    value: Object.freeze({ replace })
  });
})();
