'use strict';
(() => {
  const frame = document.getElementById('filterSettingsFrame');
  const status = document.getElementById('backupStatus');
  const toast = document.getElementById('settingsNotice');
  // Per-filter-setting switch (not the defaults for new words).
  const affixToggle = document.getElementById('swtRegexAffixesEnabled');
  const affixStatus = document.getElementById('swtRegexAffixStatus');
  if (affixToggle && affixStatus) {
    let lastSaved = true;

    function showAffixState(enabled) {
      lastSaved = enabled !== false;
      affixToggle.checked = lastSaved;
      affixToggle.disabled = false;
      affixStatus.textContent = 'Saved automatically';
    }

    chrome.runtime.sendMessage({type:'lpf:get-settings'}).then(reply => {
      if (!reply?.ok) throw Error(reply?.error || 'Unable to read filter settings');
      showAffixState(reply.settings?.regexAffixesEnabled);
    }).catch(error => {
      affixStatus.textContent = 'Could not load: ' + error.message;
    });

    affixToggle.addEventListener('change', async () => {
      const desired = affixToggle.checked;
      affixToggle.disabled = true;
      affixStatus.textContent = 'Saving…';
      try {
        const reply = await chrome.runtime.sendMessage({
          type:'lpf:mutate-settings',
          operation:{kind:'patch',patch:{regexAffixesEnabled: desired}}
        });
        if (!reply?.ok) throw Error(reply?.error || 'Could not update regex setting');
        showAffixState(reply.settings?.regexAffixesEnabled);
      } catch (error) {
        affixToggle.checked = lastSaved;
        affixStatus.textContent = 'Could not save: ' + error.message;
      } finally {
        affixToggle.disabled = false;
      }
    });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.settings && !affixToggle.disabled) {
        showAffixState(changes.settings.newValue?.regexAffixesEnabled);
      }
    });
  }

  function resizeFrame() {
    try {
      const doc = frame?.contentDocument;
      if (doc) frame.style.height =
        Math.max(650, doc.documentElement.scrollHeight + 36) + 'px';
    } catch (_) {}
  }
  if (frame) {
    frame.addEventListener('load', () => {
      resizeFrame();
      try { new ResizeObserver(resizeFrame).observe(frame.contentDocument.documentElement); }
      catch (_) {}
    });
  }

  function navigate(name) {
    if (!['overview','css','js','filter','data'].includes(name)) return;
    showSection(name);
    history.replaceState(null, '', '#' + name);
    if (name === 'filter') requestAnimationFrame(resizeFrame);
    window.scrollTo({top:0,behavior:'instant'});
  }
  document.querySelectorAll('.nav').forEach(button =>
    button.addEventListener('click', () => {
      history.replaceState(null, '', '#' + button.dataset.section);
      if (button.dataset.section === 'filter') requestAnimationFrame(resizeFrame);
      window.scrollTo({top:0,behavior:'instant'});
    })
  );
  document.querySelectorAll('[data-go]').forEach(button =>
    button.addEventListener('click', () => navigate(button.dataset.go))
  );
  document.querySelectorAll('[data-start-rule]').forEach(button =>
    button.addEventListener('click', () => {
      navigate(button.dataset.startRule);
      openEditor(button.dataset.startRule);
    })
  );

  // Let info buttons open on touch/click and keyboard, in addition to hover.
  function closeHelp(except = null) {
    document.querySelectorAll('.help-wrap.is-open').forEach(wrap => {
      if (except === wrap) return;
      wrap.classList.remove('is-open');
      wrap.querySelector('.info-button')?.setAttribute('aria-expanded','false');
    });
  }
  document.addEventListener('click', event => {
    const trigger = event.target.closest?.('.info-button');
    if (!trigger) {
      if (!event.target.closest?.('.help-wrap')) closeHelp();
      return;
    }
    event.preventDefault();
    const wrap = trigger.closest('.help-wrap');
    closeHelp(wrap);
    const opened = wrap.classList.toggle('is-open');
    trigger.setAttribute('aria-expanded', String(opened));
    event.stopPropagation();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      closeHelp();
      if (document.activeElement?.classList?.contains('info-button')) document.activeElement.blur();
    }
  });

  async function refreshOverview() {
    try {
      const reply = await chrome.runtime.sendMessage({type:'lpf:get-settings'});
      if (!reply?.ok) throw Error(reply?.error || 'Filter status not available');
      document.getElementById('overviewFilterStatus').textContent = reply.settings?.enabled ? 'On' : 'Off';
    } catch (_) {
      document.getElementById('overviewFilterStatus').textContent = '—';
    }
  }
  refreshOverview();
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.settings) refreshOverview();
  });

  document.getElementById('filterExport').addEventListener('click', async () => {
    try {
      SWTBackup.download('streamer-web-filter.json',
        (await chrome.storage.local.get('settings')).settings || LiveProfanityCore.defaultSettings());
      status.textContent = 'Web Filter backup downloaded.';
    } catch(error) { status.textContent = 'Could not export filter: ' + error.message; }
  });
  document.getElementById('filterImport').addEventListener('click', () =>
    document.getElementById('filterFile').click()
  );
  document.getElementById('filterFile').addEventListener('change', async event => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    try {
      const counts = await SWTBackup.mergeFilter(JSON.parse(await file.text()));
      status.textContent = 'Web Filter: ' + counts.added + ' added, ' + counts.updated +
        ' updated. Other entries preserved.';
    } catch(error) {
      status.textContent = 'Filter import failed: ' + error.message;
    }
  });

  const initial = location.hash.slice(1);
  if (['overview','css','js','filter','data'].includes(initial) && initial !== 'overview') {
    document.querySelectorAll('.nav').forEach(b => b.classList.toggle('active',b.dataset.section === initial));
    document.querySelectorAll('.section').forEach(section => section.classList.toggle('hidden', section.id !== 'section-' + initial));
    if (initial === 'filter') requestAnimationFrame(resizeFrame);
  }

  if (toast) toast.addEventListener('click', () => { toast.hidden = true; });
})();
