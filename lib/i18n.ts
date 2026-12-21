import { browser } from 'wxt/browser';
import { formatMessage, languageTag, resolveLanguage, type Catalog, type Language } from './language';
import { getSettings } from './settings';

export type MessageKey = Parameters<typeof browser.i18n.getMessage>[0];

/** The chosen language's messages, once loadLanguage has read them. */
let catalog: Catalog | null = null;

/**
 * Reads the messages of the language the person chose (the browser's when
 * they chose none). Every page awaits this before it shows any text.
 */
export async function loadLanguage(): Promise<Language> {
  const { language: choice } = await getSettings();
  const language = resolveLanguage(choice, browser.i18n.getUILanguage());
  const response = await fetch(browser.runtime.getURL(`/_locales/${language}/messages.json`));
  catalog = (await response.json()) as Catalog;
  document.documentElement.lang = languageTag(language);
  return language;
}

/** One message, with $1… filled from `substitutions`. */
export function t(key: MessageKey, substitutions?: string | string[]): string {
  const entry = catalog?.[key];
  // Before loadLanguage, or a key the language lacks: the browser's language.
  return entry ? formatMessage(entry, substitutions) : browser.i18n.getMessage(key, substitutions);
}

/**
 * Fills text and accessible names: `data-i18n="key"` sets the text,
 * `data-i18n-aria-label="key"` sets aria-label and title.
 */
export function localize(root: ParentNode = document): void {
  for (const node of root.querySelectorAll<HTMLElement>('[data-i18n]')) {
    node.textContent = t(node.dataset.i18n as MessageKey);
  }
  for (const node of root.querySelectorAll<HTMLElement>('[data-i18n-aria-label]')) {
    const label = t(node.dataset.i18nAriaLabel as MessageKey);
    node.setAttribute('aria-label', label);
    node.title = label;
  }
}
