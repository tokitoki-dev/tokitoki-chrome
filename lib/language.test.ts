import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { formatMessage, LANGUAGES, languageTag, resolveLanguage, type Catalog } from './language';

const catalog = (language: string): Catalog =>
  JSON.parse(readFileSync(new URL(`../public/_locales/${language}/messages.json`, import.meta.url), 'utf8'));

describe('resolveLanguage', () => {
  it('keeps a choice, and follows the browser otherwise', () => {
    expect(resolveLanguage('ja', 'en-US')).toBe('ja');
    expect(resolveLanguage('auto', 'zh-CN')).toBe('zh_CN');
    expect(resolveLanguage('auto', 'zh-TW')).toBe('zh_CN');
    expect(resolveLanguage('auto', 'ja')).toBe('ja');
    expect(resolveLanguage('auto', 'fr-FR')).toBe('en');
    expect(languageTag('zh_CN')).toBe('zh-CN');
  });
});

describe('formatMessage', () => {
  it('fills placeholders the way chrome.i18n does', () => {
    const entry = { message: 'Remove $ITEM$ ($$5)', placeholders: { item: { content: '$1' } } };
    expect(formatMessage(entry, 'github.com')).toBe('Remove github.com ($5)');
    expect(formatMessage({ message: 'Saved' })).toBe('Saved');
  });
});

describe('the catalogs', () => {
  it('are exactly the languages offered, each with every message', () => {
    const dirs = readdirSync(new URL('../public/_locales/', import.meta.url)).sort();
    expect(dirs).toEqual([...LANGUAGES].sort());
    const keys = Object.keys(catalog('en')).sort();
    for (const language of LANGUAGES) expect(Object.keys(catalog(language)).sort()).toEqual(keys);
  });
});
