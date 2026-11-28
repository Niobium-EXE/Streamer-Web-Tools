/* Turns the original Web Filter's long static descriptions into keyboard
 * and mouse-accessible little (i) help buttons. Status messages stay visible.
 */
(() => {
  'use strict';
  function help(text, label) {
    const wrap = document.createElement('span');
    wrap.className = 'help-wrap';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'info-button';
    button.textContent = 'i';
    button.setAttribute('aria-label', label || 'More information');
    button.setAttribute('aria-expanded', 'false');
    const bubble = document.createElement('span');
    bubble.className = 'help-popover';
    bubble.setAttribute('role', 'tooltip');
    bubble.textContent = text;
    wrap.append(button, bubble);
    return wrap;
  }

  function convertParagraph(paragraph, heading) {
    if (!paragraph || !heading || !paragraph.textContent.trim()) return;
    const info = help(paragraph.textContent.trim(), 'About ' + heading.textContent.trim());
    heading.insertAdjacentElement('afterend', info);
    paragraph.hidden = true;
    paragraph.classList.add('swt-help-original');
  }

  const hero = document.querySelector('.hero');
  if (hero) convertParagraph(hero.querySelector('p:not(.eyebrow)'), hero.querySelector('h1'));

  for (const section of document.querySelectorAll('.panel')) {
    // Keep live import result and mode status visible; only static descriptions
    // get converted to help buttons.
    for (const p of section.querySelectorAll('p.subtle:not(#importMessage):not(#swtSiteHint)')) {
      if (!p.textContent.trim()) continue;
      const scope = p.parentElement;
      const heading = scope?.querySelector('h2') || scope?.querySelector('label') ||
        scope?.closest('.panel')?.querySelector('h2');
      if (heading) convertParagraph(p, heading);
    }
  }

  const modeDetails = document.querySelector('.swt-mode-help');
  if (modeDetails) {
    const replacement = help(modeDetails.textContent.replace(/\s+/g,' ').trim(),
      'What is the difference between site blacklist and whitelist?');
    modeDetails.replaceWith(replacement);
  }

  document.addEventListener('click', event => {
    const trigger = event.target.closest?.('.info-button');
    if (trigger) {
      const wrap = trigger.closest('.help-wrap');
      for (const old of document.querySelectorAll('.help-wrap.is-open')) {
        if (old !== wrap) {
          old.classList.remove('is-open');
          old.querySelector('.info-button')?.setAttribute('aria-expanded','false');
        }
      }
      const open = wrap.classList.toggle('is-open');
      trigger.setAttribute('aria-expanded', String(open));
    } else if (!event.target.closest?.('.help-wrap')) {
      for (const old of document.querySelectorAll('.help-wrap.is-open')) {
        old.classList.remove('is-open');
        old.querySelector('.info-button')?.setAttribute('aria-expanded','false');
      }
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      for (const old of document.querySelectorAll('.help-wrap.is-open')) {
        old.classList.remove('is-open');
        old.querySelector('.info-button')?.setAttribute('aria-expanded','false');
      }
    }
  });
})();
