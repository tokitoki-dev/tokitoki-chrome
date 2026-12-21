import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { browser } from 'wxt/browser';
import { getDay } from './activity';
import { sample } from './sampler';
import { saveSettings, setApiKey, setSiteTracked } from './settings';

const now = new Date(2026, 11, 4, 9, 30);

// spyOn picks the callback overload of these APIs, typed to return void;
// `as never` hands it the promise value the promise overload returns.
function front(url: string, focused = true) {
  vi.spyOn(browser.windows, 'getLastFocused').mockResolvedValue({
    focused,
    tabs: [
      { active: false, url: 'https://other.com/' },
      { active: true, url },
    ],
  } as never);
}

describe('sample', () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    vi.restoreAllMocks();
    vi.spyOn(browser.idle, 'queryState').mockResolvedValue('active' as never);
    await setApiKey('tk_123');
  });

  it('records the active tab of the focused window', async () => {
    front('https://github.com/acme/api');
    expect(await sample(now)).toEqual({ recorded: 'github.com' });
    expect(await getDay(now)).toEqual({ 'github.com': [570] });
  });

  it('records nothing before sign-in', async () => {
    await browser.storage.sync.clear();
    front('https://github.com/');
    expect(await sample(now)).toEqual({ skipped: 'signed-out' });
  });

  it('records nothing while the person is away', async () => {
    vi.spyOn(browser.idle, 'queryState').mockResolvedValue('locked' as never);
    front('https://github.com/');
    expect(await sample(now)).toEqual({ skipped: 'away' });
  });

  it('records an idle computer when "stop when away" is off, but never a locked one', async () => {
    await saveSettings({ stopWhenAway: false });
    front('https://youtube.com/watch');
    vi.spyOn(browser.idle, 'queryState').mockResolvedValue('idle' as never);
    expect(await sample(now)).toEqual({ recorded: 'youtube.com' });
    vi.spyOn(browser.idle, 'queryState').mockResolvedValue('locked' as never);
    expect(await sample(now)).toEqual({ skipped: 'away' });
  });

  it('follows "record only these sites" and the social list', async () => {
    await saveSettings({ siteMode: 'only', sitePatterns: ['github.com'] });
    front('https://example.com/');
    expect(await sample(now)).toEqual({ skipped: 'excluded' });
    front('https://gist.github.com/');
    expect(await sample(now)).toEqual({ recorded: 'gist.github.com' });

    await saveSettings({ siteMode: 'except', sitePatterns: [], ignoreSocial: true });
    front('https://x.com/home');
    expect(await sample(now)).toEqual({ skipped: 'excluded' });
  });

  it('records nothing while another application is in front', async () => {
    front('https://github.com/', false);
    expect(await sample(now)).toEqual({ skipped: 'unfocused' });
  });

  it('skips browser pages and turned-off sites', async () => {
    front('chrome://settings/');
    expect(await sample(now)).toEqual({ skipped: 'not-a-site' });
    await setSiteTracked('github.com', false);
    front('https://github.com/');
    expect(await sample(now)).toEqual({ skipped: 'excluded' });
    expect(await getDay(now)).toEqual({});
  });
});
