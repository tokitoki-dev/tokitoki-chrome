import { defineBackground } from 'wxt/utils/define-background';
import { browser } from 'wxt/browser';
import { startSignIn } from '@/lib/auth';
import type { Message, SignInReply } from '@/lib/messages';
import { IDLE_SECONDS, sample } from '@/lib/sampler';
import { upload } from '@/lib/upload';

const SAMPLE_ALARM = 'sample';
const UPLOAD_ALARM = 'upload';

// An MV3 service worker is stopped when idle and started again for the next
// event. Listeners are registered synchronously inside main(), and nothing
// that must outlive a restart is kept in a variable.
export default defineBackground({
  type: 'module',
  main() {
    browser.idle.setDetectionInterval(IDLE_SECONDS);

    // Twice a minute, so the minute the person is in is caught even when an
    // alarm fires late. Alarms survive restarts; create it only if missing so
    // waking the worker does not keep pushing it back.
    void browser.alarms.get(SAMPLE_ALARM).then((alarm) => {
      if (!alarm) void browser.alarms.create(SAMPLE_ALARM, { periodInMinutes: 0.5 });
    });
    // Every two minutes: the dashboard is that far behind at most, and a
    // request a minute per browser would be most of the server's traffic.
    void browser.alarms.get(UPLOAD_ALARM).then((alarm) => {
      if (!alarm) void browser.alarms.create(UPLOAD_ALARM, { periodInMinutes: 2 });
    });

    const record = () => void sample().catch((e: unknown) => console.error('[tokitoki] sample', e));
    const send = () =>
      void upload().then(
        (result) => {
          if ('failed' in result) console.warn('[tokitoki] upload failed', result.failed);
        },
        (e: unknown) => console.error('[tokitoki] upload', e),
      );

    browser.alarms.onAlarm.addListener((alarm) => {
      if (alarm.name === SAMPLE_ALARM) record();
      if (alarm.name === UPLOAD_ALARM) send();
    });
    // Catch a switch as it happens, not up to half a minute later.
    browser.tabs.onActivated.addListener(record);
    browser.windows.onFocusChanged.addListener(record);
    browser.idle.onStateChanged.addListener(record);
    browser.tabs.onUpdated.addListener((_id, change, tab) => {
      if (tab.active && change.url) record();
    });

    // Signed in (auth.html stored a key): send right away, so the dashboard
    // does not wait for the next alarm.
    browser.storage.onChanged.addListener((changes, area) => {
      if (area === 'sync' && changes.apiKey?.newValue) send();
    });

    browser.runtime.onMessage.addListener((message: Message, _sender, sendResponse) => {
      if (message.type !== 'signIn') return;
      // Opens the sign-in tab; auth.html finishes the flow there.
      startSignIn().then(
        () => sendResponse({ ok: true } satisfies SignInReply),
        (e: unknown) => {
          console.error('[tokitoki] sign-in', e);
          sendResponse({ ok: false, error: String(e) } satisfies SignInReply);
        },
      );
      return true;
    });
  },
});
