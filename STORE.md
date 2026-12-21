# Chrome Web Store

What the store listing and the review ask for, kept here so each release
says the same thing as the code. Update it whenever a permission or what is
sent changes.

## Releasing

The server comes first: the extension signs in through `/oauth/authorize`
and `/oauth/token` on tokitoki.dev (tokitoki-nextjs, `app/oauth/`), which
need the `client_oauth_codes` migration.

1. Bump `version` in `package.json` (and `package-lock.json`); the manifest
   takes it from there. The first release is 0.0.1. Commit it to main.
2. Tag that commit and push the tag:
   `git tag v0.0.1 && git push origin v0.0.1`. The Release workflow
   (`.github/workflows/release.yml`) checks that the tag names the version in
   `package.json`, runs the checks and tests, and publishes a GitHub release
   with `tokitoki-chrome-<version>-chrome.zip` attached and notes made from
   the commits since the last tag.
3. Upload that zip to the store. First release only: upload it as a new item in the
   [Developer Dashboard](https://chrome.google.com/webstore/devconsole) and
   note the item's id. Add it to `BROWSER_EXTENSION_IDS` on the server and
   deploy: in production the server lets only the extensions named there sign
   in, so the store build cannot sign in until its id is listed.
4. Fill in the listing and the privacy tab from the sections below, then
   submit for review.

## Listing

**Category**: Productivity (Workflow & planning tools).

**Homepage URL**: https://tokitoki.dev. **Support URL**:
https://github.com/tokitoki-dev/tokitoki-chrome/issues.

**Single purpose**: records how long each website is in front while the
person is at the computer, and sends it to their Tokitoki account.

### Title and summary

The store takes both from the manifest, so they live in
`public/_locales/<language>/messages.json`, not in the dashboard:
`extName` is the title (75 characters at most) and `extDescription` the
summary under it (132 at most). They carry the words people search for
(website time tracker, 网站时间追踪, サイト滞在時間トラッカー) once each; the
store treats a word repeated more than five times across the listing as spam.

### Description

Must not repeat the summary, and must not promise what the dashboard does not
show yet (time per site is stored, not yet drawn).

en:

> Tokitoki is a time tracker for developers. This extension adds your browser
> to it: every minute you are at the computer, it notes which website is in
> front and sends that to your Tokitoki account, beside your coding time and
> your other apps. Together they show where your screen time goes, which is
> where productivity starts.
>
> - Privacy first: only the site's domain is recorded (github.com), never the
>   page address, its title or anything on it.
> - Nothing is recorded while you are away from the computer, while another
>   application is in front, or while you are signed out.
> - Ignore any site, or track only the sites you list. The popup's switch does
>   it for the site you are on.
> - The popup shows today's time on the current site.
> - In English, 中文 or 日本語; it follows your browser unless you pick one.
>
> A Tokitoki account is needed: sign in from the popup or the settings.
>
> Tokitoki for Chrome is open source (Apache-2.0):
> https://github.com/tokitoki-dev/tokitoki-chrome

zh_CN:

> Tokitoki 是面向开发者的时间追踪工具。这个扩展把浏览器也纳入进来：你在电脑前的每一分钟，
> 它都会记下当前位于最前面的网站，并发送到你的 Tokitoki 账户，和编程时间、其他应用的时间放在一起，
> 让你看清屏幕时间究竟花在了哪里，提高效率从这里开始。
>
> - 隐私优先：只记录网站的域名（如 github.com），不记录页面地址、标题或页面内容。
> - 你离开电脑、切到其他应用或未登录时，不做任何记录。
> - 可以忽略任意网站，或只记录你列出的网站；弹窗里的开关可以直接处理当前网站。
> - 弹窗会显示今天在当前网站上花的时间。
> - 支持中文、English、日本語；默认跟随浏览器语言，也可以在设置页中切换。
>
> 需要一个 Tokitoki 账户：在弹窗或设置页中登录即可。
>
> Tokitoki for Chrome 是开源项目（Apache-2.0）：
> https://github.com/tokitoki-dev/tokitoki-chrome

ja:

> Tokitoki は開発者向けの時間計測ツールです。この拡張機能はブラウザもその対象にします。
> パソコンの前にいる間、1 分ごとに最前面のサイトを記録して Tokitoki アカウントに送り、
> コーディング時間や他のアプリの時間と一緒に表示します。スクリーンタイムの使い道が分かれば、
> 作業効率の見直しにつながります。
>
> - プライバシー重視：記録するのはサイトのドメイン（github.com など）だけで、ページのアドレス、タイトル、内容は記録しません。
> - パソコンから離れているとき、他のアプリが前面にあるとき、サインインしていないときは何も記録しません。
> - 任意のサイトを記録から外したり、リストにあるサイトだけを記録したりできます。ポップアップのスイッチで今のサイトをすぐに切り替えられます。
> - ポップアップに今日このサイトで過ごした時間を表示します。
> - 日本語・English・中文に対応。ブラウザの言語に合わせて表示し、設定ページで切り替えもできます。
>
> Tokitoki アカウントが必要です。ポップアップか設定ページからサインインしてください。
>
> Tokitoki for Chrome はオープンソースです（Apache-2.0）：
> https://github.com/tokitoki-dev/tokitoki-chrome

### Images

- Icon: `public/icon/128.png`.
- Screenshots, 1280×800, one set per language: the popup on a site, and the
  settings page signed in. Small promo tile, 440×280, per language. All in
  `store/`, made from the real pages of a production build with the chrome.*
  API stubbed: `sh store/shoot.sh` makes them again after the pages change.

## Privacy tab

### Permission justifications

- **tabs**: reads the address of the active tab, to know which site is in front each minute.
- **idle**: whether the person is at the computer; nothing is recorded while they are away or the screen is locked.
- **alarms**: the timers that take a sample twice a minute and send the finished minutes every two minutes.
- **storage**: the settings (including the language), the sign-in, and the last seven days of minutes on this device.
- **favicon**: shows the current site's icon in the popup, from Chrome's own cache.
- **activeTab, scripting**: when the person opens the popup, reads that one tab's declared theme colour and icons to draw the site in its own colour. Nothing is read from any other tab, and nothing read is sent anywhere.
- **Host permission (https://tokitoki.dev/\*)**: the person's Tokitoki account: signing in, and sending the recorded minutes.
- **Remote code**: none. Everything the extension runs is in the package.

### Data usage

Collected, and sent to tokitoki.dev only:

- **Web history**: the domain of the site in front, for each minute the person is at the computer, with the time. Not the page address, title or content.
- **Authentication information**: the Tokitoki API key the sign-in returns, kept in Chrome's synced storage so the person's other devices are signed in too.

Also sent with each upload, to tell this browser apart on the person's device list: the browser's name, version and operating system, and a random id made on install.

Certify all three: not sold to third parties; not used or transferred for purposes unrelated to the single purpose; not used or transferred to determine creditworthiness or for lending.

### Privacy policy

https://github.com/tokitoki-dev/tokitoki-chrome/blob/main/PRIVACY.md, which
the settings page links to as well. It and the sections above must say the
same thing; change them together.
