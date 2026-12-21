import { browser } from 'wxt/browser';
import { allMinutes } from './activity';
import { BASE_URL } from './config';
import { getMachineId, machineIdHeader } from './machine-id';
import { getApiKey, signOut } from './settings';

/**
 * Sends the recorded minutes to the server, as the CLI sends an app's: one
 * heartbeat per minute a site was in front (POST /api/usage-events/batch).
 *
 * A heartbeat is the browser in front, with the site open in it:
 *
 *   source_type  app
 *   provider     the browser's own id, as macOS names it (com.google.Chrome)
 *   client       its name (Google Chrome)
 *   entity       the site, entity_type domain
 *
 * The server times app heartbeats per machine, each running to the next and
 * no longer than 90 seconds (lib/app-usage.ts there), so a minute's heartbeat
 * counts as that minute. This browser is its own machine (lib/machine-id.ts).
 *
 * What has been sent is one number in storage.local: the minute everything
 * before it went. Only whole minutes go, never the current one, which can
 * still gain a site; nor one that ended under SETTLE_MS ago, which a sample
 * taken in its last second may still be writing. A heartbeat's id is made from the machine, minute and
 * site, so a batch sent twice after a lost reply is stored once.
 */
const SENT_UNTIL = 'uploadedUntil';
/** Far longer than a sample takes from reading the clock to writing. */
const SETTLE_MS = 5_000;
/** Under the server's cap per batch, and small enough to send quickly. */
const BATCH_SIZE = 1000;

export type Upload =
  | { sent: number; rejected: number }
  | { skipped: 'signed-out' | 'nothing-new' }
  | { failed: number };

export type Heartbeat = {
  id: string;
  source_type: 'app';
  provider: string;
  client: string;
  provider_version: string;
  entity: string;
  entity_type: 'domain';
  timestamp: string;
  timezone: string;
  os: string;
  raw: { plugin: string };
};

/** Which browser this is, as the app heartbeats of a desktop client name it. */
export type BrowserIdentity = { provider: string; name: string; version: string; os: string };

const KNOWN_BROWSERS: [brand: string, provider: string][] = [
  ['Microsoft Edge', 'com.microsoft.edgemac'],
  ['Brave', 'com.brave.Browser'],
  ['Opera', 'com.operasoftware.Opera'],
  ['Vivaldi', 'com.vivaldi.Vivaldi'],
  ['Google Chrome', 'com.google.Chrome'],
];

type UAData = { brands?: { brand: string; version: string }[]; platform?: string };

/**
 * The browser from navigator.userAgentData: its brand list names it (beside
 * "Chromium" and a GREASE entry). Anything unrecognised is Chromium.
 */
export function browserIdentity(ua: UAData | undefined): BrowserIdentity {
  const brands = ua?.brands ?? [];
  const known = KNOWN_BROWSERS.find(([brand]) => brands.some((b) => b.brand === brand));
  const name = known?.[0] ?? 'Chromium';
  const version = brands.find((b) => b.brand === name)?.version ?? '';
  // "macOS", "Windows", "Linux": the CLI's spelling of the same three.
  const platform = ua?.platform ?? '';
  return {
    provider: known?.[1] ?? 'org.chromium.Chromium',
    name,
    version,
    os: platform || 'unknown',
  };
}

async function heartbeatId(machineId: string, at: Date, site: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${machineId}|${at.toISOString()}|${site}`);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** The minutes from `from` up to (not including) `until`, as heartbeats, oldest first. */
export async function heartbeatsBetween(from: number, until: number, who: BrowserIdentity): Promise<Heartbeat[]> {
  const machineId = await getMachineId();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const plugin = `tokitoki-chrome/${browser.runtime.getManifest().version}`;
  const minutes = (await allMinutes())
    .filter(({ at }) => at.getTime() >= from && at.getTime() < until)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  return Promise.all(
    minutes.map(async ({ site, at }) => ({
      id: await heartbeatId(machineId, at, site),
      source_type: 'app' as const,
      provider: who.provider,
      client: who.name,
      provider_version: who.version,
      entity: site,
      entity_type: 'domain' as const,
      timestamp: at.toISOString(),
      timezone,
      os: who.os,
      raw: { plugin },
    })),
  );
}

async function sentUntil(): Promise<number> {
  const { [SENT_UNTIL]: value } = await browser.storage.local.get(SENT_UNTIL);
  return typeof value === 'number' ? value : 0;
}

/** Where the minutes that are final end: the start of the one SETTLE_MS ago. */
function settledUntil(now: Date): number {
  const start = new Date(now.getTime() - SETTLE_MS);
  start.setSeconds(0, 0);
  return start.getTime();
}

// The alarm and a sign-in can both ask at once; two uploads of the same
// minutes would be harmless (ids dedupe) but wasteful.
let running: Promise<Upload> | null = null;

export function upload(now = new Date()): Promise<Upload> {
  running ??= send(now).finally(() => {
    running = null;
  });
  return running;
}

async function send(now: Date): Promise<Upload> {
  const key = await getApiKey();
  if (!key) return { skipped: 'signed-out' };

  const until = settledUntil(now);
  const ua = (navigator as Navigator & { userAgentData?: UAData }).userAgentData;
  const who = browserIdentity(ua);
  const beats = await heartbeatsBetween(await sentUntil(), until, who);
  if (!beats.length) {
    await browser.storage.local.set({ [SENT_UNTIL]: until });
    return { skipped: 'nothing-new' };
  }

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${key}`,
    ...(await machineIdHeader()),
  };
  let rejected = 0;
  for (let i = 0; i < beats.length; i += BATCH_SIZE) {
    const events = beats.slice(i, i + BATCH_SIZE);
    const response = await fetch(new URL('/api/usage-events/batch', BASE_URL), {
      method: 'POST',
      headers,
      body: JSON.stringify({
        batch_id: crypto.randomUUID(),
        device: { name: `${who.name} (${who.os})` },
        events,
      }),
    });
    if (response.status === 401) {
      // The key was revoked: nothing this browser sends will be taken again
      // until someone signs in, so say so where they will see it.
      await signOut();
      return { failed: 401 };
    }
    if (!response.ok) return { failed: response.status };
    const result = (await response.json()) as { rejected?: unknown[] };
    rejected += result.rejected?.length ?? 0;
    // A batch that went is not sent again if a later one fails, except its
    // last minute, which the next batch may share; the ids dedupe that one.
    await browser.storage.local.set({ [SENT_UNTIL]: new Date(events.at(-1)!.timestamp).getTime() });
  }
  await browser.storage.local.set({ [SENT_UNTIL]: until });
  return { sent: beats.length, rejected };
}
