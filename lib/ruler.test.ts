import { describe, expect, it } from 'vitest';
import { bands, nowX, ticks } from './ruler';

describe('ruler', () => {
  it('ticks every half hour, majors every three hours, edge to edge', () => {
    const t = ticks();
    expect(t).toHaveLength(49);
    expect(t[0]).toEqual({ x: 0.5, major: true });
    expect(t[1]).toEqual({ x: 6.5, major: false });
    expect(t[6]).toEqual({ x: 36.5, major: true });
    expect(t[48]).toEqual({ x: 288.5, major: true });
  });

  it('places a span by its minutes and keeps one minute visible', () => {
    expect(bands([{ start: 180, end: 330 }])).toEqual([{ x: 36.5, width: 30 }]);
    expect(bands([{ start: 600, end: 601 }])).toEqual([{ x: 120.5, width: 1 }]);
  });

  it('puts noon in the middle', () => {
    expect(nowX(720)).toBe(144.5);
  });
});
