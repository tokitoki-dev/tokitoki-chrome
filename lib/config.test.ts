import { describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { browser } from 'wxt/browser';
import { BASE_URL } from './config';

describe('test environment', () => {
  it('bakes a server origin into the build', () => {
    expect(new URL(BASE_URL).origin).toBe(BASE_URL);
  });

  it('provides an in-memory browser API', async () => {
    fakeBrowser.reset();
    await browser.storage.local.set({ probe: 1 });
    expect(await browser.storage.local.get('probe')).toEqual({ probe: 1 });
  });
});
