/**
 * Which sites are recorded: one list of domain patterns, read either as the
 * exceptions ("record every site except these") or as the whole of it
 * ("record only these"), plus a built-in list of social sites the person can
 * ignore in the first mode.
 *
 * A pattern is a host as `siteFromUrl` gives it, optionally led by `*.`:
 * `github.com` and `*.github.com` both match github.com and every subdomain
 * of it. A pattern with a port matches that port only; one without matches
 * any port. Kept free of browser APIs so it runs as is in tests.
 */
export type SiteMode = 'except' | 'only';

export type SiteRules = {
  mode: SiteMode;
  patterns: readonly string[];
  ignoreSocial: boolean;
};

/** Shown under "Built-in list" on the options page, in this order. */
export const SOCIAL_SITES: readonly string[] = [
  'facebook.com',
  'instagram.com',
  'x.com',
  'tiktok.com',
  'reddit.com',
  'linkedin.com',
  'threads.net',
  'bsky.app',
];

/**
 * A pattern as the person typed or pasted it, made canonical: lower case, no
 * scheme, path or "www.". A whole address works (`https://www.github.com/acme`
 * becomes `github.com`). Null for anything that is not a host.
 */
export function normalizePattern(input: string): string | null {
  let s = input.trim().toLowerCase();
  s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
  s = s.split(/[/?#]/, 1)[0] ?? '';
  const wildcard = s.startsWith('*.');
  if (wildcard) s = s.slice(2);
  if (!s || /[^a-z0-9.:\-[\]\u0080-￿]/.test(s)) return null;

  let host: string;
  try {
    host = new URL(`http://${s}`).host;
  } catch {
    return null;
  }
  host = host.replace(/^www\./, '');
  if (!host || host.startsWith('.') || host.endsWith('.')) return null;
  return wildcard ? `*.${host}` : host;
}

function splitHost(host: string): { name: string; port: string } {
  const at = host.lastIndexOf(':');
  // An IPv6 literal keeps its colons inside brackets.
  if (at === -1 || host.endsWith(']')) return { name: host, port: '' };
  return { name: host.slice(0, at), port: host.slice(at + 1) };
}

export function matchesPattern(site: string, pattern: string): boolean {
  const target = splitHost(pattern.replace(/^\*\./, ''));
  const actual = splitHost(site);
  if (target.port && target.port !== actual.port) return false;
  return actual.name === target.name || actual.name.endsWith(`.${target.name}`);
}

export function matchesAny(site: string, patterns: readonly string[]): boolean {
  return patterns.some((p) => matchesPattern(site, p));
}

/**
 * - `tracked`: recorded.
 * - `listed`: kept out by the list (an exception, or missing from "only").
 * - `social`: kept out by the built-in social list.
 */
export type SiteStatus = 'tracked' | 'listed' | 'social';

export function siteStatus(site: string, rules: SiteRules): SiteStatus {
  const listed = matchesAny(site, rules.patterns);
  if (rules.mode === 'only') return listed ? 'tracked' : 'listed';
  if (listed) return 'listed';
  // In "only" mode the list says exactly what is recorded, so the social
  // list applies to the other mode alone.
  if (rules.ignoreSocial && matchesAny(site, SOCIAL_SITES)) return 'social';
  return 'tracked';
}

/**
 * The list after the person turns one site on or off from the popup.
 *
 * Turning a site on removes every pattern that keeps it out, `*.bank.com`
 * included (in "except" mode); turning it off adds the site itself. A site
 * kept out by the social list cannot be turned on here: the popup disables
 * its switch and points to the options page.
 */
export function withSiteTracked(rules: SiteRules, site: string, tracked: boolean): string[] {
  const patterns = [...rules.patterns];
  const add = (rules.mode === 'only') === tracked;
  if (add) {
    if (!matchesAny(site, patterns)) patterns.push(site);
    return patterns;
  }
  return patterns.filter((p) => !matchesPattern(site, p));
}
