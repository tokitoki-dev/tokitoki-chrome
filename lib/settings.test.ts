import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { browser } from 'wxt/browser';
import {
  DEFAULT_SETTINGS,
  getAccount,
  getApiKey,
  getSettings,
  getSiteStatus,
  isSiteTracked,
  readSettings,
  saveSettings,
  setApiKey,
  setSiteTracked,
  signOut,
  touchesSettings,
} from './settings';

describe('settings', () => {
  beforeEach(() => fakeBrowser.reset());

  it('has no key until one is set, and forgets it on sign-out', async () => {
    expect(await getApiKey()).toBeNull();
    await setApiKey('tk_123', { email: 'you@example.com' });
    expect(await getApiKey()).toBe('tk_123');
    expect(await getAccount()).toEqual({ email: 'you@example.com' });
    await signOut();
    expect(await getApiKey()).toBeNull();
    expect(await getAccount()).toEqual({});
  });

  it('starts from the defaults and ignores malformed values', async () => {
    expect(await getSettings()).toEqual(DEFAULT_SETTINGS);
    expect(
      readSettings({
        recordMode: 'everything',
        stopWhenAway: 'yes',
        sitePatterns: ['github.com', 3, ''],
        projectRules: [{ match: 'a', project: 'b', extra: 1 }, { match: 'a' }, null],
      }),
    ).toEqual({ ...DEFAULT_SETTINGS, sitePatterns: ['github.com'], projectRules: [{ match: 'a', project: 'b' }] });
  });

  it('keeps rules still being written out of storage', async () => {
    await saveSettings({
      projectRules: [
        { match: 'github.com/acme', project: 'acme' },
        { match: 'localhost', project: '' },
      ],
    });
    expect((await getSettings()).projectRules).toEqual([{ match: 'github.com/acme', project: 'acme' }]);
  });

  it('turns a site off and on again', async () => {
    expect(await isSiteTracked('github.com')).toBe(true);
    await setSiteTracked('github.com', false);
    expect(await isSiteTracked('github.com')).toBe(false);
    expect(await isSiteTracked('gitlab.com')).toBe(true);
    await setSiteTracked('github.com', true);
    expect(await isSiteTracked('github.com')).toBe(true);
  });

  it('says when the social list keeps a site out', async () => {
    await saveSettings({ ignoreSocial: true });
    expect(await getSiteStatus('www.reddit.com')).toBe('social');
  });

  it('notices changes to the key, the account and every option, in sync only', () => {
    expect(touchesSettings({ projectRules: {} }, 'sync')).toBe(true);
    expect(touchesSettings({ account: {} }, 'sync')).toBe(true);
    expect(touchesSettings({ projectRules: {} }, 'local')).toBe(false);
    expect(touchesSettings({ unrelated: {} }, 'sync')).toBe(false);
  });

  it('stores options in sync', async () => {
    await saveSettings({ recordMode: 'full' });
    expect(await browser.storage.sync.get('recordMode')).toEqual({ recordMode: 'full' });
  });
});
