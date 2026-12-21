import { defineBackground } from 'wxt/utils/define-background';
import { browser } from 'wxt/browser';
import { signIn } from '@/lib/auth';
import type { Message, SignInReply } from '@/lib/messages';
import { IDLE_SECONDS, sample } from '@/lib/sampler';

const SAMPLE_ALARM = 'sample';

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

    const record = () => void sample().catch((e: unknown) => console.error('[tokitoki] sample', e));

    browser.alarms.onAlarm.addListener((alarm) => {
      if (alarm.name === SAMPLE_ALARM) record();
    });
    // Catch a switch as it happens, not up to half a minute later.
    browser.tabs.onActivated.addListener(record);
    browser.windows.onFocusChanged.addListener(record);
    browser.idle.onStateChanged.addListener(record);
    browser.tabs.onUpdated.addListener((_id, change, tab) => {
      if (tab.active && change.url) record();
    });

    browser.runtime.onMessage.addListener((message: Message, _sender, sendResponse) => {
      if (message.type !== 'signIn') return;
      signIn().then(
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
