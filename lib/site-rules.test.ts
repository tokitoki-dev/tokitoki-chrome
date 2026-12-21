import { describe, expect, it } from 'vitest';
import {
  matchesPattern,
  normalizePattern,
  siteStatus,
  withSiteTracked,
  type SiteRules,
} from './site-rules';

describe('normalizePattern', () => {
  it('keeps the host of whatever was typed or pasted', () => {
    expect(normalizePattern('GitHub.com')).toBe('github.com');
    expect(normalizePattern(' https://www.github.com/acme/api?x=1 ')).toBe('github.com');
    expect(normalizePattern('*.bank.com')).toBe('*.bank.com');
    expect(normalizePattern('localhost:3000/app')).toBe('localhost:3000');
    expect(normalizePattern('bücher.de')).toBe('xn--bcher-kva.de');
  });

  it('refuses what is not a host', () => {
    for (const bad of ['', '   ', 'foo bar.com', '*.', '.com', 'example.com.', 'a*b.com', 'http://']) {
      expect(normalizePattern(bad)).toBeNull();
    }
  });
});

describe('matchesPattern', () => {
  it('matches the domain and its subdomains, with or without *.', () => {
    expect(matchesPattern('github.com', 'github.com')).toBe(true);
    expect(matchesPattern('gist.github.com', 'github.com')).toBe(true);
    expect(matchesPattern('bank.com', '*.bank.com')).toBe(true);
    expect(matchesPattern('online.bank.com', '*.bank.com')).toBe(true);
    expect(matchesPattern('notgithub.com', 'github.com')).toBe(false);
    expect(matchesPattern('github.com.evil.io', 'github.com')).toBe(false);
  });

  it('matches a port only when the pattern names one', () => {
    expect(matchesPattern('localhost:3000', 'localhost')).toBe(true);
    expect(matchesPattern('localhost:3000', 'localhost:3000')).toBe(true);
    expect(matchesPattern('localhost:5173', 'localhost:3000')).toBe(false);
    expect(matchesPattern('localhost', 'localhost:3000')).toBe(false);
  });
});

const rules = (r: Partial<SiteRules>): SiteRules => ({
  mode: 'except',
  patterns: [],
  ignoreSocial: false,
  ...r,
});

describe('siteStatus', () => {
  it('records every site but the exceptions', () => {
    const r = rules({ patterns: ['*.bank.com'] });
    expect(siteStatus('github.com', r)).toBe('tracked');
    expect(siteStatus('online.bank.com', r)).toBe('listed');
  });

  it('records only the listed sites', () => {
    const r = rules({ mode: 'only', patterns: ['github.com'] });
    expect(siteStatus('gist.github.com', r)).toBe('tracked');
    expect(siteStatus('example.com', r)).toBe('listed');
  });

  it('applies the social list to "except" mode alone', () => {
    expect(siteStatus('old.reddit.com', rules({ ignoreSocial: true }))).toBe('social');
    expect(siteStatus('old.reddit.com', rules({ ignoreSocial: false }))).toBe('tracked');
    expect(
      siteStatus('reddit.com', rules({ mode: 'only', patterns: ['reddit.com'], ignoreSocial: true })),
    ).toBe('tracked');
  });
});

describe('withSiteTracked', () => {
  it('adds an exception, and turning the site back on removes every pattern that held it', () => {
    const off = withSiteTracked(rules({ patterns: ['mail.google.com'] }), 'github.com', false);
    expect(off).toEqual(['mail.google.com', 'github.com']);
    expect(withSiteTracked(rules({ patterns: ['*.bank.com', 'x.io'] }), 'online.bank.com', true)).toEqual([
      'x.io',
    ]);
  });

  it('in "only" mode, adds the site to record it and removes it to stop', () => {
    const r = rules({ mode: 'only', patterns: ['github.com'] });
    expect(withSiteTracked(r, 'example.com', true)).toEqual(['github.com', 'example.com']);
    expect(withSiteTracked(r, 'gist.github.com', true)).toEqual(['github.com']);
    expect(withSiteTracked(r, 'gist.github.com', false)).toEqual([]);
  });
});
