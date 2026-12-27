/* Shared defaults for NEW filtered-word entries.
 * Separate storage key prevents older filter data and existing rules changing.
 * Used by full settings, toolbar popup and right-click Add selection.
 */
(() => {
  'use strict';
  if (globalThis.SWTWordDefaults) return;
  const KEY = 'swtNewWordDefaults';
  const FALLBACK = Object.freeze({ match:'regex', repeated:false, separators:false });
  const MATCHES = new Set(['exact','partial','whole','regex']);
  const normalize = value => ({
    match: MATCHES.has(value?.match) ? value.match : FALLBACK.match,
    repeated: value?.repeated === true,
    separators: value?.separators === true
  });
  async function load() {
    return normalize((await chrome.storage.local.get(KEY))[KEY]);
  }
  async function save(value) {
    const next = normalize(value);
    await chrome.storage.local.set({[KEY]:next});
    return next;
  }
  // Prepare a non-destructive bulk edit using the background service
  // worker's existing batch operation. Only these three fields change.
  function planForWords(settings, value) {
    const selected = normalize(value);
    const words = Array.isArray(settings?.words) ? settings.words : [];
    const wordUpdates = words
      .filter(rule => rule && typeof rule.id === 'string' &&
        (rule.match !== selected.match ||
         rule.repeated !== selected.repeated ||
         rule.separators !== selected.separators))
      .map(rule => ({
        id: rule.id,
        patch: {
          match: selected.match,
          repeated: selected.repeated,
          separators: selected.separators
        }
      }));
    return { total: words.length, changed: wordUpdates.length, wordUpdates };
  }
  function useInForm(document, value) {
    const defaults = normalize(value);
    const match = document.getElementById('newMatch');
    const repeated = document.getElementById('newRepeated');
    const separators = document.getElementById('newSeparators');
    if (match) match.value = defaults.match;
    if (repeated) repeated.checked = defaults.repeated;
    if (separators) separators.checked = defaults.separators;
  }
  Object.defineProperty(globalThis,'SWTWordDefaults',{
    configurable:false,
    value:Object.freeze({KEY,FALLBACK,normalize,load,save,useInForm,planForWords})
  });
})();
