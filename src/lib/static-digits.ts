// Pages are built with the digits of their language. When the visitor chose 0 to 9 instead, the
// text that came with the page is changed here; exercises write their numbers themselves.

import { latinDigits } from '../i18n/digits.ts';

export function applyDigits(root: HTMLElement = document.body): void {
  if (document.documentElement.dataset['digits'] !== 'latin') return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, (node) =>
    node.parentElement?.closest('astro-island, script, style')
      ? NodeFilter.FILTER_REJECT
      : NodeFilter.FILTER_ACCEPT,
  );
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.nodeValue ?? '';
    const latin = latinDigits(text);
    if (latin !== text) node.nodeValue = latin;
  }
}
