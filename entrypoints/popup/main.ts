import { browser } from 'wxt/browser';
import { getDay, minuteOfDay, toSpans, touchesActivity } from '@/lib/activity';
import { localize, t } from '@/lib/i18n';
import { cachedFaviconUrl, readCachedFavicon } from '@/lib/icon-color';
import type { Message } from '@/lib/messages';
import { drawRuler } from '@/lib/ruler';
import { getApiKey, getSiteStatus, setSiteTracked, touchesSettings } from '@/lib/settings';
import { siteFromUrl } from '@/lib/site';
import { cacheLook, getCachedLook, resolveLook, type Scheme, type SiteLook } from '@/lib/site-look';

const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;

const signedOut = $('signed-out');
const signInButton = $<HTMLButtonElement>('sign-in');
const siteSection = $('site');
const siteDomain = $('site-domain');
const siteLetter = $('site-letter');
const siteIcon = $<HTMLImageElement>('site-icon');
const siteTile = siteIcon.parentElement!;
const siteTracked = $<HTMLInputElement>('site-tracked');
const ruler = $<SVGSVGElement>('ruler');
const unsupported = $('unsupported');

// ---------- Light or dark ----------

const systemDark = matchMedia('(prefers-color-scheme: dark)');
const systemScheme = (): Scheme => (systemDark.matches ? 'dark' : 'light');

/** The scheme of the page the popup is about; null follows the system. */
let pageScheme: Scheme | null = null;

/** The popup follows the page it is opened on, else the system. */
function applyScheme(): void {
  document.documentElement.dataset.theme = pageScheme ?? systemScheme();
}
systemDark.addEventListener('change', applyScheme);

/** The active tab of the window this popup was opened from. */
async function activeTab() {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  return tab;
}

let currentSite: string | null = null;

async function render(): Promise<void> {
  const signedIn = (await getApiKey()) !== null;
  const tab = await activeTab();
  const site = siteFromUrl(tab?.url);
  currentSite = site;

  if (!site) {
    pageScheme = null;
    applyScheme();
  }

  signedOut.hidden = signedIn;
  siteSection.hidden = !signedIn || !site;
  unsupported.hidden = !signedIn || !!site;
  if (!signedIn || !site || !tab?.url) return;

  if (siteDomain.textContent !== site) {
    siteDomain.textContent = site;
    siteLetter.textContent = site.charAt(0).toUpperCase();
    void showLook(site, tab);
  }

  const status = await getSiteStatus(site);
  const tracked = status === 'tracked';
  siteTracked.checked = tracked;
  // Kept out by the built-in social list: only the options page lets it in.
  siteTracked.disabled = status === 'social';
  if (status === 'social') siteTracked.title = t('socialIgnored');
  else siteTracked.title = t('recordSite');
  siteSection.classList.toggle('is-off', !tracked);

  const now = new Date();
  const day = await getDay(now);
  drawRuler(ruler, toSpans(day[site] ?? []), minuteOfDay(now));
}

// ---------- The site's colour and icon ----------

type Tab = Awaited<ReturnType<typeof activeTab>>;

/** Icons to try, best first; on a load error the next one is shown. */
let iconQueue: string[] = [];

function nextIcon(): void {
  const next = iconQueue.shift();
  if (next) siteIcon.src = next;
  else siteIcon.removeAttribute('src');
}

function applyLook(look: SiteLook | null, tab: NonNullable<Tab>): void {
  pageScheme = look?.scheme ?? null;
  applyScheme();
  if (look?.color) siteSection.style.setProperty('--site-color', look.color);
  else siteSection.style.removeProperty('--site-color');
  if (look?.colorSource) siteSection.dataset.colorSource = look.colorSource;
  else delete siteSection.dataset.colorSource;
  if (look?.iconTone) siteTile.dataset.iconTone = look.iconTone;
  else delete siteTile.dataset.iconTone;

  // Chrome's cache answers every address, with a generic globe when it has
  // no icon; the letter tile reads better than that, so it is tried only
  // when the page declared an icon.
  const queue = [look?.icon, tab.favIconUrl && tab.url ? cachedFaviconUrl(tab.url) : null].filter(
    (u): u is string => !!u,
  );
  if (queue[0] === siteIcon.getAttribute('src')) return;
  iconQueue = queue;
  nextIcon();
}

/**
 * Shows the last known look at once, then reads the page — allowed by the
 * activeTab grant that opening the popup gives — and updates it.
 */
async function showLook(site: string, tab: NonNullable<Tab>): Promise<void> {
  applyLook(await getCachedLook(site), tab);
  if (tab.id === undefined || !tab.url) return;
  const pageUrl = tab.url;
  const look = await resolveLook(tab.id, systemScheme(), () =>
    tab.favIconUrl ? readCachedFavicon(pageUrl) : Promise.resolve(null),
  );
  if (currentSite !== site) return;
  applyLook(look, tab);
  await cacheLook(site, look);
}

siteIcon.addEventListener('error', nextIcon);

siteTracked.addEventListener('change', async () => {
  if (!currentSite) return;
  siteSection.classList.toggle('is-off', !siteTracked.checked);
  await setSiteTracked(currentSite, siteTracked.checked);
});

signInButton.addEventListener('click', () => {
  // The service worker runs the flow: the auth window takes focus, which
  // closes this popup and would end anything running here.
  void browser.runtime.sendMessage({ type: 'signIn' } satisfies Message);
});

$('settings').addEventListener('click', () => void browser.runtime.openOptionsPage());

browser.storage.onChanged.addListener((changes, area) => {
  if (touchesSettings(changes, area) || touchesActivity(changes, area)) void render();
});

localize();
applyScheme();
void render();
