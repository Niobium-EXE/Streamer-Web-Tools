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
  const applyAllButton = document.getElementById('swtApplyDefaultsToAll');
  const applyStatus = document.getElementById('swtApplyDefaultsStatus');
  const frame = document.getElementById('filterSettingsFrame');
  const controls = [match, repeat, separators];
  let lastSaved = null;
  let pending = Promise.resolve();
  let saveFailure = null;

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
    saveFailure = null;
    pending = pending.catch(() => {}).then(async () => {
      const next = await defaults.save(value);
      render(next);
      updateNewRuleForm(next);
    }).catch(error => {
      saveFailure = error;
      status.textContent = 'Could not save: ' + error.message;
    });
  }

  for (const control of controls) {
    control.addEventListener('change', persist);
  }

  // Explicit bulk action, separate from automatically saving new-word defaults.
  // The background's existing batch operation updates only matched IDs and
  // preserves the rest of the settings. No word is altered before confirmation.
  if (applyAllButton && applyStatus) {
    applyAllButton.addEventListener('click', async () => {
      applyAllButton.disabled = true;
      applyStatus.textContent = 'Checking saved filters…';
      try {
        // A change to the defaults immediately before clicking Apply must be
        // saved first so the bulk update uses the value the user selected.
        await pending;
        if (saveFailure) throw saveFailure;
        const chosen = await defaults.load();
        const current = await chrome.runtime.sendMessage({ type:'lpf:get-settings' });
        if (!current?.ok) throw Error(current?.error || 'Could not read saved filters.');
        const plan = defaults.planForWords(current.settings, chosen);
        if (!plan.total) {
          applyStatus.textContent = 'No saved filters to update.';
          return;
        }
        if (!plan.changed) {
          applyStatus.textContent = 'All ' + plan.total + ' saved filters already use these defaults.';
          return;
        }

        const description =
          'Apply the current defaults to ALL ' + plan.total + ' saved filters?\n\n' +
          plan.changed + ' filter(s) will change.\n' +
          'Match type: ' + chosen.match + '\n' +
          'Repeated letters: ' + (chosen.repeated ? 'On' : 'Off') + '\n' +
          'Separators: ' + (chosen.separators ? 'On' : 'Off') + '\n\n' +
          'Words, replacements, enabled states, and other settings are kept. ' +
          'This bulk change cannot be automatically undone. ' +
          'Export a filter backup first if you may want to restore the old options.';
        if (!window.confirm(description)) {
          applyStatus.textContent = 'No filters were changed.';
          return;
        }

        applyStatus.textContent = 'Updating ' + plan.changed + ' filters…';
        const result = await chrome.runtime.sendMessage({
          type:'lpf:mutate-settings',
          operation:{kind:'batch',wordUpdates:plan.wordUpdates}
        });
        if (!result?.ok) throw Error(result?.error || 'Could not update saved filters.');
        applyStatus.textContent = 'Updated ' + plan.changed + ' of ' +
          plan.total + ' saved filters. Word text and replacements kept.';
      } catch (error) {
        applyStatus.textContent = 'Could not apply defaults: ' + error.message;
      } finally {
        applyAllButton.disabled = false;
      }
    });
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
    if (applyAllButton) applyAllButton.disabled = false;
    updateNewRuleForm(value);
  }).catch(error => {
    status.textContent = 'Could not load: ' + error.message;
  });
})();
