import { describe, expect, it } from 'vitest';
import { siteFromUrl } from './site';

describe('siteFromUrl', () => {
  it('keeps the host and port, drops www.', () => {
    expect(siteFromUrl('https://github.com/acme/api/pull/42')).toBe('github.com');
    expect(siteFromUrl('https://www.google.com/search?q=x')).toBe('google.com');
    expect(siteFromUrl('http://localhost:3000/')).toBe('localhost:3000');
  });

  it('does not drop www inside a name', () => {
    expect(siteFromUrl('https://wwwx.dev/')).toBe('wwwx.dev');
  });

  it('refuses what is not a web page', () => {
    for (const url of [
      undefined,
      '',
      'chrome://extensions/',
      'chrome-extension://abc/popup.html',
      'about:blank',
      'file:///home/me/a.html',
      'not a url',
    ]) {
      expect(siteFromUrl(url)).toBeNull();
    }
  });
});
