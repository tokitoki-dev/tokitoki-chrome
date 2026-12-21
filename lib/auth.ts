import { browser } from 'wxt/browser';
import { BASE_URL } from './config';
import { codeChallenge, randomToken } from './pkce';
import { setApiKey } from './settings';

/**
 * Sign-in: OAuth 2.0 authorization code with PKCE, in a tab beside the one
 * the person is on, ending in their Tokitoki API key — the same key the CLI
 * and the editor plugins use — kept in storage.sync.
 *
 * A tab rather than chrome.identity's auth window: that window's size cannot
 * be set, and on a Mac with Chrome in full screen it takes a whole Space of
 * its own. The server redirects to this extension's own page, auth.html
 * (web-accessible to the server's origin alone), which finishes the flow and
 * closes the tab.
 *
 * The server side of this contract (tokitoki-nextjs, app/oauth/):
 *
 *   GET  {BASE_URL}/oauth/authorize
 *        ?response_type=code&client_id=tokitoki-browser
 *        &redirect_uri=chrome-extension://<extension id>/auth.html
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
 * The verifier never leaves this extension: a code that reaches anyone else
 * is worthless to them.
 */
export const CLIENT_ID = 'tokitoki-browser';

/** The flow in progress. storage.session: it outlives the service worker, not the browser. */
const PENDING = 'signInPending';
type Pending = { state: string; verifier: string; returnTab?: number };

export class SignInError extends Error {}

export function redirectUri(): string {
  return browser.runtime.getURL('/auth.html');
}

/** Opens the server's sign-in page in a tab next to the active one. */
export async function startSignIn(): Promise<void> {
  const verifier = randomToken();
  const state = randomToken(16);
  const [from] = await browser.tabs.query({ active: true, lastFocusedWindow: true });
  await browser.storage.session.set({
    [PENDING]: { state, verifier, returnTab: from?.id } satisfies Pending,
  });

  const authorize = new URL('/oauth/authorize', BASE_URL);
  authorize.search = new URLSearchParams({
    response_type: 'code',
    client_id: CLIENT_ID,
    redirect_uri: redirectUri(),
    code_challenge: await codeChallenge(verifier),
    code_challenge_method: 'S256',
    state,
  }).toString();

  await browser.tabs.create({
    url: authorize.toString(),
    ...(from?.id !== undefined ? { windowId: from.windowId, index: from.index + 1, openerTabId: from.id } : {}),
  });
}

/**
 * Finishes the flow from the address the server sent auth.html to: checks the
 * state, redeems the code, stores the key. Returns the tab sign-in began on.
 */
export async function finishSignIn(returned: string): Promise<{ returnTab?: number }> {
  const { [PENDING]: pending } = (await browser.storage.session.get(PENDING)) as { [PENDING]?: Pending };
  if (!pending) throw new SignInError('no sign-in in progress');
  const code = codeFromRedirect(returned, pending.state);
  // Spent once its state matched: a code goes with one verifier only.
  await browser.storage.session.remove(PENDING);

  const response = await fetch(new URL('/oauth/token', BASE_URL), {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(),
      client_id: CLIENT_ID,
      code_verifier: pending.verifier,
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
  return { returnTab: pending.returnTab };
}

/** The authorization code from the redirect, once its state is checked. */
export function codeFromRedirect(redirect: string, state: string): string {
  const params = new URL(redirect).searchParams;
  if (params.get('state') !== state) throw new SignInError('state mismatch');
  const error = params.get('error');
  if (error) throw new SignInError(error);
  const code = params.get('code');
  if (!code) throw new SignInError('no code in redirect');
  return code;
}
