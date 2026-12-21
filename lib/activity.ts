import { browser } from 'wxt/browser';

/**
 * Which minutes of each day each site was in front, kept on this machine.
 *
 * One key per local day, `activity:2026-12-04`, holding `{ site: [minute…] }`
 * with minutes counted from local midnight (0–1439). A minute is recorded
 * once however often it is sampled, so the sampling interval can change
 * without inflating anything. Days older than KEEP_DAYS are dropped.
 */
const PREFIX = 'activity:';
const KEEP_DAYS = 7;

export type DayActivity = Record<string, number[]>;

export function dayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${PREFIX}${y}-${m}-${d}`;
}

export function minuteOfDay(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

export async function getDay(date: Date): Promise<DayActivity> {
  const key = dayKey(date);
  const { [key]: day } = await browser.storage.local.get(key);
  return day && typeof day === 'object' ? (day as DayActivity) : {};
}

/** Every minute kept, as the time it starts at, with its site. */
export async function allMinutes(): Promise<{ site: string; at: Date }[]> {
  const all = await browser.storage.local.get(null);
  const out: { site: string; at: Date }[] = [];
  for (const [key, value] of Object.entries(all)) {
    const match = /^activity:(\d{4})-(\d{2})-(\d{2})$/.exec(key);
    if (!match || !value || typeof value !== 'object') continue;
    const [, y, m, d] = match.map(Number) as [number, number, number, number];
    for (const [site, minutes] of Object.entries(value as DayActivity)) {
      // Local midnight plus the minute: a day's key and minutes are local.
      for (const minute of minutes) out.push({ site, at: new Date(y, m - 1, d, 0, minute) });
    }
  }
  return out;
}

// Samples arrive from alarms and tab events that can overlap; the
// read-modify-write below must not interleave, or one sample erases another.
let queue: Promise<unknown> = Promise.resolve();

export function recordMinute(site: string, at: Date): Promise<void> {
  const run = queue.then(() => write(site, at));
  queue = run.catch(() => undefined);
  return run;
}

async function write(site: string, at: Date): Promise<void> {
  const key = dayKey(at);
  const minute = minuteOfDay(at);
  const day = await getDay(at);
  const minutes = day[site] ?? [];
  if (minutes.includes(minute)) return;
  minutes.push(minute);
  minutes.sort((a, b) => a - b);
  day[site] = minutes;
  await browser.storage.local.set({ [key]: day });
  await prune(at);
}

async function prune(today: Date): Promise<void> {
  const oldest = new Date(today);
  oldest.setDate(oldest.getDate() - (KEEP_DAYS - 1));
  const keep = dayKey(oldest);
  const all = await browser.storage.local.get(null);
  const stale = Object.keys(all).filter((k) => k.startsWith(PREFIX) && k < keep);
  if (stale.length) await browser.storage.local.remove(stale);
}

export type Span = { start: number; end: number };

/**
 * Minutes merged into spans, [start, end) in minutes of the day. Gaps of up to
 * `gap` minutes are closed: a glance at another tab is not a break.
 */
export function toSpans(minutes: readonly number[], gap = 5): Span[] {
  const spans: Span[] = [];
  for (const m of [...minutes].sort((a, b) => a - b)) {
    const last = spans.at(-1);
    if (last && m - last.end <= gap) last.end = Math.max(last.end, m + 1);
    else spans.push({ start: m, end: m + 1 });
  }
  return spans;
}

export function touchesActivity(changes: Record<string, unknown>, area: string): boolean {
  return area === 'local' && Object.keys(changes).some((k) => k.startsWith(PREFIX));
}
