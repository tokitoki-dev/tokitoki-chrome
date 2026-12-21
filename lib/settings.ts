import { browser } from 'wxt/browser';
import { isCompleteRule, type ProjectRule, type RecordMode } from './address';
import { isLanguageChoice, type LanguageChoice } from './language';
import { isTracked, withSiteTracked, type SiteMode, type SiteRules } from './site-rules';

/**
 * Everything on the options page, and the key, live in storage.sync so they
 * follow the person between devices (the key on purpose: a new machine needs
 * no sign-in). Anything per machine or written often stays in storage.local.
 * Every write here comes from a person's click, far below sync's quotas.
 */
const API_KEY = 'apiKey';
const ACCOUNT = 'account';

/** Who the key belongs to, as the token response named them; for display. */
export type Account = { email?: string; username?: string };

export type Settings = {
  language: LanguageChoice;
  recordMode: RecordMode;
  siteMode: SiteMode;
  sitePatterns: string[];
  projectRules: ProjectRule[];
};

export const DEFAULT_SETTINGS: Readonly<Settings> = {
  language: 'auto',
  recordMode: 'domain',
  siteMode: 'except',
  sitePatterns: [],
  projectRules: [],
};

const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS) as (keyof Settings)[];

// ---------- Key and account ----------

export async function getApiKey(): Promise<string | null> {
  const { [API_KEY]: key } = await browser.storage.sync.get(API_KEY);
  if (typeof key === 'string' && key) return key;
  return null;
}

export async function setApiKey(key: string, account: Account = {}): Promise<void> {
  await browser.storage.sync.set({ [API_KEY]: key, [ACCOUNT]: account });
}

export async function getAccount(): Promise<Account> {
  const { [ACCOUNT]: account } = await browser.storage.sync.get(ACCOUNT);
  if (!account || typeof account !== 'object') return {};
  const { email, username } = account as Record<string, unknown>;
  return {
    ...(typeof email === 'string' && email ? { email } : {}),
    ...(typeof username === 'string' && username ? { username } : {}),
  };
}

/**
 * Forgets the key on every device this profile syncs to. The key itself stays
 * valid on the server: it is the same one the CLI and editors use, and
 * revoking it there would sign those out too.
 */
export async function signOut(): Promise<void> {
  await browser.storage.sync.remove([API_KEY, ACCOUNT]);
}

// ---------- Options ----------

/** Stored values, each checked, any missing or malformed one at its default. */
export function readSettings(stored: Record<string, unknown>): Settings {
  const s: Settings = { ...DEFAULT_SETTINGS, sitePatterns: [], projectRules: [] };
  const v = stored;
  if (isLanguageChoice(v.language)) s.language = v.language;
  if (v.recordMode === 'domain' || v.recordMode === 'full') s.recordMode = v.recordMode;
  if (v.siteMode === 'except' || v.siteMode === 'only') s.siteMode = v.siteMode;
  if (Array.isArray(v.sitePatterns)) {
    s.sitePatterns = v.sitePatterns.filter((p): p is string => typeof p === 'string' && !!p);
  }
  if (Array.isArray(v.projectRules)) {
    s.projectRules = v.projectRules
      .filter(
        (r): r is ProjectRule =>
          !!r && typeof r === 'object' && typeof r.match === 'string' && typeof r.project === 'string',
      )
      .map(({ match, project }) => ({ match, project }));
  }
  return s;
}

export async function getSettings(): Promise<Settings> {
  return readSettings(await browser.storage.sync.get(SETTING_KEYS));
}

export async function saveSettings(changes: Partial<Settings>): Promise<void> {
  const out: Partial<Settings> = { ...changes };
  // Rules still being written stay on the page, not in storage.
  if (out.projectRules) out.projectRules = out.projectRules.filter(isCompleteRule);
  await browser.storage.sync.set(out);
}

export function siteRulesOf(settings: Settings): SiteRules {
  return { mode: settings.siteMode, patterns: settings.sitePatterns };
}

export async function isSiteTracked(site: string): Promise<boolean> {
  return isTracked(site, siteRulesOf(await getSettings()));
}

/** The popup's switch for the current site. */
export async function setSiteTracked(site: string, tracked: boolean): Promise<void> {
  const settings = await getSettings();
  await saveSettings({ sitePatterns: withSiteTracked(siteRulesOf(settings), site, tracked) });
}

/** Whether a storage change touched anything this module reads. */
export function touchesSettings(changes: Record<string, unknown>, area: string): boolean {
  if (area !== 'sync') return false;
  return [API_KEY, ACCOUNT, ...SETTING_KEYS].some((k) => k in changes);
}
