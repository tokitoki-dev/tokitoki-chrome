import { defineConfig } from 'wxt';
import { resolveBaseUrl } from './lib/base-url.ts';

const baseUrl = (mode: string) =>
  resolveBaseUrl(mode, process.env.TOKITOKI_BASE_URL);

export default defineConfig({
  manifestVersion: 3,
  // Every import is written out, so a file reads the same in an editor, in
  // ESLint and in a test as it does in the build.
  imports: false,
  manifest: ({ mode }) => ({
    name: '__MSG_extName__',
    description: '__MSG_extDescription__',
    default_locale: 'en',
    homepage_url: 'https://tokitoki.dev',
    // tabs: the active tab's address. idle: whether the person is at the
    // computer. alarms: the sampling timer. identity: the sign-in window.
    // favicon: site icons from Chrome's own cache, with no network request.
    // activeTab + scripting: when the person opens the popup, read that one
    // tab's theme colour and declared icons; no access to any other page.
    permissions: ['storage', 'tabs', 'idle', 'alarms', 'identity', 'favicon', 'activeTab', 'scripting'],
    host_permissions: [`${baseUrl(mode)}/*`],
  }),
  vite: ({ mode }) => ({
    define: {
      __TOKITOKI_BASE_URL__: JSON.stringify(baseUrl(mode)),
      __TOKITOKI_FAKE_SIGN_IN__: JSON.stringify(process.env.TOKITOKI_FAKE_SIGN_IN === '1'),
    },
  }),
  webExt: {
    // `wxt` opens Chrome on its own profile, kept between runs so a sign-in
    // to the local server survives a restart.
    chromiumProfile: '.wxt/chrome-profile',
    keepProfileChanges: true,
  },
});
