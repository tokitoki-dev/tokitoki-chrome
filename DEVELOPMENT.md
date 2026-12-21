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
lib/                Code shared between entry points, with tests beside it
public/
  _locales/         Strings: en, ja, zh_CN
  icon/             Toolbar and store icons
wxt.config.ts       Manifest fields, permissions, build parameters
```

## Conventions

- **Permissions are added with the feature that needs them.** Today:
  `storage`, `tabs` (the active tab's address), `idle` (whether the person is
  at the computer), `alarms` (the sampling timer), `identity` (the sign-in
  window), `favicon` (site icons from Chrome's cache), `activeTab` and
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
- **Every user-facing string is in all three locales.**
- **Tests run in Node** against an in-memory browser API
  (`wxt/testing/fake-browser`), so storage and messaging code is testable
  without a browser.

## Recording

The service worker samples twice a minute, and whenever the active tab,
window or idle state changes (`lib/sampler.ts`). A sample records the current
minute against the site in front when the person is signed in, has used the
computer in the last 60 seconds (unless they turned "stop recording when I'm
away" off; a locked screen never counts), has a browser window focused, and
the site rules let that site through. Minutes are kept per local day in
`storage.local` (`lib/activity.ts`), seven days at most. Nothing is uploaded
yet.

When uploading lands, every request to `/api/usage-events/batch` must name
this browser in an `X-Machine-Id` header, as the CLI does: the server keeps a
device list per account from it and will route a work machine's activity by
it. The server accepts 64 lowercase hex characters and ignores anything else.
`lib/machine-id.ts` already provides it: spread `await machineIdHeader()` into
the request's headers. A browser cannot read the OS machine identity the CLI
derives its id from, so the module makes 32 random bytes once and keeps them
as hex in `storage.local` — per machine, never `storage.sync`, or every synced
browser would claim to be the same device. This id is therefore a second
device beside the CLI's on the same computer; the server does not try to merge
them.

## Settings

The options page (`entrypoints/options/`) follows the design canvas's
"选项页" artboard, but opens in its own tab (`open_in_tab`) rather than in
the dialog on chrome://extensions, with the lockup above the card. Every change is saved as it is made, to `storage.sync`
through `lib/settings.ts`, and "Saved" shows beside the control for 2s.

- **Account**: who the key belongs to (from the token response's optional
  `email` / `username`) and the server. Signing out forgets the key on every
  synced device but leaves it valid on the server, where the CLI and editors
  use the same one.
- **What's recorded** (`lib/address.ts`): domain only (default) or the full
  address, which still drops the query string and fragment.
- **Sites** (`lib/site-rules.ts`): one list of domain patterns, read as
  exceptions or as the only sites recorded. `github.com` and `*.github.com`
  both match the domain and its subdomains; a port in a pattern must match.
  "Ignore social media" applies to the first mode only: in the second, the
  list is all that is recorded. The popup's switch edits the same list, and
  is disabled on a site only the social list keeps out.
- **Projects** (`lib/address.ts`): "address contains → project", first match
  wins; a rule with either side blank stays on the page but is not saved.

The record mode and project rules have no effect until uploading exists.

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

`lib/auth.ts` runs OAuth 2.0 authorization code with PKCE through
`chrome.identity.launchWebAuthFlow` and stores the API key it receives; the
comment at the top of that file is the contract the server has to implement
(`/oauth/authorize` and `/oauth/token`). Until it does, the button fails.
Until it does, builds made through `make` count as signed in without a key
(`TOKITOKI_FAKE_SIGN_IN=1`, see `lib/config.ts`). To see the signed-out popup,
build with `make TOKITOKI_FAKE_SIGN_IN=0 build`. Release builds never set it.
