import { browser } from 'wxt/browser';
import { isNearWhite, parseRgb, toHex, type IconTone, type Rgb } from './color';

/**
 * How a site looks: the colour it is known by and its best icon. The popup
 * reads it when it opens and keeps the result per site in storage.local, so
 * the next opening shows it at once.
 *
 * Nothing here adjusts the colour for contrast or replaces a grey one: what a
 * design does with a near-black or a pale yellow site is a design decision,
 * so this reports the colour as found and where it came from.
 */
export type ColorSource = 'theme-color' | 'mask-icon' | 'icon';

export type SiteLook = {
  /** `#rrggbb`, or null when nothing on the page or its icon gives one. */
  color: string | null;
  colorSource: ColorSource | null;
  /** The largest icon the page declares, when it beats Chrome's 32px cache. */
  icon: string | null;
  /**
   * Whether the icon is drawn all light or all dark, so the popup can put it
   * on a tile it shows on. Judged from Chrome's cached favicon, the same
   * variant the page shows.
   */
  iconTone: IconTone | null;
  /**
   * Whether the page is light or dark, which the popup follows. Null where
   * the page could not be read or follows the system itself; the popup then
   * follows the system too.
   */
  scheme: Scheme | null;
};

export type Scheme = 'light' | 'dark';

/** What the popup learns from the icon in Chrome's cache. */
export type IconReading = { color: Rgb | null; tone: IconTone | null };

/** What the page itself declares, read from the page by PAGE_PROBE. */
export type PageInfo = {
  themeColors: Array<{ color: string | null; media: string }>;
  maskIconColor: string | null;
  icons: Array<{ rel: string; href: string; sizes: string | null; type: string; media?: string }>;
  /** The computed background of <html>, else of <body>, if either is opaque. */
  background?: string | null;
  /** The colour schemes the page declares, in CSS or a meta tag ('' if none). */
  colorScheme?: string;
};

/**
 * Runs inside the page, by chrome.scripting with the activeTab grant the
 * person gives by opening the popup. Serialized on its own, so it may use
 * nothing from outside its body. Colours are normalized by a canvas, which
 * understands every CSS colour syntax and gives back #rrggbb or rgba().
 */
export function PAGE_PROBE(): PageInfo {
  const ctx = document.createElement('canvas').getContext('2d');
  const normalize = (value: string | null): string | null => {
    if (!ctx || !value || !CSS.supports('color', value)) return null;
    ctx.fillStyle = '#000';
    ctx.fillStyle = value;
    return String(ctx.fillStyle);
  };
  const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color" i]');
  const links = document.querySelectorAll<HTMLLinkElement>('link[rel][href]');
  const mask = document.querySelector<HTMLLinkElement>('link[rel="mask-icon" i]');
  // The canvas gives #rrggbb for an opaque colour, rgba(r, g, b, a) otherwise.
  const opaque = (el: Element | null): string | null => {
    const bg = normalize(el ? getComputedStyle(el).backgroundColor : null);
    if (!bg) return null;
    const alpha = bg.startsWith('#') ? 1 : Number(/,\s*([\d.]+)\)$/.exec(bg)?.[1] ?? 0);
    return alpha >= 0.5 ? bg : null;
  };
  const cssScheme = getComputedStyle(document.documentElement).colorScheme;
  const metaScheme = document.querySelector<HTMLMetaElement>('meta[name="color-scheme" i]')?.content ?? '';
  return {
    background: opaque(document.documentElement) ?? opaque(document.body),
    colorScheme: cssScheme && cssScheme !== 'normal' ? cssScheme : metaScheme,
    themeColors: [...metas].map((m) => ({ color: normalize(m.content), media: m.media })),
    maskIconColor: normalize(mask?.getAttribute('color') ?? null),
    icons: [...links]
      .filter((l) => /(^|\s)(icon|apple-touch-icon(-precomposed)?)(\s|$)/i.test(l.rel))
      .map((l) => ({ rel: l.rel, href: l.href, sizes: l.getAttribute('sizes'), type: l.type, media: l.media })),
  };
}

/** Reads the active tab. Null where the browser lets no extension in. */
export async function readPage(tabId: number): Promise<PageInfo | null> {
  try {
    const [result] = await browser.scripting.executeScript({ target: { tabId }, func: PAGE_PROBE });
    return (result?.result as PageInfo | undefined) ?? null;
  } catch {
    return null;
  }
}

/**
 * Whether the page is light or dark. Its own background decides, which is
 * right whether the page always looks one way or follows the system. With no
 * background the browser paints white, unless the page declares dark alone;
 * one that declares both follows the system, so it is left to the caller.
 */
export function pageScheme(page: PageInfo): Scheme | null {
  const bg = parseRgb(page.background);
  if (bg) return 0.2126 * bg.r + 0.7152 * bg.g + 0.0722 * bg.b < 128 ? 'dark' : 'light';
  const declared = (page.colorScheme ?? '').toLowerCase().split(/\s+/);
  const dark = declared.includes('dark');
  const light = declared.includes('light');
  if (dark && light) return null;
  return dark ? 'dark' : 'light';
}

/**
 * The colour the site is known by, whatever scheme the popup is in: the theme
 * colour declared for light first, then one declared for every scheme. One
 * meant for dark is a dark surface, not a brand, and white is skipped too —
 * both are how sites blend the browser's toolbar into the page.
 */
export function chooseThemeColor(page: PageInfo): Rgb | null {
  const forLight = page.themeColors.filter((t) => /light/i.test(t.media));
  const forAll = page.themeColors.filter((t) => !t.media.trim());
  for (const t of [...forLight, ...forAll]) {
    const rgb = parseRgb(t.color);
    if (rgb && !isNearWhite(rgb)) return rgb;
  }
  return null;
}

/** Below this an icon is no better than Chrome's own cache. */
const MIN_ICON = 48;
const VECTOR = 1024;

function iconSize(icon: PageInfo['icons'][number]): number {
  if (/svg/i.test(icon.type) || /\.svg(\?|#|$)/i.test(icon.href)) return VECTOR;
  const sizes = icon.sizes?.toLowerCase() ?? '';
  if (sizes.split(/\s+/).includes('any')) return VECTOR;
  const declared = [...sizes.matchAll(/(\d+)x(\d+)/g)].map((m) => Number(m[1]));
  if (declared.length) return Math.max(...declared);
  // Apple's own size when none is given.
  return /apple-touch-icon/i.test(icon.rel) ? 180 : 16;
}

/**
 * The largest declared icon, if it is large enough to be worth loading. One
 * declared for the other colour scheme is left out.
 */
export function chooseIcon(page: PageInfo, scheme: Scheme = 'light'): string | null {
  const other = scheme === 'light' ? /dark/i : /light/i;
  let best: { href: string; size: number } | null = null;
  for (const icon of page.icons) {
    if (!/^(https?:|data:image\/)/i.test(icon.href)) continue;
    if (other.test(icon.media ?? '')) continue;
    const size = iconSize(icon);
    if (size >= MIN_ICON && (!best || size > best.size)) best = { href: icon.href, size };
  }
  return best?.href ?? null;
}

/**
 * Where the colour comes from, best first: the theme colour the site chose,
 * the colour of its pinned-tab icon, then the icon's own pixels.
 */
export function chooseColor(page: PageInfo | null, iconColor: Rgb | null): Pick<SiteLook, 'color' | 'colorSource'> {
  const theme = page && chooseThemeColor(page);
  if (theme) return { color: toHex(theme), colorSource: 'theme-color' };
  const mask = parseRgb(page?.maskIconColor);
  if (mask && !isNearWhite(mask)) return { color: toHex(mask), colorSource: 'mask-icon' };
  if (iconColor) return { color: toHex(iconColor), colorSource: 'icon' };
  return { color: null, colorSource: null };
}

/**
 * Reads the page and its icon. `system` is the system's scheme, used for the
 * icon when the page does not say which scheme it is in.
 */
export async function resolveLook(
  tabId: number,
  system: Scheme,
  readIcon: () => Promise<IconReading | null>,
): Promise<SiteLook> {
  const page = await readPage(tabId);
  const reading = await readIcon();
  const { color, colorSource } = chooseColor(page, reading?.color ?? null);
  const scheme = page ? pageScheme(page) : null;
  return {
    color,
    colorSource,
    icon: page ? chooseIcon(page, scheme ?? system) : null,
    iconTone: reading?.tone ?? null,
    scheme,
  };
}

// ---------- Cache ----------

const CACHE = 'siteLooks';
const CACHE_SITES = 200;

type Cached = SiteLook & { seen: number };

export async function getCachedLook(site: string): Promise<SiteLook | null> {
  const { [CACHE]: all } = await browser.storage.local.get(CACHE);
  const hit = (all as Record<string, Cached> | undefined)?.[site];
  return hit
    ? {
        color: hit.color,
        colorSource: hit.colorSource,
        icon: hit.icon,
        iconTone: hit.iconTone ?? null,
        scheme: hit.scheme ?? null,
      }
    : null;
}

export async function cacheLook(site: string, look: SiteLook, now = Date.now()): Promise<void> {
  const { [CACHE]: stored } = await browser.storage.local.get(CACHE);
  const all = { ...(stored as Record<string, Cached> | undefined), [site]: { ...look, seen: now } };
  const kept = Object.entries(all)
    .sort(([, a], [, b]) => b.seen - a.seen)
    .slice(0, CACHE_SITES);
  await browser.storage.local.set({ [CACHE]: Object.fromEntries(kept) });
}
