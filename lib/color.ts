/** Colours as the site-look code passes them around: sRGB, 0–255. */
export type Rgb = { r: number; g: number; b: number };

export function toHex({ r, g, b }: Rgb): string {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
}

/**
 * Reads a colour as a browser serializes it: `#rrggbb` (what a canvas
 * fillStyle gives back for an opaque colour) or `rgb(…)` / `rgba(…)`. Null
 * for anything else, and for a colour that is mostly transparent, which says
 * nothing about the site.
 */
export function parseRgb(value: string | null | undefined): Rgb | null {
  if (!value) return null;
  const hex = value.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (hex) return { r: parseInt(hex[1]!, 16), g: parseInt(hex[2]!, 16), b: parseInt(hex[3]!, 16) };
  const m = value.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (!m) return null;
  const [, r, g, b, a] = m;
  if (a !== undefined) {
    const alpha = a.endsWith('%') ? Number(a.slice(0, -1)) / 100 : Number(a);
    if (alpha < 0.5) return null;
  }
  return { r: Number(r), g: Number(g), b: Number(b) };
}

/** Near white: a page background, not a colour a site is known by. */
export function isNearWhite({ r, g, b }: Rgb): boolean {
  return Math.min(r, g, b) > 235;
}

/**
 * The colour an icon is known by, from its RGBA pixels.
 *
 * Transparent pixels and near-white ones (the plate most icons sit on) are
 * left out. If a tenth of what remains is clearly coloured, the commonest
 * coloured shade wins, so a blue logo on a black plate reads as blue; else
 * the commonest shade of any kind does, so a black logo reads as black.
 * Shades are bucketed 16 levels a channel and averaged within the bucket.
 */
export function dominantColor(pixels: ArrayLike<number>): Rgb | null {
  type Bucket = { n: number; r: number; g: number; b: number; colored: boolean };
  const buckets = new Map<number, Bucket>();
  let kept = 0;
  let colored = 0;

  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const r = pixels[i]!, g = pixels[i + 1]!, b = pixels[i + 2]!, a = pixels[i + 3]!;
    if (a < 128) continue;
    if (isNearWhite({ r, g, b })) continue;
    const isColored = Math.max(r, g, b) - Math.min(r, g, b) >= 48;
    kept++;
    if (isColored) colored++;
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bucket = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0, colored: isColored };
    bucket.n++;
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
    buckets.set(key, bucket);
  }
  if (kept === 0) return null;

  const preferColored = colored >= kept * 0.1;
  let best: Bucket | null = null;
  for (const bucket of buckets.values()) {
    if (preferColored && !bucket.colored) continue;
    if (!best || bucket.n > best.n) best = bucket;
  }
  if (!best) return null;
  return { r: best.r / best.n, g: best.g / best.n, b: best.b / best.n };
}

/** How an icon is drawn: all light, all dark, or both (null). */
export type IconTone = 'light' | 'dark';

/**
 * Whether an icon is drawn all light or all dark, which decides the tile it
 * can sit on. A site's dark-mode icon (GitHub's white Octocat) vanishes on a
 * white tile; a plain black logo vanishes on a dark one. An icon is light
 * when almost none of its opaque pixels are dark, dark when almost none are
 * light; a light plate with a dark mark is both, and fits either tile.
 */
export function iconTone(pixels: ArrayLike<number>): IconTone | null {
  let opaque = 0;
  let dark = 0;
  let light = 0;
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    if (pixels[i + 3]! < 128) continue;
    opaque++;
    // Rec. 709 luma on the encoded values: close enough to sort light from dark.
    const y = 0.2126 * pixels[i]! + 0.7152 * pixels[i + 1]! + 0.0722 * pixels[i + 2]!;
    if (y < 96) dark++;
    else if (y > 160) light++;
  }
  if (opaque === 0) return null;
  if (dark < opaque * 0.1 && light > opaque * 0.5) return 'light';
  if (light < opaque * 0.1 && dark > opaque * 0.5) return 'dark';
  return null;
}
