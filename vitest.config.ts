import { defineConfig } from 'vitest/config';
import { WxtVitest } from 'wxt/testing/vitest-plugin';
import { resolveBaseUrl } from './lib/base-url.ts';

// WxtVitest brings the project's aliases and swaps the browser API for an
// in-memory one (wxt/testing/fake-browser), so code that touches storage runs
// in Node. It does not carry over `vite.define` from wxt.config.ts, hence the
// repeat here; tests always see the local server, whatever the environment.
export default defineConfig({
  plugins: [WxtVitest()],
  define: {
    __TOKITOKI_BASE_URL__: JSON.stringify(resolveBaseUrl('development')),
    __TOKITOKI_FAKE_SIGN_IN__: 'false',
  },
});
