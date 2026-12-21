import { describe, expect, it } from 'vitest';
import { dominantColor, iconTone, parseRgb, toHex } from './color';

/** An icon made of [rgba, how many pixels] runs. */
function icon(...runs: Array<[[number, number, number, number], number]>): number[] {
  return runs.flatMap(([px, n]) => Array.from({ length: n }, () => px).flat());
}

describe('parseRgb', () => {
  it('reads what a browser serializes', () => {
    expect(parseRgb('rgb(30, 35, 39)')).toEqual({ r: 30, g: 35, b: 39 });
    expect(parseRgb('rgba(244, 128, 36, 1)')).toEqual({ r: 244, g: 128, b: 36 });
    expect(parseRgb('rgb(244 128 36 / 0.9)')).toEqual({ r: 244, g: 128, b: 36 });
    expect(parseRgb('#F48024')).toEqual({ r: 244, g: 128, b: 36 });
  });

  it('refuses unreadable and mostly transparent colours', () => {
    expect(parseRgb('')).toBeNull();
    expect(parseRgb('red')).toBeNull();
    expect(parseRgb('rgba(0, 0, 0, 0)')).toBeNull();
    expect(parseRgb(null)).toBeNull();
  });
});

describe('toHex', () => {
  it('rounds and pads', () => {
    expect(toHex({ r: 15.4, g: 118, b: 110 })).toBe('#0f766e');
  });
});

describe('dominantColor', () => {
  it('ignores transparency and the white plate', () => {
    const c = dominantColor(icon([[0, 0, 0, 0], 500], [[255, 255, 255, 255], 400], [[244, 128, 36, 255], 100]));
    expect(c && toHex(c)).toBe('#f48024');
  });

  it('prefers a coloured mark over a larger black plate', () => {
    const c = dominantColor(icon([[20, 20, 20, 255], 800], [[66, 133, 244, 255], 200]));
    expect(c && toHex(c)).toBe('#4285f4');
  });

  it('reads a black logo as black', () => {
    const c = dominantColor(icon([[31, 35, 40, 255], 300], [[255, 255, 255, 255], 700], [[200, 40, 40, 255], 5]));
    expect(c && toHex(c)).toBe('#1f2328');
  });

  it('has nothing to say about an empty or white icon', () => {
    expect(dominantColor(icon([[0, 0, 0, 0], 100]))).toBeNull();
    expect(dominantColor(icon([[255, 255, 255, 255], 100]))).toBeNull();
  });
});

describe('iconTone', () => {
  it('finds a white mark on transparency light', () => {
    expect(iconTone(icon([[0, 0, 0, 0], 600], [[255, 255, 255, 255], 400]))).toBe('light');
  });

  it('finds a black mark on transparency dark', () => {
    expect(iconTone(icon([[0, 0, 0, 0], 600], [[36, 41, 46, 255], 400]))).toBe('dark');
  });

  it('finds a light plate with a dark mark both, which fits either tile', () => {
    expect(iconTone(icon([[255, 255, 255, 255], 700], [[36, 41, 46, 255], 300]))).toBeNull();
  });

  it('finds a mid-tone colour neither', () => {
    expect(iconTone(icon([[0, 0, 0, 0], 600], [[66, 133, 244, 255], 400]))).toBeNull();
  });

  it('has no tone for a fully transparent icon', () => {
    expect(iconTone(icon([[0, 0, 0, 0], 100]))).toBeNull();
  });
});
