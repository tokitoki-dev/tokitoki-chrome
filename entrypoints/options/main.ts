import { browser } from 'wxt/browser';
import { isCompleteRule, recordedAddress, type ProjectRule, type RecordMode } from '@/lib/address';
import { BASE_URL } from '@/lib/config';
import { localize, t } from '@/lib/i18n';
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
import { normalizePattern, SOCIAL_SITES, type SiteMode } from '@/lib/site-rules';

const $ = <T extends Element = HTMLElement>(id: string) => document.getElementById(id) as unknown as T;
const radios = (name: string) => [...document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)];

/** The address the "What's recorded" example shows, query string and all. */
const EXAMPLE_URL = 'https://github.com/acme/api/pull/42?tab=files';

/** What storage holds, as last read or written by this page. */
let settings: Settings;
/** The project rules on the page: the stored ones plus any still being written. */
let projectRows: ProjectRule[] = [];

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
  settings[key] = key === 'projectRules' ? ((value as ProjectRule[]).filter(isCompleteRule) as Settings[K]) : value;
  await saveSettings({ [key]: value });
  flashSaved(key);
}

// ---------- Account ----------

const signInButton = $<HTMLButtonElement>('sign-in');
const signInError = $('sign-in-error');

async function renderAccount(): Promise<void> {
  const signedIn = (await getApiKey()) !== null;
  $('account-desc').textContent = t(signedIn ? 'accountDesc' : 'accountDescOut');
  $('signed-in').hidden = !signedIn;
  $('signed-out').hidden = signedIn;
  if (!signedIn) return;
  const account = await getAccount();
  $('account-name').textContent =
    account.email ?? (account.username ? `@${account.username}` : t('signedIn'));
  $('account-server').textContent = new URL(BASE_URL).host;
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

// ---------- What's recorded ----------

const stopWhenAway = $<HTMLInputElement>('stop-when-away');

function renderRecorded(): void {
  for (const radio of radios('record-mode')) radio.checked = radio.value === settings.recordMode;
  $('example-sent').textContent = recordedAddress(EXAMPLE_URL, settings.recordMode);
  stopWhenAway.checked = settings.stopWhenAway;
}

for (const radio of radios('record-mode')) {
  radio.addEventListener('change', async () => {
    await save('recordMode', radio.value as RecordMode);
    renderRecorded();
  });
}
stopWhenAway.addEventListener('change', () => void save('stopWhenAway', stopWhenAway.checked));

// ---------- Sites ----------

const siteList = $<HTMLUListElement>('site-list');
const siteRow = $<HTMLTemplateElement>('site-row');
const addSiteForm = $<HTMLFormElement>('add-site');
const addSiteInput = $<HTMLInputElement>('add-site-input');
const addSiteError = $('add-site-error');
const ignoreSocial = $<HTMLInputElement>('ignore-social');

function renderSites(): void {
  for (const radio of radios('site-mode')) radio.checked = radio.value === settings.siteMode;
  const only = settings.siteMode === 'only';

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
  // In "only" mode the list is the whole of what is recorded.
  $('social').hidden = only;
  ignoreSocial.checked = settings.ignoreSocial;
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

for (const radio of radios('site-mode')) {
  radio.addEventListener('change', async () => {
    await save('siteMode', radio.value as SiteMode);
    renderSites();
  });
}
ignoreSocial.addEventListener('change', () => void save('ignoreSocial', ignoreSocial.checked));
$('social-list').textContent = SOCIAL_SITES.join(', ');

// ---------- Projects ----------

const projectTable = $('project-table');
const projectBody = $('project-rows');
const projectRow = $<HTMLTemplateElement>('project-row');
const addRule = $<HTMLButtonElement>('add-rule');

function renderProjects(): void {
  const empty = projectRows.length === 0;
  projectTable.hidden = empty;
  $('project-empty').hidden = !empty;
  addRule.className = empty ? 'btn btn--outline' : 'btn btn--ghost opt-flush';
  $('add-rule-label').textContent = t(empty ? 'addFirstRule' : 'addRule');

  projectBody.replaceChildren(
    ...projectRows.map((rule, index) => {
      const row = projectRow.content.firstElementChild!.cloneNode(true) as HTMLTableRowElement;
      for (const input of row.querySelectorAll<HTMLInputElement>('input')) {
        const field = input.dataset.field as keyof ProjectRule;
        input.value = rule[field];
        input.setAttribute('aria-label', t(field === 'match' ? 'addressContains' : 'project'));
        input.addEventListener('input', () => {
          projectRows[index] = { ...projectRows[index]!, [field]: input.value };
        });
        input.addEventListener('change', () => void saveProjectRules());
      }
      const remove = row.querySelector('button')!;
      remove.setAttribute('aria-label', t('removeItem', rule.match || t('remove')));
      remove.title = t('remove');
      remove.addEventListener('click', async () => {
        projectRows.splice(index, 1);
        renderProjects();
        addRule.focus();
        await saveProjectRules();
      });
      return row;
    }),
  );
}

/** Saves the complete rules, if they differ from what storage holds. */
async function saveProjectRules(): Promise<void> {
  const rules = projectRows.map(({ match, project }) => ({ match: match.trim(), project: project.trim() }));
  if (JSON.stringify(rules.filter(isCompleteRule)) === JSON.stringify(settings.projectRules)) return;
  await save('projectRules', rules);
}

addRule.addEventListener('click', () => {
  projectRows.push({ match: '', project: '' });
  renderProjects();
  projectBody.querySelector<HTMLInputElement>('tr:last-child input')?.focus();
});

// ---------- About ----------

$('version').textContent = browser.runtime.getManifest().version;
$<HTMLAnchorElement>('privacy').href = new URL('/privacy', BASE_URL).toString();
$<HTMLAnchorElement>('dashboard').href = new URL('/dashboard', BASE_URL).toString();

// ---------- Changes made elsewhere ----------

/**
 * The popup's switch, another device through sync, or a second options
 * page. A section is drawn again only when what storage holds differs from
 * what this page last saw, so this page's own writes leave the field the
 * person is typing in alone.
 */
browser.storage.onChanged.addListener(async (changes, area) => {
  if (!touchesSettings(changes, area)) return;
  if ('apiKey' in changes || 'account' in changes) void renderAccount();

  const fresh = await getSettings();
  const differs = (...keys: (keyof Settings)[]) =>
    keys.some((k) => JSON.stringify(fresh[k]) !== JSON.stringify(settings[k]));
  const recorded = differs('recordMode', 'stopWhenAway');
  const sites = differs('siteMode', 'sitePatterns', 'ignoreSocial');
  const projects = differs('projectRules');
  settings = fresh;
  if (recorded) renderRecorded();
  if (sites) renderSites();
  if (projects) {
    projectRows = fresh.projectRules.map((r) => ({ ...r }));
    renderProjects();
  }
});

// ---------- Start ----------

async function start(): Promise<void> {
  localize();
  document.title = t('optionsTitle');
  settings = await getSettings();
  projectRows = settings.projectRules.map((r) => ({ ...r }));
  renderRecorded();
  renderSites();
  renderProjects();
  await renderAccount();
}

void start();
