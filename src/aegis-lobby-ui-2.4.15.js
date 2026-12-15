/* AEGIS 2.4.15 — consistent live UI version labels. */
(() => {
  'use strict';
  const VERSION = '2.4.15';
  const HOF_PATTERN = /\bHOF[\s\u00a0]*UI[\s\u00a0]*\d+(?:\.\d+){1,2}\b/gi;
  const LOBBY_PATTERN = /\bLOBBY[\s\u00a0]*UI[\s\u00a0]*\d+(?:\.\d+){1,2}\b/gi;

  const update = (root) => {
    if (!root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let node;
    while ((node = walker.nextNode())) {
      const value = node.nodeValue || '';
      HOF_PATTERN.lastIndex = 0;
      LOBBY_PATTERN.lastIndex = 0;
      if (HOF_PATTERN.test(value) || LOBBY_PATTERN.test(value)) nodes.push(node);
    }
    for (const textNode of nodes) {
      const current = textNode.nodeValue || '';
      const value = current
        .replace(HOF_PATTERN, 'HOF UI ' + VERSION)
        .replace(LOBBY_PATTERN, 'LOBBY UI ' + VERSION);
      // Writing nodeValue always queues a characterData mutation, even when the
      // text is unchanged. Only write real changes, otherwise the observer below
      // re-triggers itself forever and freezes the page.
      if (value !== current) textNode.nodeValue = value;
    }
    if (document.documentElement.dataset.aegisUiVersion !== VERSION) {
      document.documentElement.dataset.aegisUiVersion = VERSION;
    }
  };

  // Coalesce bursts of DOM mutations (HUD/lobby updates) into one scan per frame.
  let scheduled = false;
  const scheduleUpdate = () => {
    if (scheduled) return;
    scheduled = true;
    const run = () => { scheduled = false; update(document.body); };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
    else setTimeout(run, 16);
  };

  const start = () => {
    update(document.body);
    if ('MutationObserver' in window && document.body) {
      new MutationObserver(scheduleUpdate).observe(document.body, {
        subtree:true, childList:true, characterData:true
      });
    }
    window.addEventListener('pageshow', () => update(document.body), {passive:true});
    window.addEventListener('load', () => update(document.body), {passive:true});
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, {once:true});
  } else {
    start();
  }
})();
