import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { browser } from 'wxt/browser';
import { dayKey, getDay, minuteOfDay, recordMinute, toSpans } from './activity';

const at = (h: number, m: number, s = 0, day = 4) => new Date(2026, 11, day, h, m, s);

describe('activity', () => {
  beforeEach(() => fakeBrowser.reset());

  it('keys days by local date and minutes from local midnight', () => {
    expect(dayKey(at(0, 5))).toBe('activity:2026-12-04');
    expect(minuteOfDay(at(13, 7))).toBe(787);
  });

  it('records a minute once however often it is sampled', async () => {
    await recordMinute('github.com', at(9, 0, 1));
    await recordMinute('github.com', at(9, 0, 31));
    await recordMinute('github.com', at(9, 1, 1));
    expect((await getDay(at(9, 0)))['github.com']).toEqual([540, 541]);
  });

  it('does not lose samples written at the same time', async () => {
    await Promise.all([
      recordMinute('a.com', at(10, 0)),
      recordMinute('b.com', at(10, 0)),
      recordMinute('a.com', at(10, 1)),
    ]);
    expect(await getDay(at(10, 0))).toEqual({ 'a.com': [600, 601], 'b.com': [600] });
  });

  it('drops days older than a week', async () => {
    await recordMinute('a.com', at(9, 0, 0, 1));
    await recordMinute('a.com', at(9, 0, 0, 8));
    const keys = Object.keys(await browser.storage.local.get(null));
    expect(keys).toEqual(['activity:2026-12-08']);
  });
});

describe('toSpans', () => {
  it('merges minutes, closing short gaps', () => {
    expect(toSpans([600, 601, 602, 606, 700])).toEqual([
      { start: 600, end: 607 },
      { start: 700, end: 701 },
    ]);
  });

  it('keeps a long gap as a break', () => {
    expect(toSpans([600, 607])).toEqual([
      { start: 600, end: 601 },
      { start: 607, end: 608 },
    ]);
  });

  it('is empty for no minutes', () => {
    expect(toSpans([])).toEqual([]);
  });
});
