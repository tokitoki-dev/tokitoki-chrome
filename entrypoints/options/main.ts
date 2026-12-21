import { browser } from 'wxt/browser';
import { BASE_URL, PRIVACY_URL, REPO_URL } from '@/lib/config';
import { loadLanguage, localize, t } from '@/lib/i18n';
import { isLanguageChoice } from '@/lib/language';
import type { Message, SignInReply } from '@/lib/messages';
import {
  getAccount,
  getApiKey,
  getSettings,
  saveSettings,
  signOut,
  touchesSettings,
  type Settings,
} from '@/lib/settings';
import { normalizePattern } from '@/lib/site-rules';

const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;

/** What storage holds, as last read or written by this page. */
let settings: Settings;

// ---------- Saving ----------

/** "Saved" beside the control that changed, restarted on every change. */
function flashSaved(key: keyof Settings): void {
  const slot = document.querySelector(`[data-saved="${key}"]`);
  if (!slot) return;
  const note = document.createElement('span');
  note.className = 'saved';
  note.setAttribute('role', 'status');
  note.textContent = t('saved');
  slot.replaceChildren(note);
  // Gone once faded, so the row it opened under a list closes again; a timer
  // rather than animationend, which never fires under reduced motion.
  setTimeout(() => note.remove(), 2000);
}

async function save<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void> {
  settings[key] = value;
  await saveSettings({ [key]: value });
  flashSaved(key);
}

// ---------- Account ----------

const signInButton = $<HTMLButtonElement>('sign-in');
const signInError = $('sign-in-error');

/** Signed out, the account section is all there is. */
async function renderAccount(): Promise<void> {
  const signedIn = (await getApiKey()) !== null;
  $('account-desc').hidden = signedIn;
  $('signed-in').hidden = !signedIn;
  $('signed-out').hidden = signedIn;
  for (const section of document.querySelectorAll<HTMLElement>('[data-signed-in]')) section.hidden = !signedIn;
  if (!signedIn) return;
  const account = await getAccount();
  $('account-name').textContent =
    account.email ?? (account.username ? `@${account.username}` : t('signedIn'));
}

signInButton.addEventListener('click', async () => {
  signInButton.disabled = true;
  signInError.hidden = true;
  // The service worker runs the flow, as it does for the popup.
  const reply = (await browser.runtime.sendMessage({ type: 'signIn' } satisfies Message)) as
    | SignInReply
    | undefined;
  signInButton.disabled = false;
  if (reply?.ok) return;
  signInError.textContent = t('signInFailed');
  signInError.hidden = false;
});

$('sign-out').addEventListener('click', () => void signOut());

// ---------- Recording ----------

/*
 * "Record every site by default" is siteMode: on is "except", off is "only".
 * The one list below it is the ignore list in the first mode and the list of
 * recorded sites in the second; the popup's switch edits the same list.
 */
const recordAll = $<HTMLInputElement>('record-all');
const siteList = $<HTMLUListElement>('site-list');
const siteRow = $<HTMLTemplateElement>('site-row');
const addSiteForm = $<HTMLFormElement>('add-site');
const addSiteInput = $<HTMLInputElement>('add-site-input');
const addSiteError = $('add-site-error');

function renderSites(): void {
  const only = settings.siteMode === 'only';
  recordAll.checked = !only;
  $('list-title').textContent = t(only ? 'allowTitle' : 'ignoreTitle');
  $('list-desc').textContent = t(only ? 'allowDesc' : 'ignoreDesc');

  siteList.replaceChildren(
    ...settings.sitePatterns.map((pattern, index) => {
      const row = siteRow.content.firstElementChild!.cloneNode(true) as HTMLLIElement;
      const input = row.querySelector('input')!;
      const remove = row.querySelector('button')!;
      input.value = pattern;
      input.setAttribute('aria-label', t('sitePattern'));
      remove.setAttribute('aria-label', t('removeItem', pattern));
      remove.title = t('remove');
      input.addEventListener('change', () => void editPattern(index, input));
      remove.addEventListener('click', () => void removePattern(index));
      return row;
    }),
  );

  $('only-empty').hidden = !(only && settings.sitePatterns.length === 0);
}

async function editPattern(index: number, input: HTMLInputElement): Promise<void> {
  const patterns = [...settings.sitePatterns];
  const value = input.value.trim();
  const pattern = normalizePattern(value);
  if (!value) {
    patterns.splice(index, 1);
  } else if (!pattern) {
    // Not a domain: put back what was there.
    input.value = patterns[index] ?? '';
    return;
  } else if (patterns.some((p, i) => p === pattern && i !== index)) {
    patterns.splice(index, 1);
  } else {
    patterns[index] = pattern;
  }
  await save('sitePatterns', patterns);
  renderSites();
}

async function removePattern(index: number): Promise<void> {
  const patterns = settings.sitePatterns.filter((_, i) => i !== index);
  await save('sitePatterns', patterns);
  renderSites();
  addSiteInput.focus();
}

function showAddSiteError(show: boolean): void {
  addSiteError.hidden = !show;
  addSiteInput.setAttribute('aria-invalid', String(show));
}

addSiteForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const pattern = normalizePattern(addSiteInput.value);
  if (!pattern) {
    showAddSiteError(true);
    return;
  }
  showAddSiteError(false);
  addSiteInput.value = '';
  if (settings.sitePatterns.includes(pattern)) return;
  await save('sitePatterns', [...settings.sitePatterns, pattern]);
  renderSites();
});
addSiteInput.addEventListener('input', () => showAddSiteError(false));

recordAll.addEventListener('change', async () => {
  await save('siteMode', recordAll.checked ? 'except' : 'only');
  renderSites();
});

// ---------- Language ----------

const languageSelect = $<HTMLSelectElement>('language');

/** Every text on the page again, in the language now chosen. */
async function relocalize(): Promise<void> {
  await loadLanguage();
  localize();
  document.title = t('optionsTitle');
  languageSelect.value = settings.language;
  renderSites();
  await renderAccount();
}

languageSelect.addEventListener('change', async () => {
  if (!isLanguageChoice(languageSelect.value)) return;
  settings.language = languageSelect.value;
  await saveSettings({ language: settings.language });
  await relocalize();
  // After: "Saved" in the language just chosen.
  flashSaved('language');
});

// ---------- About ----------

$('version').textContent = browser.runtime.getManifest().version;
$<HTMLAnchorElement>('privacy').href = PRIVACY_URL;
$<HTMLAnchorElement>('source').href = REPO_URL;
$<HTMLAnchorElement>('dashboard').href = new URL('/dashboard', BASE_URL).toString();

// ---------- Changes made elsewhere ----------

/**
 * The popup's switch, another device through sync, or a second options
 * page. The list is drawn again only when what storage holds differs from
 * what this page last saw, so this page's own writes leave the field the
 * person is typing in alone.
 */
browser.storage.onChanged.addListener(async (changes, area) => {
  if (!touchesSettings(changes, area)) return;
  if ('apiKey' in changes || 'account' in changes) void renderAccount();

  const fresh = await getSettings();
  const differs = (...keys: (keyof Settings)[]) =>
    keys.some((k) => JSON.stringify(fresh[k]) !== JSON.stringify(settings[k]));
  const sites = differs('siteMode', 'sitePatterns');
  const language = differs('language');
  settings = fresh;
  if (language) await relocalize();
  else if (sites) renderSites();
});

// ---------- Start ----------

async function start(): Promise<void> {
  settings = await getSettings();
  await relocalize();
}

void start();
