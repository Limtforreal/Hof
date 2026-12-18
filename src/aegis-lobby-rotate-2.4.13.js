/* AEGIS 2.4.13 — orientation guard for the live multiplayer lobby.
   Does not touch the renderer, operator, weapon, controls, or match state. */
(() => {
  'use strict';

  const PROMPT_ID = 'aegisLobbyRotatePrompt';
  const LOBBY_SELECTOR = 'body:not(.playing).lobby-open';
  const portraitQuery = window.matchMedia('(orientation: portrait)');

  const createPrompt = () => {
    let prompt = document.getElementById(PROMPT_ID);
    if (prompt) return prompt;

    prompt = document.createElement('section');
    prompt.id = PROMPT_ID;
    prompt.className = 'aegis-rotate-prompt';
    prompt.hidden = true;
    prompt.setAttribute('role', 'status');
    prompt.setAttribute('aria-live', 'polite');
    prompt.setAttribute('aria-label', 'Rotate your device to landscape');

    const content = document.createElement('div');
    content.className = 'aegis-rotate-prompt__content';
    content.innerHTML = `
      <div class="aegis-rotate-prompt__brand">HALL OF FAME · TACTICAL OPERATIONS</div>
      <div class="aegis-rotate-prompt__device" aria-hidden="true"></div>
      <h2 class="aegis-rotate-prompt__title">ROTATE DEVICE</h2>
      <p class="aegis-rotate-prompt__copy">
        Turn your device sideways to enter the multiplayer lobby.
        The full tactical layout is designed for landscape play.
      </p>
      <div class="aegis-rotate-prompt__rule" aria-hidden="true"></div>
    `;
    prompt.appendChild(content);
    document.body.appendChild(prompt);
    return prompt;
  };

  const sync = () => {
    if (!document.body) return;
    const inLobby = document.body.matches(LOBBY_SELECTOR);
    const isPortrait = portraitQuery.matches;
    const prompt = document.getElementById(PROMPT_ID);

    if (inLobby && isPortrait) {
      createPrompt().hidden = false;
    } else if (prompt) {
      prompt.hidden = true;
    }
  };

  const start = () => {
    sync();

    if (document.body && 'MutationObserver' in window) {
      const observer = new MutationObserver(sync);
      observer.observe(document.body, {
        attributes: true,
        attributeFilter: ['class']
      });
    }

    if (typeof portraitQuery.addEventListener === 'function') {
      portraitQuery.addEventListener('change', sync);
    } else if (typeof portraitQuery.addListener === 'function') {
      portraitQuery.addListener(sync);
    }

    window.addEventListener('pageshow', sync, { passive: true });
    window.addEventListener('resize', sync, { passive: true });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
