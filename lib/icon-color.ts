import { dominantColor, iconTone } from './color';
import type { IconReading } from './site-look';

/**
 * Chrome's own favicon cache, served under the extension's origin to holders
 * of the favicon permission: no request leaves the browser, and since the
 * image is same-origin its pixels can be read.
 */
export function cachedFaviconUrl(pageUrl: string, size = 32): string {
  const url = new URL('/_favicon/', location.origin);
  url.searchParams.set('pageUrl', pageUrl);
  url.searchParams.set('size', String(size));
  return url.toString();
}

/** The cached favicon's colour and tone, read through a canvas. */
export async function readCachedFavicon(pageUrl: string): Promise<IconReading | null> {
  const img = new Image();
  img.src = cachedFaviconUrl(pageUrl);
  try {
    await img.decode();
  } catch {
    return null;
  }
  const size = 32;
  const canvas = new OffscreenCanvas(size, size);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, size, size);
  const { data } = ctx.getImageData(0, 0, size, size);
  return { color: dominantColor(data), tone: iconTone(data) };
}
