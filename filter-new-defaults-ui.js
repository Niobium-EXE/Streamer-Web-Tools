/* Dedicated full-page Web Filter defaults panel (not inside the iframe).
 * The choice is stored separately; existing filter rules never change.
 */
(() => {
  'use strict';
  const defaults = globalThis.SWTWordDefaults;
  const panel = document.getElementById('swtWordDefaults');
  if (!panel || !defaults) return;

  const match = document.getElementById('swtDefaultMatch');
  const repeat = document.getElementById('swtDefaultRepeated');
  const separators = document.getElementById('swtDefaultSeparators');
  const status = document.getElementById('swtDefaultsStatus');
  const frame = document.getElementById('filterSettingsFrame');
  const controls = [match, repeat, separators];
  let lastSaved = null;
  let pending = Promise.resolve();

  function render(value) {
    const next = defaults.normalize(value);
    lastSaved = next;
    if (document.activeElement !== match) match.value = next.match;
    if (document.activeElement !== repeat) repeat.checked = next.repeated;
    if (document.activeElement !== separators) separators.checked = next.separators;
    status.textContent = 'Saved automatically';
  }

  function updateNewRuleForm(value) {
    try {
      const child = frame?.contentDocument;
      // Don't interrupt someone typing a new rule in the embedded editor.
      if (!child || child.activeElement?.closest?.('.add-grid')) return;
      defaults.useInForm(child, value);
    } catch (_) {
      // The settings panel remains usable even if a browser restricts iframe access.
    }
  }

  function capture() {
    return {
      match: match.value,
      repeated: repeat.checked,
      separators: separators.checked
    };
  }

  function persist() {
    const value = capture();
    status.textContent = 'Saving…';
    pending = pending.catch(() => {}).then(async () => {
      const next = await defaults.save(value);
      render(next);
      updateNewRuleForm(next);
    }).catch(error => {
      status.textContent = 'Could not save: ' + error.message;
    });
  }

  for (const control of controls) {
    control.addEventListener('change', persist);
  }
  if (frame) {
    frame.addEventListener('load', () => {
      if (lastSaved) updateNewRuleForm(lastSaved);
    });
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes[defaults.KEY]) return;
    render(changes[defaults.KEY].newValue);
    updateNewRuleForm(lastSaved);
  });

  defaults.load().then(value => {
    render(value);
    controls.forEach(control => { control.disabled = false; });
    updateNewRuleForm(value);
  }).catch(error => {
    status.textContent = 'Could not load: ' + error.message;
  });
})();
