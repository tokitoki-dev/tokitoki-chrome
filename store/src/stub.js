// Enough of the chrome.* API for the popup and settings pages to render in a
// plain tab, for store screenshots. ?lang=en|zh_CN|ja picks the language.
(() => {
  const params = new URLSearchParams(location.search);
  // The build's own manifest, for the version the settings page shows.
  const request = new XMLHttpRequest();
  request.open('GET', '/manifest.json', false);
  request.send();
  const manifest = JSON.parse(request.responseText);
  const lang = params.get('lang') || 'en';
  const signedIn = params.get('signedIn') !== '0';
  const today = new Date();
  const key = `activity:${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const span = (from, to) => Array.from({ length: to - from }, (_, i) => from + i);
  const minutes = [...span(9 * 60 + 12, 10 * 60 + 41), ...span(11 * 60 + 3, 12 * 60 + 18), ...span(13 * 60 + 47, 15 * 60 + 26), ...span(16 * 60 + 2, 16 * 60 + 40)];

  const areas = {
    sync: {
      language: lang,
      siteMode: 'except',
      sitePatterns: ['mail.google.com', '*.bank.com', 'youtube.com'],
      ...(signedIn ? { apiKey: 'k', account: { email: 'aki@example.com' } } : {}),
    },
    local: { [key]: { 'github.com': minutes } },
    session: {},
  };
  const listeners = [];
  const area = (name) => ({
    async get(keys) {
      const all = areas[name];
      const ks = keys == null ? Object.keys(all) : typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys : Object.keys(keys);
      return Object.fromEntries(ks.filter((k) => k in all).map((k) => [k, structuredClone(all[k])]));
    },
    async set(items) {
      const changes = {};
      for (const [k, v] of Object.entries(items)) {
        changes[k] = { oldValue: areas[name][k], newValue: v };
        areas[name][k] = v;
      }
      listeners.forEach((f) => f(changes, name));
    },
    async remove(keys) {
      const changes = {};
      for (const k of [].concat(keys)) {
        changes[k] = { oldValue: areas[name][k] };
        delete areas[name][k];
      }
      listeners.forEach((f) => f(changes, name));
    },
  });
  const noop = { addListener() {}, removeListener() {} };
  const tab = { id: 1, windowId: 1, index: 0, active: true, url: 'https://github.com/', title: 'GitHub', favIconUrl: '' };

  globalThis.chrome = {
    runtime: {
      id: 'stub',
      getURL: (p) => new URL(p, location.origin).toString(),
      getManifest: () => manifest,
      sendMessage: async () => ({ ok: true }),
      openOptionsPage: async () => {},
      onMessage: noop,
    },
    i18n: { getUILanguage: () => 'en-US', getMessage: () => '' },
    storage: { sync: area('sync'), local: area('local'), session: area('session'), onChanged: { addListener: (f) => listeners.push(f) } },
    tabs: { query: async () => [tab], create: async () => tab },
    scripting: {
      executeScript: async () => [
        { result: { themeColors: [{ color: '#2d6cdf', media: '' }], maskIconColor: null, icons: [], background: '#ffffff', colorScheme: '' } },
      ],
    },
  };
})();
