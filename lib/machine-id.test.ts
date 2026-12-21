import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { browser } from 'wxt/browser';
import { getMachineId, MACHINE_ID_HEADER, machineIdHeader } from './machine-id';

describe('machine id', () => {
  beforeEach(() => fakeBrowser.reset());

  it('is 64 lowercase hex characters, the only shape the server accepts', async () => {
    expect(await getMachineId()).toMatch(/^[0-9a-f]{64}$/);
  });

  it('is made once and stays the same', async () => {
    const first = await getMachineId();
    expect(await getMachineId()).toBe(first);
    expect(await machineIdHeader()).toEqual({ [MACHINE_ID_HEADER]: first });
  });

  it('gives two callers at once the same id', async () => {
    const [a, b] = await Promise.all([getMachineId(), getMachineId()]);
    expect(a).toBe(b);
  });

  it('stays on this machine: storage.local, never storage.sync', async () => {
    const id = await getMachineId();
    expect(Object.values(await browser.storage.local.get(null))).toContain(id);
    expect(await browser.storage.sync.get(null)).toEqual({});
  });

  it('differs between browsers', async () => {
    const first = await getMachineId();
    fakeBrowser.reset();
    expect(await getMachineId()).not.toBe(first);
  });

  it('replaces a stored value the server would ignore', async () => {
    await browser.storage.local.set({ machineId: 'my-laptop' });
    const id = await getMachineId();
    expect(id).toMatch(/^[0-9a-f]{64}$/);
    expect(await getMachineId()).toBe(id);
  });
});
