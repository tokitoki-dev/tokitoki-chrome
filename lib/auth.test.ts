import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { browser } from 'wxt/browser';
import { CLIENT_ID, codeFromRedirect, finishSignIn, redirectUri, SignInError, startSignIn } from './auth';
import { codeChallenge } from './pkce';
import { getAccount, getApiKey } from './settings';

const REDIRECT = 'chrome-extension://abcdefghijklmnopabcdefghijklmnop/auth.html';

describe('codeFromRedirect', () => {
  it('returns the code when the state matches', () => {
    expect(codeFromRedirect(`${REDIRECT}?code=c1&state=s1`, 's1')).toBe('c1');
  });

  it('refuses a missing redirect, a wrong state, an error or no code', () => {
    expect(() => codeFromRedirect(`${REDIRECT}?code=c1&state=other`, 's1')).toThrow(/state/);
    expect(() => codeFromRedirect(`${REDIRECT}?error=access_denied&state=s1`, 's1')).toThrow(
      /access_denied/,
    );
    expect(() => codeFromRedirect(`${REDIRECT}?state=s1`, 's1')).toThrow(/no code/);
  });
});

describe('sign-in in a tab', () => {
  let opened: { url: string; index?: number; openerTabId?: number }[];

  beforeEach(() => {
    fakeBrowser.reset();
    opened = [];
    vi.spyOn(browser.runtime, 'getURL').mockReturnValue(REDIRECT as never);
    vi.spyOn(browser.tabs, 'query').mockResolvedValue([{ id: 7, index: 2, windowId: 1 }] as never);
    vi.spyOn(browser.tabs, 'create').mockImplementation((async (props: { url: string }) => {
      opened.push(props);
      return { id: 8 };
    }) as never);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  /** Starts sign-in and returns the authorize URL its tab opened at. */
  async function start(): Promise<URL> {
    await startSignIn();
    return new URL(opened[0]!.url);
  }

  it('opens the server beside the current tab, and finishes from the redirect', async () => {
    const authorize = await start();
    expect(opened[0]).toMatchObject({ index: 3, openerTabId: 7 });
    expect(authorize.origin + authorize.pathname).toBe('http://localhost:9093/oauth/authorize');
    expect(authorize.searchParams.get('client_id')).toBe(CLIENT_ID);
    expect(authorize.searchParams.get('redirect_uri')).toBe(redirectUri());
    expect(authorize.searchParams.get('code_challenge_method')).toBe('S256');

    const fetchMock = vi.fn(async () =>
      Response.json({ api_key: 'tk_123', email: 'you@example.com', username: 7 }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const state = authorize.searchParams.get('state');
    expect(await finishSignIn(`${REDIRECT}?code=c1&state=${state}`)).toEqual({ returnTab: 7 });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.toString()).toBe('http://localhost:9093/oauth/token');
    const form = init.body as URLSearchParams;
    expect(form.get('code')).toBe('c1');
    expect(form.get('redirect_uri')).toBe(REDIRECT);
    expect(await codeChallenge(form.get('code_verifier')!)).toBe(authorize.searchParams.get('code_challenge'));
    expect(await getApiKey()).toBe('tk_123');
    expect(await getAccount()).toEqual({ email: 'you@example.com' });

    // One flow, one code: the same redirect again finds nothing in progress.
    await expect(finishSignIn(`${REDIRECT}?code=c1&state=${state}`)).rejects.toThrow(/no sign-in/);
  });

  it('refuses a redirect it did not ask for, and keeps the flow in progress', async () => {
    const authorize = await start();
    await expect(finishSignIn(`${REDIRECT}?code=c1&state=forged`)).rejects.toThrow(/state/);
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ api_key: 'tk_123' })));
    await finishSignIn(`${REDIRECT}?code=c1&state=${authorize.searchParams.get('state')}`);
    expect(await getApiKey()).toBe('tk_123');
  });

  it('stores nothing when the server refuses the code', async () => {
    const authorize = await start();
    vi.stubGlobal('fetch', vi.fn(async () => new Response('no', { status: 400 })));
    await expect(
      finishSignIn(`${REDIRECT}?code=c1&state=${authorize.searchParams.get('state')}`),
    ).rejects.toThrow(SignInError);
    expect(await getApiKey()).toBeNull();
  });
});
