import { browser } from 'wxt/browser';
import { BASE_URL } from './config';
import { codeChallenge, randomToken } from './pkce';
import { setApiKey } from './settings';

/**
 * Sign-in: OAuth 2.0 authorization code with PKCE, through the browser's own
 * auth window, ending in the person's Tokitoki API key — the same key the CLI
 * and the editor plugins use — kept in storage.sync.
 *
 * The server side of this contract:
 *
 *   GET  {BASE_URL}/oauth/authorize
 *        ?response_type=code&client_id=tokitoki-browser
 *        &redirect_uri=https://<extension id>.chromiumapp.org/
 *        &code_challenge=…&code_challenge_method=S256&state=…
 *        Signs the person in if needed, asks them to allow the extension, then
 *        redirects to redirect_uri?code=…&state=… (or ?error=…&state=…).
 *
 *   POST {BASE_URL}/oauth/token   (application/x-www-form-urlencoded)
 *        grant_type=authorization_code&code=…&redirect_uri=…
 *        &client_id=tokitoki-browser&code_verifier=…
 *        → 200 { "api_key": "…", "email": "…", "username": "…" }
 *        email and username are optional; the options page shows whichever
 *        it gets, to say which account the browser reports to.
 *
 * The browser delivers a chromiumapp.org redirect to this extension only, and
 * the code is worthless without the verifier, which never leaves here.
 */
export const CLIENT_ID = 'tokitoki-browser';

export class SignInError extends Error {}

export async function signIn(): Promise<void> {
  const verifier = randomToken();
  const state = randomToken(16);
  const redirectUri = browser.identity.getRedirectURL();

  const authorize = new URL('/oauth/authorize', BASE_URL);
  authorize.search = new URLSearchParams({
    response_type: 'code',
    client_id: CLIENT_ID,
    redirect_uri: redirectUri,
    code_challenge: await codeChallenge(verifier),
    code_challenge_method: 'S256',
    state,
  }).toString();

  const returned = await browser.identity.launchWebAuthFlow({
    url: authorize.toString(),
    interactive: true,
  });
  const code = codeFromRedirect(returned, state);

  const response = await fetch(new URL('/oauth/token', BASE_URL), {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      client_id: CLIENT_ID,
      code_verifier: verifier,
    }),
  });
  if (!response.ok) throw new SignInError(`token request failed: ${response.status}`);
  const body: unknown = await response.json();
  const { api_key: key, email, username } = body as Record<string, unknown>;
  if (typeof key !== 'string' || !key) throw new SignInError('token response has no api_key');
  await setApiKey(key, {
    ...(typeof email === 'string' && email ? { email } : {}),
    ...(typeof username === 'string' && username ? { username } : {}),
  });
}

/** The authorization code from the redirect, once its state is checked. */
export function codeFromRedirect(redirect: string | undefined, state: string): string {
  if (!redirect) throw new SignInError('sign-in window closed');
  const params = new URL(redirect).searchParams;
  if (params.get('state') !== state) throw new SignInError('state mismatch');
  const error = params.get('error');
  if (error) throw new SignInError(error);
  const code = params.get('code');
  if (!code) throw new SignInError('no code in redirect');
  return code;
}
