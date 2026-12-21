/**
 * The languages the extension is written in, as public/_locales names them,
 * and the person's choice among them. Pure, so settings.ts and i18n.ts can
 * both use it.
 *
 * chrome.i18n always answers in the browser's own language and cannot be told
 * otherwise, so the pages read the chosen _locales file themselves (i18n.ts).
 * The manifest's name and description are the one place that stays in the
 * browser's language: Chrome reads them before any page runs.
 */
export const LANGUAGES = ['en', 'zh_CN', 'ja'] as const;
export type Language = (typeof LANGUAGES)[number];
/** `auto` follows the browser's language. */
export type LanguageChoice = 'auto' | Language;

export function isLanguageChoice(value: unknown): value is LanguageChoice {
  return value === 'auto' || (LANGUAGES as readonly unknown[]).includes(value);
}

/**
 * The language to show. Following the browser, any Chinese is Chinese and
 * anything that is neither Chinese nor Japanese is English.
 */
export function resolveLanguage(choice: LanguageChoice, browserLanguage: string): Language {
  if (choice !== 'auto') return choice;
  const tag = browserLanguage.toLowerCase();
  if (tag.startsWith('zh')) return 'zh_CN';
  if (tag.startsWith('ja')) return 'ja';
  return 'en';
}

/** The BCP 47 tag for <html lang>, which picks the CJK font stack. */
export function languageTag(language: Language): string {
  return language.replace('_', '-');
}

/** One entry of a _locales messages.json. */
export type CatalogEntry = { message: string; placeholders?: Record<string, { content: string }> };
export type Catalog = Record<string, CatalogEntry>;

/**
 * A message as chrome.i18n.getMessage formats it: named placeholders
 * ($ITEM$, any case) become their content, then $1…$9 the substitutions,
 * and $$ a dollar sign.
 */
export function formatMessage(entry: CatalogEntry, substitutions: string | string[] = []): string {
  const subs = typeof substitutions === 'string' ? [substitutions] : substitutions;
  const placeholders = Object.fromEntries(
    Object.entries(entry.placeholders ?? {}).map(([name, p]) => [name.toLowerCase(), p.content]),
  );
  return entry.message
    .replace(/\$([a-z0-9_@]+)\$/gi, (whole, name: string) => placeholders[name.toLowerCase()] ?? whole)
    .replace(/\$(\$|[1-9])/g, (_, which: string) => (which === '$' ? '$' : (subs[Number(which) - 1] ?? '')));
}
