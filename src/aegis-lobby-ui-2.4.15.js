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
      let value = textNode.nodeValue || '';
      value = value.replace(HOF_PATTERN, 'HOF UI ' + VERSION);
      value = value.replace(LOBBY_PATTERN, 'LOBBY UI ' + VERSION);
      textNode.nodeValue = value;
    }
    document.documentElement.dataset.aegisUiVersion = VERSION;
  };

  const start = () => {
    update(document.body);
    if ('MutationObserver' in window && document.body) {
      new MutationObserver(() => update(document.body)).observe(document.body, {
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
