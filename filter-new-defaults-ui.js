/* Bottom-of-Web-Filter preferences for future word entries. */
(() => {
  'use strict';
  const main = document.querySelector('main.page');
  if (!main || !globalThis.SWTWordDefaults || document.getElementById('swtWordDefaults')) return;
  const box = document.createElement('section');
  box.id = 'swtWordDefaults';
  box.className = 'panel swt-new-defaults';
  box.innerHTML = `
    <div class="swt-new-defaults-heading">
      <div>
        <h2>Defaults for new filters</h2>
        <span class="swt-new-defaults-info" tabindex="0" role="note"
          title="Regex is the default for new filters. Regex rules keep unmatched prefixes/suffixes in backticks (for example, ass → butt makes assing → butt`ing`). These options affect new filters only and do not change saved entries."
          aria-label="Regex is the default. Regex matches preserve extra prefix or suffix letters inside backticks. Existing entries are unchanged.">i</span>
      </div>
      <span id="swtDefaultsStatus" role="status" aria-live="polite">Loading…</span>
    </div>
    <div class="swt-new-defaults-controls">
      <label class="swt-new-defaults-match" for="swtDefaultMatch">Default match type
        <select id="swtDefaultMatch">
          <option value="exact">Exact</option>
          <option value="partial">Partial</option>
          <option value="whole">Whole containing word</option>
          <option value="regex">Regular expression</option>
        </select>
      </label>
      <label class="swt-new-defaults-toggle">
        <input id="swtDefaultRepeated" type="checkbox"> Repeat letters
      </label>
      <label class="swt-new-defaults-toggle">
        <input id="swtDefaultSeparators" type="checkbox"> Allow separators
      </label>
    </div>
    <p class="swt-new-defaults-note">Applies to new entries only. Saved filters won't change.</p>
  `;
  const reset = main.querySelector('.danger-zone');
  if (reset) reset.insertAdjacentElement('beforebegin', box);
  else main.append(box);

  const match = document.getElementById('swtDefaultMatch');
  const repeated = document.getElementById('swtDefaultRepeated');
  const separators = document.getElementById('swtDefaultSeparators');
  const status = document.getElementById('swtDefaultsStatus');
  const controls = [match,repeated,separators];
  controls.forEach(el => el.disabled = true);
  let writing = Promise.resolve();

  function render(defaults) {
    match.value = defaults.match;
    repeated.checked = defaults.repeated;
    separators.checked = defaults.separators;
  }
  function capture() {
    return {match:match.value,repeated:repeated.checked,separators:separators.checked};
  }
  function update() {
    const snapshot = capture();
    status.textContent = 'Saving…';
    writing = writing.catch(() => {}).then(() => SWTWordDefaults.save(snapshot)).then(saved => {
      status.textContent = 'Saved';
      // Keep the existing add-new row in sync, but don't overwrite an
      // in-progress match/repeat/separator edit.
      const editing = document.activeElement;
      if (!editing || !editing.closest?.('.add-grid')) {
        SWTWordDefaults.useInForm(document, saved);
      }
    }).catch(error => {
      status.textContent = 'Could not save: ' + error.message;
    });
  }

  controls.forEach(control => control.addEventListener('change',update));
  SWTWordDefaults.load().then(defaults => {
    render(defaults);
    controls.forEach(el => el.disabled = false);
    status.textContent = 'Saved';
    const editing = document.activeElement;
    if (!editing || !editing.closest?.('.add-grid')) {
      SWTWordDefaults.useInForm(document, defaults);
    }
  }).catch(error => {
    status.textContent = 'Could not load: ' + error.message;
  });
})();
