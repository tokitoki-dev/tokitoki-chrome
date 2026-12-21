import { browser } from 'wxt/browser';

export type MessageKey = Parameters<typeof browser.i18n.getMessage>[0];

/** One message, with $1… filled from `substitutions`. */
export function t(key: MessageKey, substitutions?: string | string[]): string {
  return browser.i18n.getMessage(key, substitutions);
}

/**
 * Fills text and accessible names from _locales: `data-i18n="key"` sets the
 * text, `data-i18n-aria-label="key"` sets aria-label and title. Sets the
 * document's language to the browser's, which picks the CJK font stack.
 */
export function localize(root: ParentNode = document): void {
  document.documentElement.lang = browser.i18n.getUILanguage();
  for (const node of root.querySelectorAll<HTMLElement>('[data-i18n]')) {
    node.textContent = browser.i18n.getMessage(node.dataset.i18n as MessageKey);
  }
  for (const node of root.querySelectorAll<HTMLElement>('[data-i18n-aria-label]')) {
    const label = browser.i18n.getMessage(node.dataset.i18nAriaLabel as MessageKey);
    node.setAttribute('aria-label', label);
    node.title = label;
  }
}
