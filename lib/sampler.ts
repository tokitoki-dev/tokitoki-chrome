import { browser } from 'wxt/browser';
import { recordMinute } from './activity';
import { getApiKey, getSettings, siteRulesOf } from './settings';
import { siteStatus } from './site-rules';
import { siteFromUrl } from './site';

/**
 * Seconds without keyboard or mouse input, anywhere on the computer, after
 * which the person counts as away. chrome.idle allows 15 at the least.
 */
export const IDLE_SECONDS = 60;

export type Sample =
  | { recorded: string }
  | { skipped: 'signed-out' | 'away' | 'unfocused' | 'not-a-site' | 'excluded' };

/**
 * Looks once at what is in front and records the current minute against its
 * site. Called on a timer and whenever the active tab or window changes; it
 * keeps no state of its own, so the service worker can stop between calls.
 */
export async function sample(now = new Date()): Promise<Sample> {
  if (!(await getApiKey())) return { skipped: 'signed-out' };
  const settings = await getSettings();

  // With "stop when away" off, an idle computer still counts (a video, a
  // talk); a locked one never does.
  const idle = await browser.idle.queryState(IDLE_SECONDS);
  if (idle === 'locked' || (idle === 'idle' && settings.stopWhenAway)) {
    return { skipped: 'away' };
  }

  // When another application is in front, Chrome reports no focused window.
  const window = await browser.windows.getLastFocused({ populate: true });
  if (!window.focused) return { skipped: 'unfocused' };

  const tab = window.tabs?.find((t) => t.active);
  const site = siteFromUrl(tab?.url);
  if (!site) return { skipped: 'not-a-site' };
  if (siteStatus(site, siteRulesOf(settings)) !== 'tracked') return { skipped: 'excluded' };

  await recordMinute(site, now);
  return { recorded: site };
}
