/* Prefix/suffix retention for regex word replacements.
 * Called by the adapted packaged filter/core.js only for regex rules.
 * A match within a larger word retains unmatched parts in backticks.
 *
 * Examples (without surroundBrackets):
 *   ass + "assing"   -> "butt\`ing\`"
 *   ass + "unass"    -> "\`un\`butt"
 *   ass + "unassing" -> "\`un\`butt\`ing\`"
 */
(() => {
  'use strict';
  if (globalThis.SWTRegexAffix) return;

  // A "word" includes digits, underscore, letters and combining marks.
  // Unicode code points are handled without splitting surrogate pairs.
  const WORD_CHAR = /[\p{L}\p{N}\p{M}_]/u;

  function isWordChar(char) {
    return Boolean(char && WORD_CHAR.test(char));
  }

  function replace(text, rule, settings, chooseReplacement) {
    if (!rule?.regex || !text) return text;
    // Use the unmodified source/flags. Custom capture groups,
    // backreferences, lookarounds, and multi-word expressions all retain
    // their ordinary regex semantics.
    const flags = rule.regex.flags.includes('g')
      ? rule.regex.flags : rule.regex.flags + 'g';
    const regex = new RegExp(rule.regex.source, flags);
    let output = '';
    let cursor = 0;
    let replaced = false;

    for (const found of text.matchAll(regex)) {
      const matched = found[0];
      // Skip zero-width expressions and overlapping matches. The original
      // filter also cannot meaningfully replace an empty matched word.
      if (!matched || found.index < cursor) continue;
      const start = found.index;
      const end = start + matched.length;

      // Find only characters immediately adjacent to the matched pattern.
      let left = start;
      while (left > cursor) {
        const char = String.fromCodePoint(text.codePointAt(left - 1));
        // Handle UTF-16 surrogate pairs when scanning backward.
        const previous = /[\uDC00-\uDFFF]/.test(text.charAt(left - 1))
          && left > 1 ? String.fromCodePoint(text.codePointAt(left - 2)) : char;
        if (!isWordChar(previous)) break;
        left -= previous.length;
      }
      let right = end;
      while (right < text.length) {
        const char = String.fromCodePoint(text.codePointAt(right));
        if (!isWordChar(char)) break;
        right += char.length;
      }
      const prefix = text.slice(left, start);
      const suffix = text.slice(end, right);
      output += text.slice(cursor, left);
      if (prefix) output += '\`' + prefix + '\`';
      output += chooseReplacement(rule, settings, matched);
      if (suffix) output += '\`' + suffix + '\`';
      cursor = right;
      replaced = true;
    }
    return replaced ? output + text.slice(cursor) : text;
  }

  Object.defineProperty(globalThis, 'SWTRegexAffix', {
    value: Object.freeze({replace}),
    configurable: false
  });
})();
