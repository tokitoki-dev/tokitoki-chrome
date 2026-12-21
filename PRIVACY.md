# Tokitoki for Chrome: Privacy Policy

Last updated: 2026-12-21

[English](#english) · [简体中文](#简体中文) · [日本語](#日本語)

## English

This policy covers the Tokitoki browser extension for Chrome and other
Chromium browsers. Your Tokitoki account itself is covered by the
[Tokitoki Privacy Policy](https://tokitoki.dev/privacy); this page says what
the extension adds to it. The extension is open source: everything it does is
in [its code](https://github.com/tokitoki-dev/tokitoki-chrome).

### What the extension records

While you are signed in, twice a minute it checks which tab is in front. If
you are at the computer (not idle, screen not locked), Chrome is the
application in front, and the site is one you record, it notes that minute
against the site's **domain**, such as `github.com`.

It does not record the page's full address, its title, anything you type, or
anything on the page. It records nothing while you are signed out.

### What is sent, and where

Every two minutes, the finished minutes are sent to your Tokitoki account at
`tokitoki.dev`, and nowhere else. Each minute carries:

- the domain and the time, with your time zone;
- the browser's name and version and the operating system (for example
  "Google Chrome 143, macOS");
- the extension's version;
- a random identifier made when the extension is installed, so your account
  can tell this browser apart from your other devices. It is not derived from
  your hardware or your Google account.

The server also receives the request's IP address, which it handles as the
Tokitoki Privacy Policy describes.

### What stays in your browser

- **Your settings and your sign-in**: the sites you ignore or record, your
  language, your Tokitoki API key, and the email or username of the account it
  belongs to. They are kept in Chrome's synced storage, so if you use Chrome
  Sync they reach your other signed-in browsers through Google.
- **The last seven days of minutes**, kept on this device only and deleted
  after that.
- **A site's colour and icon**: when you open the popup, the extension reads
  the current page's declared theme colour and icons to draw the site, and
  caches them for up to 200 sites. These never leave your browser.

The extension has no analytics, no advertising and no third-party services,
and runs no code that is not part of its package.

### Signing in

Signing in opens `tokitoki.dev` in a tab. When you allow the extension, the
site hands it your Tokitoki API key, the same key the Tokitoki command-line
tool and editor plugins use, along with your email and username to show in
the settings.

### Your choices

- Turn recording off for a site with the switch in the popup, keep any site
  out with the ignore list, or record only the sites you list.
- Sign out in the settings: nothing more is recorded or sent from this
  browser.
- Remove the extension: Chrome deletes what it kept on this device.
- Data already sent is part of your Tokitoki account: delete it in the
  dashboard, or email support@tokitoki.dev to have it deleted.

### Contact

support@tokitoki.dev. Changes to this policy are published in this file; its
history is in the repository.

## 简体中文

本政策适用于 Chrome 及其他 Chromium 浏览器上的 Tokitoki 浏览器扩展。你的 Tokitoki
账户本身适用 [Tokitoki 隐私政策](https://tokitoki.dev/privacy)，本文说明扩展在此之外
涉及的内容。扩展是开源的，它做的每一件事都可以在[源代码](https://github.com/tokitoki-dev/tokitoki-chrome)里查到。

### 扩展记录什么

登录后，扩展每分钟检查两次位于最前面的标签页。如果你在电脑前（没有闲置、没有锁屏）、
Chrome 是当前位于前台的应用，并且这个网站在你的记录范围内，它会把这一分钟记在该网站的
**域名**下，例如 `github.com`。

它不记录页面的完整地址、标题、你输入的任何内容或页面上的任何内容。未登录时不做任何记录。

### 发送什么，发送到哪里

已经结束的分钟每两分钟发送一次，只发送到你在 `tokitoki.dev` 上的 Tokitoki 账户，不发往其他任何地方。每一分钟包含：

- 域名和时间，以及你的时区；
- 浏览器名称、版本和操作系统（例如「Google Chrome 143，macOS」）；
- 扩展的版本；
- 安装时生成的一个随机标识，用来让你的账户区分这个浏览器和你的其他设备。它不来自你的硬件或 Google 账户。

服务器还会收到请求的 IP 地址，按 Tokitoki 隐私政策处理。

### 留在浏览器里的数据

- **设置和登录信息**：你忽略或记录的网站、语言、Tokitoki API key，以及该 key 所属账户的邮箱或用户名。它们存放在 Chrome 的同步存储中；如果你开启了 Chrome 同步，会经由 Google 同步到你登录的其他浏览器。
- **最近七天的记录**：只保存在本机，超过七天自动删除。
- **网站的颜色和图标**：打开弹窗时，扩展会读取当前页面声明的主题色和图标来显示这个网站，最多缓存 200 个网站。这些数据不会离开你的浏览器。

扩展不使用任何统计、广告或第三方服务，也不运行安装包以外的代码。

### 登录

登录时会在新标签页打开 `tokitoki.dev`。你同意授权后，网站会把你的 Tokitoki API key 交给扩展（与 Tokitoki 命令行工具和编辑器插件使用的是同一个 key），同时提供你的邮箱和用户名，用于在设置页中显示。

### 你可以做的选择

- 用弹窗里的开关停止记录某个网站，用忽略名单排除任意网站，或只记录你列出的网站。
- 在设置页退出登录：这个浏览器不再记录或发送任何数据。
- 移除扩展：Chrome 会删除它保存在本机的数据。
- 已经发送的数据属于你的 Tokitoki 账户：可以在仪表盘中删除，或发邮件到 support@tokitoki.dev 申请删除。

### 联系方式

support@tokitoki.dev。本政策的变更会发布在这个文件中，修改历史可以在仓库里查看。

## 日本語

本ポリシーは、Chrome およびその他の Chromium ブラウザ向け Tokitoki 拡張機能に適用されます。
Tokitoki アカウント自体には [Tokitoki プライバシーポリシー](https://tokitoki.dev/privacy) が適用され、
このページでは拡張機能が追加で扱う内容を説明します。拡張機能はオープンソースで、その動作はすべて
[ソースコード](https://github.com/tokitoki-dev/tokitoki-chrome)で確認できます。

### 記録する内容

サインインしている間、拡張機能は 1 分に 2 回、最前面のタブを確認します。パソコンの前にいて
（アイドル状態でも画面ロック中でもなく）、Chrome が最前面のアプリで、そのサイトが記録対象であれば、
その 1 分をサイトの**ドメイン**（例：`github.com`）に記録します。

ページの完全なアドレス、タイトル、入力内容、ページの内容は記録しません。サインインしていない間は何も記録しません。

### 送信する内容と送信先

終わった分は 2 分ごとに `tokitoki.dev` 上のあなたの Tokitoki アカウントにだけ送信されます。1 分ごとに次の情報が含まれます。

- ドメインと時刻、タイムゾーン
- ブラウザの名前とバージョン、OS（例：「Google Chrome 143、macOS」）
- 拡張機能のバージョン
- インストール時に作られるランダムな識別子。アカウント上でこのブラウザを他のデバイスと区別するためのもので、ハードウェアや Google アカウントから作られるものではありません。

サーバーはリクエストの IP アドレスも受け取り、Tokitoki プライバシーポリシーに従って扱います。

### ブラウザ内に残るデータ

- **設定とサインイン情報**：除外または記録するサイト、言語、Tokitoki API キー、そのキーのアカウントのメールアドレスまたはユーザー名。Chrome の同期ストレージに保存され、Chrome 同期を使っている場合は Google を通じてサインイン中の他のブラウザにも同期されます。
- **直近 7 日分の記録**：このデバイスにのみ保存され、7 日を過ぎると削除されます。
- **サイトの色とアイコン**：ポップアップを開いたとき、現在のページが宣言しているテーマカラーとアイコンを読み取ってサイトを表示し、最大 200 サイト分をキャッシュします。これらがブラウザの外に出ることはありません。

拡張機能は解析、広告、第三者のサービスを一切使わず、パッケージに含まれないコードも実行しません。

### サインイン

サインインすると新しいタブで `tokitoki.dev` が開きます。拡張機能を許可すると、サイトから Tokitoki の API キー（Tokitoki のコマンドラインツールやエディタプラグインと同じキー）と、設定ページに表示するメールアドレスとユーザー名が拡張機能に渡されます。

### 選べること

- ポップアップのスイッチでサイトの記録を止める、除外リストで任意のサイトを外す、またはリストにあるサイトだけを記録する。
- 設定ページでサインアウトする：このブラウザからはそれ以上記録も送信もされません。
- 拡張機能を削除する：このデバイスに保存されていたデータは Chrome によって削除されます。
- 送信済みのデータは Tokitoki アカウントの一部です。ダッシュボードで削除するか、support@tokitoki.dev に削除を依頼してください。

### お問い合わせ

support@tokitoki.dev。本ポリシーの変更はこのファイルで公開され、変更履歴はリポジトリで確認できます。
