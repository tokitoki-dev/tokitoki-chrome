import { siteFromUrl } from './site';

/**
 * What leaves this machine for one page, under the person's choice on the
 * options page.
 *
 * - `domain` (the default): the site alone, as the popup shows it.
 * - `full`: scheme, host and path. The query string and the fragment are
 *   dropped even then: they are where sign-in tokens, search terms and
 *   session ids live, and they say nothing about where the time went.
 */
export type RecordMode = 'domain' | 'full';

export function recordedAddress(url: string | undefined, mode: RecordMode): string | null {
  const site = siteFromUrl(url);
  if (!site || mode === 'domain') return site;
  const parsed = new URL(url!);
  return `${parsed.protocol}//${site}${parsed.pathname}`;
}

/** "Address contains X → project Y"; the first matching rule wins. */
export type ProjectRule = { match: string; project: string };

/** A rule with either side blank is still being written: it matches nothing. */
export function isCompleteRule(rule: ProjectRule): boolean {
  return rule.match.trim() !== '' && rule.project.trim() !== '';
}

/**
 * The project for a page, or null. Matched against the address without its
 * scheme or "www.", case ignored, so `github.com/acme/api` matches
 * https://www.github.com/acme/api/pull/42 and `localhost:3000` matches
 * http://localhost:3000/.
 */
export function projectFor(url: string | undefined, rules: readonly ProjectRule[]): string | null {
  const site = siteFromUrl(url);
  if (!site) return null;
  const parsed = new URL(url!);
  const address = `${site}${parsed.pathname}${parsed.search}`.toLowerCase();
  for (const rule of rules) {
    if (!isCompleteRule(rule)) continue;
    const match = rule.match
      .trim()
      .toLowerCase()
      .replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
      .replace(/^www\./, '');
    if (address.includes(match)) return rule.project.trim();
  }
  return null;
}
