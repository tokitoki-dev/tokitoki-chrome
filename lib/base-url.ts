export const PRODUCTION_BASE_URL = 'https://tokitoki.dev';
export const DEVELOPMENT_BASE_URL = 'http://localhost:9093';

/**
 * The server a build talks to. TOKITOKI_BASE_URL wins when set, as it does in
 * the other clients; unset, `wxt` (development) gets the local server and
 * `wxt build` gets production.
 *
 * Returns an origin: the manifest's host permission is built from it, and a
 * path or trailing slash there would not match the requests the extension makes.
 */
export function resolveBaseUrl(mode: string, override?: string): string {
  const url =
    override?.trim() ||
    (mode === 'development' ? DEVELOPMENT_BASE_URL : PRODUCTION_BASE_URL);

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error(`TOKITOKI_BASE_URL is not a valid URL: ${url}`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`TOKITOKI_BASE_URL must be http(s): ${url}`);
  }
  return parsed.origin;
}
