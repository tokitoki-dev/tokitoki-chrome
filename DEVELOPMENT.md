# Development

Built with [WXT](https://wxt.dev) (Vite, TypeScript, Manifest V3). Needs
Node 22 or later.

## Commands

| Command      | What it does                                                       |
| ------------ | ------------------------------------------------------------------ |
| `make`       | Opens Chrome with the extension loaded and reloads it on change    |
| `make build` | Builds the unpacked extension into `.output/chrome-mv3`            |
| `make zip`   | Builds and zips it for the Chrome Web Store                        |
| `make check` | Types, lint and tests                                              |
| `make clean` | Removes everything generated                                       |

`make` runs Chrome on its own profile in `.wxt/chrome-profile`, kept between
runs. To load a build into your everyday Chrome instead, open
`chrome://extensions`, turn on Developer mode, and choose "Load unpacked" on
`.output/chrome-mv3`.

To have `make` reload the extension in your everyday Chrome instead (already
signed in to the local server, say), add a `web-ext.config.ts` of your own —
it is gitignored — that turns the runner off:

```ts
import { defineWebExtConfig } from 'wxt';
export default defineWebExtConfig({ disabled: true });
```

Then run `make` and load `.output/chrome-mv3-dev` once; every change after
that rebuilds and reloads it.

## Which server a build talks to

`TOKITOKI_BASE_URL` decides, as in the other clients. The Makefile always sets
it to `http://localhost:9093`, so nothing built through `make` can report to
production. Unset, `npm run dev` uses the local server and `npm run build`
uses `https://tokitoki.dev`; CI builds that way.

The origin is baked into the code (`lib/config.ts`) and is the only host the
manifest asks permission for.

## Layout

```
entrypoints/        One file or folder per extension entry point. WXT builds
  background.ts     the manifest from what is here.
  popup/
  options/
  auth/             Where sign-in comes back to (lib/auth.ts)
lib/                Code shared between entry points, with tests beside it
public/
  _locales/         Strings: en, ja, zh_CN
  icon/             Toolbar and store icons
store/              Store screenshots and promo tiles (STORE.md)
wxt.config.ts       Manifest fields, permissions, build parameters
```

## Conventions

- **Permissions are added with the feature that needs them.** Today:
  `storage`, `tabs` (the active tab's address), `idle` (whether the person is
  at the computer), `alarms` (the sampling timer), `favicon` (site icons from Chrome's cache), `activeTab` and
  `scripting` (read the current tab's colour and icons when the popup opens)
  and the Tokitoki server. No content scripts; none of these shows a warning
  at install beyond `tabs`' "read your browsing history".
- **What goes where.** `storage.sync` holds what follows the person between
  devices: the API key (deliberately, so a new machine needs no sign-in), the
  account it belongs to, and everything on the options page. Everything per
  machine or written often stays in `storage.local`.
- **The service worker keeps no state in variables.** Chrome stops it when
  idle. Listeners are registered synchronously in `main()`; anything that must
  survive a restart goes in `browser.storage`.
- **Imports are explicit.** WXT's auto-imports are off.
- **Every user-facing string is in all three locales**, with the same keys
  in each (`lib/language.test.ts` checks). The person picks the language on
  the options page, or follows the browser's. `chrome.i18n` answers only in
  the browser's language, so pages call `loadLanguage()` from `lib/i18n.ts`
  before showing text, and `t()` reads the chosen `_locales` file. Only the
  manifest's name and description stay in the browser's language.
- **Tests run in Node** against an in-memory browser API
  (`wxt/testing/fake-browser`), so storage and messaging code is testable
  without a browser.

## Recording

The service worker samples twice a minute, and whenever the active tab,
window or idle state changes (`lib/sampler.ts`). A sample records the current
minute against the site in front when the person is signed in, has used the
computer in the last 60 seconds (a locked screen never counts), has a
browser window focused, and
the site rules let that site through. Minutes are kept per local day in
`storage.local` (`lib/activity.ts`), seven days at most.

Every two minutes, and right after sign-in, the finished minutes go to
`/api/usage-events/batch` (`lib/upload.ts`): one app heartbeat per minute a
site was in front — `source_type: app`, `provider` the browser's macOS bundle
id (`com.google.Chrome`), `client` its name, `entity` the site with
`entity_type: domain`. The server times app heartbeats per machine, each to the
next and at most 90 seconds, so a minute counts as a minute. A heartbeat's id
hashes machine, minute and site, so a batch sent twice is stored once; what has
been sent is one timestamp, `uploadedUntil`, in `storage.local`. A 401 means
the key was revoked, and signs the browser out.

Every request names this browser in an `X-Machine-Id` header, as the CLI does:
the server keeps a device list per account from it and will route a work
machine's activity by it. The server accepts 64 lowercase hex characters and
ignores anything else (`lib/machine-id.ts`). A browser cannot read the OS machine identity the CLI
derives its id from, so the module makes 32 random bytes once and keeps them
as hex in `storage.local` — per machine, never `storage.sync`, or every synced
browser would claim to be the same device. This id is therefore a second
device beside the CLI's on the same computer; the server does not try to merge
them.

## Settings

The options page (`entrypoints/options/`) follows the design canvas's
"选项页" artboard, but opens in its own tab (`open_in_tab`) rather than in
the dialog on chrome://extensions, with the lockup above the card. Signed out, only the
account section shows. Every change is saved as it is made, to `storage.sync`
through `lib/settings.ts`, and "Saved" shows beside the control for 2s.

- **Account**: who the key belongs to (from the token response's optional
  `email` / `username`). Signing out forgets the key on every synced device
  but leaves it valid on the server, where the CLI and editors use the same
  one.
- **Recording** (`lib/site-rules.ts`): "Record every site by default" is the
  site mode, on for "every site except these", off for "only these". Below
  it, one list of domain patterns: the ignore list in the first mode, the
  recorded sites in the second. `github.com` and `*.github.com` both match
  the domain and its subdomains; a port in a pattern must match. The popup's
  switch edits the same list.

`recordMode` and `projectRules` (`lib/address.ts`) stay in the settings for
uploading, which does not exist yet, but have no control on the page: each
stays at its default (domain only, no rules).

## A site's colour and icon

`lib/site-look.ts`. When the popup opens, Chrome grants it the current tab
(`activeTab`), and the popup runs one small function in that page to read what
the page declares. The colour, best source first:

1. `<meta name="theme-color">`: the one for light schemes, else the
   unconditional one; never the dark one, never white.
2. The colour of the Safari pinned-tab icon (`<link rel="mask-icon" color>`).
3. The dominant colour of the favicon in Chrome's cache (`lib/color.ts`),
   read through a canvas: coloured pixels win over black and grey if there
   are enough of them, so a blue mark on a black plate reads as blue.

The colour is reported as found, with its source, and set as `--site-color` on
the site section with `data-color-source`. The popup follows S1 ("icon
watermark") of the design's site colour schemes (`entrypoints/popup/style.css`):
the section is an 8% tint of the colour, the icon sits large and faint in its
top right (the only place the icon shows; the domain is not shown, only read
out with the switch), and the ruler, the now line and the switch use the colour held to a
lightness band that reads on the tint (darker in the light theme, lighter in
the dark one). A site with no colour uses the brand's; a site turned off goes
grey.

The icon is the largest one the page declares (SVG, `apple-touch-icon`, or a
`sizes` of 48 or more), else Chrome's 32px cache, else a letter tile. A
declared icon is loaded from its address, so it is a network request, though
usually answered from the browser's cache. Icons a page declares for the other
colour scheme (`media="(prefers-color-scheme: dark)"` while the popup is
light, and the reverse) are skipped.

The popup reads the loaded icon's pixels and tags the tile with
`data-icon-tone`: `light` for an icon that is mostly white (GitHub's dark-mode
mark), `dark` for one that is mostly black. The tile behind a light icon is
dark in the light theme, and the reverse in the dark theme, so neither
disappears.

The look, and whether the page is light or dark, are kept per site in
`storage.local` (200 sites), so the popup shows the last known look at once
and updates it after reading the page. Pages the browser keeps extensions out
of (browser pages, the Web Store) fall back to the cached favicon.

## Light and dark

The popup follows the page it is opened on, not the system: a dark site gets a
dark popup even when the system is light. The page probe reads the computed
background of `<html>`, else `<body>` (`pageScheme` in `lib/site-look.ts`).
With no background the browser paints white, so the page counts as light,
unless it declares `color-scheme: dark` alone (in CSS or a meta tag). A page
that declares both schemes and paints no background follows the system, and
so does the popup, as it does on pages it cannot read. The first opening on a
site may switch once, after the page is read; later openings start from the
cached answer.

The popup sets `data-theme` on its root. `assets/tokens.css` declares every
colour as `light-dark(light, dark)`, the dashboard's two themes, and
`data-theme` sets `color-scheme`, which picks between them; without it (the
options page) the system decides. Images cannot use `light-dark()`, so the
logo is two images, swapped by the same rule in `entrypoints/popup/style.css`.
The icon chosen from the page is the one declared for the popup's scheme.

## Sign-in

`lib/auth.ts` runs OAuth 2.0 authorization code with PKCE in a tab opened
beside the current one, and stores the API key it receives; the comment at the
top of that file is the contract. The server ends the flow by redirecting the
tab to the extension's own `auth.html` (web-accessible to the server's origin
only), which redeems the code, closes the tab and returns to the one sign-in
began on. A tab rather than `chrome.identity.launchWebAuthFlow`, whose window
cannot be sized and fills a whole Space when Chrome is full screen. The server side lives in
tokitoki-nextjs: `/oauth/authorize` (sign in if needed, then a consent page
naming the account), `/oauth/token` (code and verifier for the person's API
key, the one the CLI and the editors use), `lib/client-oauth*.ts` and the
`client_oauth_codes` table. Its redirect is `chrome-extension://<id>/auth.html`,
and which ids may ask is `BROWSER_EXTENSION_IDS` on the server (comma
separated). Unset, a development server lets any id in, so an unpacked build
signs in; production lets none in, so the store's id must be listed there
(STORE.md).

To sign in against the local server from a machine that is not running it,
forward the port so the server's own `APP_URL` (`http://localhost:9093`) is
right on this side too: `ssh -N -L 9093:localhost:9093 <host>`.
