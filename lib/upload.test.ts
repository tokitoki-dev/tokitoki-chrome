import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { browser } from 'wxt/browser';
import { recordMinute } from './activity';
import { MACHINE_ID_HEADER } from './machine-id';
import { getApiKey, setApiKey } from './settings';
import { browserIdentity, upload, type Heartbeat } from './upload';

const at = (h: number, m: number, s = 0) => new Date(2026, 11, 4, h, m, s);

type Sent = { url: string; headers: Record<string, string>; body: { events: Heartbeat[] } };

function serve(status = 200) {
  const sent: Sent[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: URL, init: RequestInit) => {
      sent.push({
        url: url.toString(),
        headers: init.headers as Record<string, string>,
        body: JSON.parse(init.body as string),
      });
      return new Response(JSON.stringify({ ok: status === 200, rejected: [] }), { status });
    }),
  );
  return sent;
}

describe('browserIdentity', () => {
  it('names the browser from its brands, as the desktop client names the app', () => {
    expect(
      browserIdentity({
        brands: [
          { brand: 'Not_A Brand', version: '24' },
          { brand: 'Chromium', version: '143' },
          { brand: 'Google Chrome', version: '143' },
        ],
        platform: 'macOS',
      }),
    ).toEqual({ provider: 'com.google.Chrome', name: 'Google Chrome', version: '143', os: 'macOS' });
    expect(browserIdentity({ brands: [{ brand: 'Microsoft Edge', version: '143' }] }).provider).toBe(
      'com.microsoft.edgemac',
    );
    expect(browserIdentity(undefined)).toEqual({
      provider: 'org.chromium.Chromium',
      name: 'Chromium',
      version: '',
      os: 'unknown',
    });
  });
});

describe('upload', () => {
  beforeEach(async () => {
    fakeBrowser.reset();
    vi.spyOn(browser.runtime, 'getManifest').mockReturnValue({ version: '0.1.0' } as never);
    await setApiKey('tk_123');
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('sends each finished minute as an app heartbeat, with the key and the machine', async () => {
    await recordMinute('github.com', at(9, 30));
    await recordMinute('example.com', at(9, 31));
    await recordMinute('github.com', at(9, 32));
    const sent = serve();

    expect(await upload(at(9, 32, 40))).toEqual({ sent: 2, rejected: 0 });
    expect(sent).toHaveLength(1);
    const [request] = sent;
    expect(request!.url).toBe('http://localhost:9093/api/usage-events/batch');
    expect(request!.headers.Authorization).toBe('Bearer tk_123');
    expect(request!.headers[MACHINE_ID_HEADER]).toMatch(/^[0-9a-f]{64}$/);
    // 9:32 is not over yet: it stays for the next upload.
    expect(request!.body.events.map((e) => [e.entity, e.timestamp])).toEqual([
      ['github.com', at(9, 30).toISOString()],
      ['example.com', at(9, 31).toISOString()],
    ]);
    expect(request!.body.events[0]).toMatchObject({
      source_type: 'app',
      entity_type: 'domain',
      raw: { plugin: 'tokitoki-chrome/0.1.0' },
    });
  });

  it('sends a minute once, and the same minute always under the same id', async () => {
    await recordMinute('github.com', at(9, 30));
    const first = serve();
    await upload(at(9, 31, 10));
    expect(await upload(at(9, 31, 30))).toEqual({ skipped: 'nothing-new' });

    await recordMinute('github.com', at(9, 31));
    const second = serve();
    await upload(at(9, 32, 10));
    expect(second[0]!.body.events.map((e) => e.timestamp)).toEqual([at(9, 31).toISOString()]);
    expect(second[0]!.body.events[0]!.id).not.toBe(first[0]!.body.events[0]!.id);
  });

  it('waits for a minute that just ended, which a sample may still be writing', async () => {
    const sent = serve();
    expect(await upload(at(9, 31, 2))).toEqual({ skipped: 'nothing-new' });
    // The sample taken at 9:30:59 lands now.
    await recordMinute('github.com', at(9, 30, 59));
    expect(await upload(at(9, 31, 10))).toEqual({ sent: 1, rejected: 0 });
    expect(sent).toHaveLength(1);
  });

  it('keeps what failed for the next try', async () => {
    await recordMinute('github.com', at(9, 30));
    serve(500);
    expect(await upload(at(9, 31, 10))).toEqual({ failed: 500 });
    const retry = serve();
    expect(await upload(at(9, 31, 10))).toEqual({ sent: 1, rejected: 0 });
    expect(retry).toHaveLength(1);
  });

  it('signs out when the server no longer takes the key', async () => {
    await recordMinute('github.com', at(9, 30));
    serve(401);
    expect(await upload(at(9, 31, 10))).toEqual({ failed: 401 });
    expect(await getApiKey()).toBeNull();
  });

  it('sends nothing before sign-in', async () => {
    await browser.storage.sync.clear();
    const sent = serve();
    expect(await upload(at(9, 31, 10))).toEqual({ skipped: 'signed-out' });
    expect(sent).toHaveLength(0);
  });
});
