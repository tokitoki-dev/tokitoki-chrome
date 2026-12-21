# tokitoki-chrome

The Tokitoki browser extension for Chrome and other Chromium browsers.

Work in progress. Done so far:

- **Popup**: the signed-out state (a sign-in button) and the normal state
  (the current site, a switch to stop recording it, and today's activity on
  that site on a 24-hour ruler).
- **Recording, on this machine only**: while signed in, which minutes each
  site was in front, kept for seven days. Nothing is uploaded yet.
- **A site's colour and icon**: read from the current page when the popup
  opens (theme colour, pinned-tab colour, else the favicon's dominant colour;
  the largest declared icon), cached per site. Not yet styled: waiting for
  the design.
- **Options page**: account, what each address sends (domain or full
  address), site rules (all except / only these, plus a built-in social
  list), "address contains → project" rules, all synced between devices.
- **Sign-in, client side**: OAuth 2.0 with PKCE through the browser's auth
  window. The server endpoints it calls do not exist yet; see DEVELOPMENT.md.

See [DEVELOPMENT.md](DEVELOPMENT.md) to build and run it.

## License

Apache-2.0
