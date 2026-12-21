import { browser } from 'wxt/browser';
import { finishSignIn } from '@/lib/auth';
import { loadLanguage, localize, t } from '@/lib/i18n';

const status = document.getElementById('status')!;

/** Back to the tab sign-in began on, and this one closed. */
async function goBack(returnTab: number | undefined): Promise<void> {
  if (returnTab !== undefined) await browser.tabs.update(returnTab, { active: true }).catch(() => undefined);
  const self = await browser.tabs.getCurrent();
  if (self?.id !== undefined) await browser.tabs.remove(self.id);
}

async function start(): Promise<void> {
  const returned = location.href;
  // The code is spent either way; it has no business in history.
  history.replaceState(null, '', location.pathname);
  await loadLanguage();
  localize();
  document.title = t('optionsTitle');
  try {
    const { returnTab } = await finishSignIn(returned);
    status.textContent = t('authDone');
    await goBack(returnTab);
  } catch (e) {
    console.error('[tokitoki] sign-in', e);
    status.textContent = t('signInFailed');
    status.classList.add('is-error');
  }
}

void start();
