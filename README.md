# tokitoki-chrome

The Tokitoki browser extension for Chrome and other Chromium browsers: it
records which sites you spend time on and sends that to your
[Tokitoki](https://tokitoki.dev) account.

| Popup | Settings |
| --- | --- |
| ![The popup on a site: a switch to stop recording it, and today's time on it](store/en-1-popup.png) | ![The settings: account, which sites are recorded, language](store/en-2-settings.png) |

Screenshots in 中文 and 日本語 are in [store/](store/).

Work in progress. Done so far:

- **Popup**: the signed-out state (a sign-in button) and the normal state
  (the current site, a switch to stop recording it, and today's activity on
  that site on a 24-hour ruler).
- **Recording**: while signed in, which minutes each
  site was in front, kept for seven days and sent to the account every two
  minutes.
- **A site's colour and icon**: read from the current page when the popup
  opens (theme colour, pinned-tab colour, else the favicon's dominant colour;
  the largest declared icon), cached per site. Not yet styled: waiting for
  the design.
- **Options page**: account, which sites are recorded (every site but an
  ignore list, or only the listed ones), and the language (English, 中文,
  日本語, or the browser's), synced between devices.
- **Sign-in**: OAuth 2.0 with PKCE in a tab beside the current one, ending
  in the account's API key; see DEVELOPMENT.md.

See [DEVELOPMENT.md](DEVELOPMENT.md) to build and run it,
[STORE.md](STORE.md) to release it, and [PRIVACY.md](PRIVACY.md) for what it
records and sends.

## License

Apache-2.0
