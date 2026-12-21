/**
 * The site a page belongs to, as the extension records and shows it: the
 * host, port included (localhost:3000 is not localhost:5173), without a
 * leading "www.". Null for anything that is not an http(s) page — browser
 * pages, the new tab, files, other extensions — which are never recorded.
 */
export function siteFromUrl(url: string | undefined): string | null {
  if (!url) return null;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  if (!parsed.host) return null;
  return parsed.host.replace(/^www\./, '');
}
