import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { browser } from 'wxt/browser';
import {
  cacheLook,
  chooseColor,
  chooseIcon,
  chooseThemeColor,
  getCachedLook,
  pageScheme,
  resolveLook,
  type PageInfo,
} from './site-look';

const page = (p: Partial<PageInfo>): PageInfo => ({
  themeColors: [],
  maskIconColor: null,
  icons: [],
  ...p,
});
const icon = (href: string, rel = 'icon', sizes: string | null = null, type = '', media = '') => ({
  href,
  rel,
  sizes,
  type,
  media,
});

describe('chooseThemeColor', () => {
  it('prefers the light declaration, then the unconditional one, never dark', () => {
    const themeColors = [
      { color: '#0d1117', media: '(prefers-color-scheme: dark)' },
      { color: '#1f2328', media: '' },
      { color: '#0969da', media: '(prefers-color-scheme: light)' },
    ];
    expect(chooseThemeColor(page({ themeColors }))).toEqual({ r: 9, g: 105, b: 218 });
    expect(chooseThemeColor(page({ themeColors: themeColors.slice(0, 2) }))).toEqual({ r: 31, g: 35, b: 40 });
    expect(chooseThemeColor(page({ themeColors: themeColors.slice(0, 1) }))).toBeNull();
  });

  it('skips white and unreadable values', () => {
    const themeColors = [
      { color: '#ffffff', media: '' },
      { color: null, media: '' },
      { color: '#5e6ad2', media: '' },
    ];
    expect(chooseThemeColor(page({ themeColors }))).toEqual({ r: 94, g: 106, b: 210 });
  });
});

describe('chooseIcon', () => {
  it('takes the largest declared icon', () => {
    const icons = [
      icon('https://a.com/favicon.ico'),
      icon('https://a.com/icon-192.png', 'icon', '192x192'),
      icon('https://a.com/apple.png', 'apple-touch-icon'),
    ];
    expect(chooseIcon(page({ icons }))).toBe('https://a.com/icon-192.png');
  });

  it('counts an SVG as large enough for any size', () => {
    const icons = [icon('https://a.com/apple.png', 'apple-touch-icon'), icon('https://a.com/logo.svg')];
    expect(chooseIcon(page({ icons }))).toBe('https://a.com/logo.svg');
  });

  it('leaves out an icon declared for the other scheme', () => {
    const icons = [
      icon('https://a.com/dark.svg', 'icon', null, 'image/svg+xml', '(prefers-color-scheme: dark)'),
      icon('https://a.com/light.svg', 'icon', null, 'image/svg+xml', '(prefers-color-scheme: light)'),
      icon('https://a.com/apple.png', 'apple-touch-icon'),
    ];
    expect(chooseIcon(page({ icons }), 'light')).toBe('https://a.com/light.svg');
    expect(chooseIcon(page({ icons }), 'dark')).toBe('https://a.com/dark.svg');
    expect(chooseIcon(page({ icons: icons.slice(0, 1) }), 'light')).toBeNull();
  });

  it('leaves small icons to Chrome’s cache and refuses other schemes', () => {
    const icons = [
      icon('https://a.com/favicon.ico'),
      icon('https://a.com/32.png', 'icon', '16x16 32x32'),
      icon('javascript:alert(1)', 'icon', '512x512'),
    ];
    expect(chooseIcon(page({ icons }))).toBeNull();
  });
});

describe('chooseColor', () => {
  const fromIcon = { r: 244, g: 128, b: 36 };

  it('uses the theme colour first', () => {
    const p = page({ themeColors: [{ color: '#5e6ad2', media: '' }], maskIconColor: '#000000' });
    expect(chooseColor(p, fromIcon)).toEqual({ color: '#5e6ad2', colorSource: 'theme-color' });
  });

  it('then the pinned-tab colour, then the icon', () => {
    expect(chooseColor(page({ maskIconColor: '#000000' }), fromIcon)).toEqual({
      color: '#000000',
      colorSource: 'mask-icon',
    });
    expect(chooseColor(page({}), fromIcon)).toEqual({ color: '#f48024', colorSource: 'icon' });
    expect(chooseColor(null, fromIcon)).toEqual({ color: '#f48024', colorSource: 'icon' });
  });

  it('reports no colour rather than inventing one', () => {
    expect(chooseColor(null, null)).toEqual({ color: null, colorSource: null });
  });
});

describe('resolveLook', () => {
  beforeEach(() => {
    fakeBrowser.reset();
    vi.restoreAllMocks();
  });

  it('combines the page and the icon', async () => {
    vi.spyOn(browser.scripting, 'executeScript').mockResolvedValue([
      { frameId: 0, result: page({ icons: [icon('https://a.com/a.svg')] }) },
    ] as never);
    expect(await resolveLook(1, 'dark', async () => ({ color: { r: 66, g: 133, b: 244 }, tone: 'light' }))).toEqual({
      color: '#4285f4',
      colorSource: 'icon',
      icon: 'https://a.com/a.svg',
      iconTone: 'light',
      scheme: 'light',
    });
  });

  it('falls back to the icon where the page cannot be read', async () => {
    vi.spyOn(browser.scripting, 'executeScript').mockRejectedValue(new Error('Cannot access'));
    expect(await resolveLook(1, 'light', async () => null)).toEqual({
      color: null,
      colorSource: null,
      icon: null,
      iconTone: null,
      scheme: null,
    });
  });

  it('picks the icon for the scheme the page is in, not the system', async () => {
    const icons = [
      icon('https://a.com/dark.svg', 'icon', null, 'image/svg+xml', '(prefers-color-scheme: dark)'),
      icon('https://a.com/light.svg', 'icon', null, 'image/svg+xml', '(prefers-color-scheme: light)'),
    ];
    vi.spyOn(browser.scripting, 'executeScript').mockResolvedValue([
      { frameId: 0, result: page({ icons, background: 'rgb(13, 17, 23)' }) },
    ] as never);
    const look = await resolveLook(1, 'light', async () => null);
    expect(look.scheme).toBe('dark');
    expect(look.icon).toBe('https://a.com/dark.svg');
  });
});

describe('pageScheme', () => {
  it('follows the page background', () => {
    expect(pageScheme(page({ background: '#0d1117' }))).toBe('dark');
    expect(pageScheme(page({ background: 'rgb(255, 255, 255)' }))).toBe('light');
    expect(pageScheme(page({ background: '#808080', colorScheme: 'dark' }))).toBe('light');
  });

  it('without a background, reads the declared schemes', () => {
    expect(pageScheme(page({}))).toBe('light');
    expect(pageScheme(page({ colorScheme: 'normal' }))).toBe('light');
    expect(pageScheme(page({ colorScheme: 'dark' }))).toBe('dark');
    expect(pageScheme(page({ colorScheme: 'only dark' }))).toBe('dark');
    expect(pageScheme(page({ colorScheme: 'light dark' }))).toBeNull();
    expect(pageScheme(page({ background: 'rgba(0, 0, 0, 0)', colorScheme: 'dark light' }))).toBeNull();
  });
});

describe('look cache', () => {
  beforeEach(() => fakeBrowser.reset());

  it('stores per site and keeps the most recently seen', async () => {
    const look = { color: '#4285f4', colorSource: 'icon' as const, icon: null, iconTone: null, scheme: 'dark' as const };
    expect(await getCachedLook('a.com')).toBeNull();
    await cacheLook('a.com', look, 1);
    expect(await getCachedLook('a.com')).toEqual(look);

    for (let i = 0; i < 200; i++) await cacheLook(`s${i}.com`, look, 10 + i);
    expect(await getCachedLook('a.com')).toBeNull();
    expect(await getCachedLook('s199.com')).toEqual(look);
  });
});
