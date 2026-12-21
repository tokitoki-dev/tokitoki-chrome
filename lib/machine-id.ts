import { browser } from 'wxt/browser';

/**
 * Which browser a request comes from, for the server's per-account device
 * list. The CLI sends the same header on its uploads, with an id it derives
 * from the operating system's own machine identity. A browser cannot read
 * that, so this one is made once and kept: 32 random bytes as hex, the same
 * 64 lowercase hex characters the server accepts and nothing else.
 *
 * It lives in storage.local, never storage.sync. The id is the one thing that
 * must NOT follow the person between devices: a synced id would make every
 * browser on the profile claim to be the same machine. It is also a second
 * device beside the CLI's on the same computer; the server does not merge
 * the two.
 */
export const MACHINE_ID_HEADER = 'X-Machine-Id';

const MACHINE_ID = 'machineId';
const SHAPE = /^[0-9a-f]{64}$/;

// The service worker can ask twice before the first write lands. Without
// this, both would find nothing stored and each would mint its own id.
let pending: Promise<string> | null = null;

/** This browser's id, made on first use and the same ever after. */
export function getMachineId(): Promise<string> {
  pending ??= readOrCreate().finally(() => {
    pending = null;
  });
  return pending;
}

async function readOrCreate(): Promise<string> {
  const { [MACHINE_ID]: stored } = await browser.storage.local.get(MACHINE_ID);
  // A stored value in the wrong shape is replaced, not sent: the server would
  // ignore it, and this browser would never appear on the device list.
  if (typeof stored === 'string' && SHAPE.test(stored)) return stored;

  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const id = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  await browser.storage.local.set({ [MACHINE_ID]: id });
  return id;
}

/** The header every upload carries, ready to spread into a request's headers. */
export async function machineIdHeader(): Promise<Record<string, string>> {
  return { [MACHINE_ID_HEADER]: await getMachineId() };
}
