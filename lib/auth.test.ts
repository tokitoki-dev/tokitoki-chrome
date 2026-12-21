import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { browser } from 'wxt/browser';
import { CLIENT_ID, codeFromRedirect, signIn, SignInError } from './auth';
import { codeChallenge } from './pkce';
import { getAccount, getApiKey } from './settings';

const REDIRECT = 'https://abc.chromiumapp.org/';

describe('codeFromRedirect', () => {
  it('returns the code when the state matches', () => {
    expect(codeFromRedirect(`${REDIRECT}?code=c1&state=s1`, 's1')).toBe('c1');
  });

  it('refuses a missing redirect, a wrong state, an error or no code', () => {
    expect(() => codeFromRedirect(undefined, 's1')).toThrow(SignInError);
    expect(() => codeFromRedirect(`${REDIRECT}?code=c1&state=other`, 's1')).toThrow(/state/);
    expect(() => codeFromRedirect(`${REDIRECT}?error=access_denied&state=s1`, 's1')).toThrow(
      /access_denied/,
    );
    expect(() => codeFromRedirect(`${REDIRECT}?state=s1`, 's1')).toThrow(/no code/);
  });
});

describe('signIn', () => {
  beforeEach(() => {
    fakeBrowser.reset();
    vi.spyOn(browser.identity, 'getRedirectURL').mockReturnValue(REDIRECT);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('runs the PKCE flow and stores the key', async () => {
    let authorize!: URL;
    vi.spyOn(browser.identity, 'launchWebAuthFlow').mockImplementation(async ({ url }) => {
      authorize = new URL(url);
      return `${REDIRECT}?code=c1&state=${authorize.searchParams.get('state')}`;
    });
    const fetchMock = vi.fn(async () =>
      Response.json({ api_key: 'tk_123', email: 'you@example.com', username: 7 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await signIn();

    expect(authorize.origin + authorize.pathname).toBe('http://localhost:9093/oauth/authorize');
    expect(authorize.searchParams.get('client_id')).toBe(CLIENT_ID);
    expect(authorize.searchParams.get('redirect_uri')).toBe(REDIRECT);
    expect(authorize.searchParams.get('code_challenge_method')).toBe('S256');

    const [url, init] = fetchMock.mock.calls[0] as unknown as [URL, RequestInit];
    expect(url.toString()).toBe('http://localhost:9093/oauth/token');
    const form = init.body as URLSearchParams;
    expect(form.get('code')).toBe('c1');
    expect(await codeChallenge(form.get('code_verifier')!)).toBe(
      authorize.searchParams.get('code_challenge'),
    );
    expect(await getApiKey()).toBe('tk_123');
    expect(await getAccount()).toEqual({ email: 'you@example.com' });
  });

  it('stores nothing when the server refuses the code', async () => {
    vi.spyOn(browser.identity, 'launchWebAuthFlow').mockImplementation(
      async ({ url }) => `${REDIRECT}?code=c1&state=${new URL(url).searchParams.get('state')}`,
    );
    vi.stubGlobal('fetch', vi.fn(async () => new Response('no', { status: 400 })));
    await expect(signIn()).rejects.toThrow(SignInError);
    expect(await getApiKey()).toBeNull();
  });
});
