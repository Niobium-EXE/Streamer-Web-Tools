/* Site Rule Runner-compatible selective JSON exports.
 * Exports never mutate storage, and always include both rule arrays so the
 * existing merge importer can read single CSS, JS, and mixed selections.
 */
(() => {
  'use strict';
  function select(config, cssIds = [], jsIds = []) {
    const css = new Set(cssIds);
    const js = new Set(jsIds);
    const normalized = SiteRuleUtils.normalizeConfig(config);
    return {
      version: 2,
      exportedAt: new Date().toISOString(),
      cssRules: normalized.cssRules.filter(rule => css.has(rule.id)),
      jsRules: normalized.jsRules.filter(rule => js.has(rule.id))
    };
  }

  function slug(value) {
    return String(value || 'untitled')
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'untitled';
  }

  function name(payload) {
    const css = payload.cssRules.length;
    const js = payload.jsRules.length;
    if (css === 1 && !js) return 'site-rule-css-' + slug(payload.cssRules[0].title || payload.cssRules[0].selector) + '.json';
    if (js === 1 && !css) return 'site-rule-js-' + slug(payload.jsRules[0].title || payload.jsRules[0].pattern) + '.json';
    if (css && !js) return 'site-rules-css-' + css + '-selected.json';
    if (js && !css) return 'site-rules-js-' + js + '-selected.json';
    return 'site-rules-' + (css + js) + '-selected.json';
  }

  function download(payload) {
    const count = payload.cssRules.length + payload.jsRules.length;
    if (!count) throw new Error('Select one or more rules to export.');
    SWTBackup.download(name(payload), payload);
    return count;
  }

  globalThis.SWTRuleExport = Object.freeze({select, name, download});
})();
