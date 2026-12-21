# Design brief: Tokitoki Chrome extension

You are designing the UI and UX of the Tokitoki browser extension for Chrome.
Read the whole brief before producing anything. Deliver every screen and state
listed under "Screens", in both light and dark themes, as plain HTML and CSS.

---

## 1. Product context

Tokitoki is a time-tracking product for developers. Editor plugins and a
command-line tool record coding time and AI usage; a web dashboard shows where
the time went. The browser extension adds the browser to that picture: which
sites the time in the browser went to, and, where it can tell, which project
it was for.

What the extension does:

- Records time on the active tab while the person is at the computer. By
  default it records only the domain (github.com), never page content, never
  the page title. Full URLs are an opt-in.
- Can be paused, and individual sites can be excluded.
- Sends what it recorded to the person's Tokitoki account. Signing in uses a
  device code: the extension shows a short code, the person confirms it in a
  Tokitoki tab.
- Can attach a project name to a site, from rules the person writes
  ("URL contains github.com/acme/api → project api").

Who uses it: developers who already use Tokitoki in their editor. They want to
glance at it, trust it, and forget it. The extension must never feel like it
is watching them; it should feel like a quiet instrument.

---

## 2. The extension must look like part of the existing product

The Tokitoki web dashboard already has a settled visual language. Match it
exactly; do not invent a new style.

**Character.** Quiet, data-dense, utilitarian. Panels separate by contrast,
not shadows. No gradients, glows, glassmorphism, blobs, illustrations,
mascots or emoji. No "New" badges, no sparkle icons, no pulsing elements.

**Colour tokens.** Use these as CSS custom properties with exactly these
names, so the result drops into the codebase unchanged.

| Token                  | Light                        | Dark                           |
| ---------------------- | ---------------------------- | ------------------------------ |
| `--background`         | `oklch(0.985 0.001 240)`     | `oklch(0.148 0.004 228.8)`     |
| `--foreground`         | `oklch(0.16 0.004 240)`      | `oklch(0.987 0.002 197.1)`     |
| `--card`               | `oklch(1 0 0)`               | `oklch(0.218 0.008 223.9)`     |
| `--card-border`        | `rgb(0 0 0 / 5%)`            | `rgb(255 255 255 / 8%)`        |
| `--muted`              | `oklch(0.97 0.001 240)`      | `oklch(0.275 0.011 216.9)`     |
| `--muted-foreground`   | `oklch(0.55 0.006 240)`      | `oklch(0.723 0.014 214.4)`     |
| `--border`             | `oklch(0.922 0.002 240)`     | `oklch(1 0 0 / 10%)`           |
| `--input`              | `oklch(0.922 0.002 240)`     | `oklch(1 0 0 / 15%)`           |
| `--ring`               | `oklch(0.7 0.004 240)`       | `oklch(0.56 0.021 213.5)`      |
| `--primary`            | `#0f766e`                    | `#14b8a6`                      |
| `--primary-foreground` | `oklch(1 0 0)` (white)       | `oklch(0.21 0.02 190)` (dark)  |
| `--chart-brand`        | `#0d9488`                    | `#0d9488`                      |
| `--destructive`        | `oklch(0.577 0.245 27.325)`  | `oklch(0.704 0.191 22.216)`    |

Rules for using them:

- The page is `--background`; content sits on `--card` with a 1px
  `--card-border`. That contrast is the separation; no drop shadows.
- `--primary` is for at most one filled button per screen. Note the
  foreground flips: white on dark teal in light mode, dark text on bright teal
  in dark mode.
- `--chart-brand` is the colour of any single-series mark: a progress bar, a
  ranked bar, a sparkline. Never use `--primary` for chart marks.
- Destructive actions are a tinted background (`--destructive` at 10%, 20% in
  dark) with `--destructive` text, never a solid red button.
- Theme follows the system (`prefers-color-scheme`); there is no theme switch.

**Shape.** `--radius: 6px` for buttons, inputs and small controls; 8–10px for
cards. Only switches and status dots are fully round.

**Type.**

- Latin: Public Sans. Chinese: PingFang SC, Microsoft YaHei. Japanese:
  Hiragino Sans, Yu Gothic. Codes and identifiers: Geist Mono. Assume the
  fonts are bundled with the extension; load nothing from a CDN.
- Exactly two weights: 400 for text, 600 for titles and key figures. Nothing
  else, not even for emphasis.
- Base size 13px, line height 1.5. Small text 12px. The one hero figure on a
  screen may go to 24–28px.
- No uppercase letter-spaced labels. No negative letter-spacing on CJK text.
- Durations use tabular figures (`font-variant-numeric: tabular-nums`) and
  read "3h 12m", "42m", "< 1m". Never "3:12:00".

**Icons.** Lucide, 16px, 2px stroke, `currentColor`, inlined as SVG. Use an
icon only where it helps recognition (settings, external link, pause, copy);
do not decorate every row.

**Controls.**

- Buttons: 32px tall, 12px horizontal padding; compact 24px tall. Variants:
  primary (filled), outline (`--border` border on `--input` at 30%), ghost
  (no border, `--muted` on hover), destructive (tinted), link.
- Switch: 32 × 18px track, 16px thumb, `--primary` when on, `--input` when off.
- Inputs: 32px tall, 1px `--input` border, `--radius`.
- Focus: a 3px ring of `--ring` at 50% opacity on every interactive element.
  Every control must be reachable and operable by keyboard.
- Pressed buttons move down 1px. Transitions 150ms, colour and transform only.
  Respect `prefers-reduced-motion`.

**Languages.** Every screen ships in English, Simplified Chinese and Japanese.
Design with English, then check the layout holds with the Chinese and Japanese
strings provided at the end of this brief: they run shorter but the glyphs are
taller, and nothing may truncate or overflow.

---

## 3. Platform constraints

- The popup is opened from the toolbar. Chrome draws no frame around it, so
  its own top edge is the first thing seen. Fixed width 320px; height follows
  content, at most 480px, scrolling inside if ever longer. It opens cold every
  time: no loading animations, no entrance transitions, content must be there
  on first paint (show the last known figures and update them in place).
- The options page is shown by Chrome inside a dialog about 600px wide, not a
  full tab. Single column, max-width 560px, no sidebar, no top navigation.
- The toolbar icon must be a raster image in the shipped extension, so design
  it as SVG drawn separately per size; it will be exported to PNG.
- No external requests from the UI: no remote fonts, images or scripts.
  Favicons of sites are shown at 16px; design a neutral fallback (a 16px
  rounded square in `--muted` with the domain's first letter) for when there
  is none.

---

## 4. Screens

### 4.1 Popup — normal state

Answers at a glance: is Tokitoki recording right now, and where has my
browser time gone today.

Top to bottom:

1. **Header.** Tokitoki clock logo (16px) and "Tokitoki" in 600 weight. On the
   right: a status dot with a word ("Recording" with a `--chart-brand` dot,
   "Paused" with a `--muted-foreground` dot), and a ghost icon button for
   settings.
2. **Today.** One hero figure: "3h 12m" with the label "Browser today" above it
   in `--muted-foreground`. Below, the top five domains today as a ranked list:
   favicon, domain, a 4px-tall bar in `--chart-brand` whose length is that
   domain's share of the top entry, duration right-aligned in tabular figures.
   A list, not a donut or pie chart.
3. **This site.** A card for the active tab: favicon, domain, time on it today,
   and a project tag if a rule matched (small, `--muted` background, 6px
   radius). One ghost action: "Don't track this site".
4. **Footer.** Left: "Pause" as an outline button with a small menu (30 minutes,
   1 hour, Until tomorrow). Right: "Open dashboard" as a link with an
   external-link icon.

At most one filled button on this screen, and in the normal state there is
none: everything here is secondary.

### 4.2 Popup — other states

Keep the header and footer identical across states; only the middle changes.

- **Signed out (first run).** Two short sentences on what the extension
  records and that nothing is sent until signed in. One primary button
  "Sign in to Tokitoki". Footer hides the pause control.
- **Signing in.** After the button: an 8-character code in Geist Mono, 20px,
  spaced in two groups of four (`K7QM-2XWP`) with a copy icon button; the line
  "Confirm this code in the Tokitoki tab that just opened"; a small, static
  "Waiting for confirmation…" line (no spinner); a "Cancel" link.
- **Paused.** Status dot grey, word "Paused". A quiet inline banner on `--muted`:
  "Paused until 15:30" with an outline "Resume" button. Today's figures stay
  visible at 60% opacity.
- **This site is not tracked** (the person excluded it). The "This site" card
  reads "Not tracked" in `--muted-foreground` with an "Undo" link. Everything
  else normal.
- **A page that cannot be tracked** (browser settings pages, new tab, the
  extension store). The "This site" card is replaced by one muted line:
  "Browser pages aren't tracked."
- **Waiting to sync** (offline, or the server is unreachable). A small inline
  note under the hero figure: "12 minutes waiting to sync". Informational, not
  an error: no red, no warning icon.
- **Signed out by the server** (the key was revoked). A destructive-tinted
  inline alert: "Your sign-in has expired" with a "Sign in again" button.
  Recording continues locally; say so in one short line.
- **Nothing yet today.** Signed in, no time recorded. The hero figure reads
  "0m"; the ranked list is replaced by one sentence: "Time on websites will
  show up here." No illustration.

### 4.3 Options page

One column of cards. Each card: a 600-weight title, a one-line description in
`--muted-foreground`, then its controls. Changes save immediately; confirm
with a brief "Saved" in `--muted-foreground` beside the control that changed,
fading after two seconds. No save button, no toast.

1. **Account.** Signed-in email; the server host in small muted text; an
   outline "Sign out" button. Signed out: one primary "Sign in" button.
2. **What is recorded.** A segmented control: "Domain only" (marked
   Recommended) / "Full address". Under it, a live example in Geist Mono
   showing exactly what is sent for the sample address
   `https://github.com/acme/api/pull/42`: `github.com` versus the full address.
   Below, a switch "Stop when I'm away from the computer", on by default.
3. **Sites.** A radio pair: "Track every site except these" / "Track only
   these". Below, an editable list of patterns, one per row (`*.bank.com`,
   `mail.google.com`), each with a remove icon button, and an "Add site" row
   with an input. Then a switch "Ignore social media" with the built-in list
   (facebook.com, instagram.com, x.com, …) under a disclosure that is closed
   by default.
4. **Projects.** A table of rules: "Address contains" → "Project", each row
   editable in place with a remove icon button, and "Add rule" below. Empty
   state: a single muted example row `github.com/acme/api → api` with
   "Add your first rule".
5. **About.** Version, "Privacy" link, "Open dashboard" link.

### 4.4 Toolbar icon

The mark is the Tokitoki clock: a circle with a single hand from the centre
towards ten o'clock, round line caps.

- **Default.** White clock on a rounded-square tile in `#0f766e` (corner radius
  about 22% of the tile), so it reads on both light and dark browser toolbars.
- **Not recording** (paused, or the current site is excluded). Identical shape,
  tile in `oklch(0.55 0.006 240)`.
- **Needs attention** (signed out, sign-in expired). The default icon; Chrome
  draws a red badge in the bottom-right corner, so keep that quadrant free of
  detail at every size.
- Draw 16, 32, 48 and 128px separately. At 16px, strokes are at least 1.5px
  and land on whole pixels; the hand must still be visible. Larger sizes may
  carry proportionally thinner strokes.

---

## 5. Copy

Plain, short, second person, no exclamation marks, no jokes. Say what happens,
not how the product feels about it. Sentence case everywhere.

| Key                 | English                                   | 简体中文                         | 日本語                                     |
| ------------------- | ----------------------------------------- | -------------------------------- | ------------------------------------------ |
| Status, recording   | Recording                                 | 记录中                           | 記録中                                     |
| Status, paused      | Paused                                    | 已暂停                           | 一時停止中                                 |
| Today label         | Browser today                             | 今日浏览器时间                   | 今日のブラウザ時間                         |
| Exclude site        | Don't track this site                     | 不记录此网站                     | このサイトを記録しない                     |
| Excluded            | Not tracked                               | 不记录                           | 記録しない                                 |
| Undo                | Undo                                      | 撤销                             | 元に戻す                                   |
| Pause               | Pause                                     | 暂停                             | 一時停止                                   |
| Paused until        | Paused until 15:30                        | 暂停至 15:30                     | 15:30 まで一時停止                         |
| Resume              | Resume                                    | 继续                             | 再開                                       |
| Open dashboard      | Open dashboard                            | 打开仪表盘                       | ダッシュボードを開く                       |
| Sign in             | Sign in to Tokitoki                       | 登录 Tokitoki                    | Tokitoki にサインイン                      |
| Confirm code        | Confirm this code in the Tokitoki tab that just opened | 在刚打开的 Tokitoki 标签页中确认此代码 | 開いた Tokitoki のタブでこのコードを確認してください |
| Waiting to sync     | 12 minutes waiting to sync                | 12 分钟待同步                    | 12 分間が同期待ち                          |
| Sign-in expired     | Your sign-in has expired                  | 登录已过期                       | サインインの有効期限が切れました           |
| Browser pages       | Browser pages aren't tracked.             | 浏览器内置页面不会被记录。       | ブラウザのページは記録されません。         |
| Empty today         | Time on websites will show up here.       | 网站上的时间会显示在这里。       | Web サイトで過ごした時間がここに表示されます。 |
| Domain only         | Domain only                               | 仅域名                           | ドメインのみ                               |
| Full address        | Full address                              | 完整地址                         | 完全なアドレス                             |
| Away                | Stop when I'm away from the computer      | 离开电脑时停止记录               | 離席中は記録を停止                         |
| Saved               | Saved                                     | 已保存                           | 保存しました                               |

Sample data for the popup: today 3h 12m; github.com 1h 24m, localhost:3000
48m, developer.mozilla.org 31m, stackoverflow.com 17m, docs.google.com 12m;
active tab github.com, project "api".

---

## 6. Deliverables

1. `popup.html` with every popup state from 4.1 and 4.2 laid out side by side
   on one page, each in a 320px frame, light theme row above dark theme row.
2. `options.html`, light and dark.
3. `tokens.css`: the tokens from section 2 as custom properties on `:root`,
   with the dark values under `@media (prefers-color-scheme: dark)`, plus the
   type, radius and control rules. Both HTML files use only this stylesheet
   and their own small `<style>` block.
4. `icon.svg` set: default and not-recording, at 16, 32, 48 and 128px.

Technical rules for the HTML and CSS:

- No framework, no Tailwind, no build step. Semantic HTML (`button`, `label`,
  `fieldset`, `ul`), modern CSS (custom properties, nesting, `:has()`,
  `light-dark()` is fine). Chrome only, so no prefixes or fallbacks.
- Every colour comes from a token. No hard-coded hex outside `tokens.css`.
- Spacing on a 4px grid. Popup padding 16px; gaps 8, 12 or 16px.
- Text contrast at least 4.5:1, non-text marks at least 3:1, in both themes.
- Mark the strings that will be translated with a `data-i18n` attribute named
  after the keys in section 5.
