const params = new URLSearchParams(location.search);
const lang = params.get('lang') || 'en';
const shot = params.get('shot') || '1';

const COPY = {
  1: {
    en: ['See where your time in the browser goes', ['Only the domain is recorded, never the page.', 'Nothing is recorded while you are away.', "Today's time on this site, at a glance."]],
    zh_CN: ['看清浏览器里的\n时间花在了哪里', ['只记录网站域名，不记录页面内容', '离开电脑时不做记录', '一眼看到今天在这个网站上的时间']],
    ja: ['ブラウザで過ごす時間の\n行き先を見える化', ['記録するのはサイトのドメインだけ', 'パソコンから離れている間は記録しません', '今日このサイトで過ごした時間をひと目で']],
  },
  2: {
    en: ['You decide which sites count', ['Ignore any site, or record only the ones you list.', 'In English, 中文 or 日本語.', 'Your settings follow you to every Chrome you sign in to.']],
    zh_CN: ['记录哪些网站，\n由你决定', ['忽略任意网站，或只记录你列出的网站', '支持中文、English、日本語', '设置随 Chrome 账户同步到每台设备']],
    ja: ['記録するサイトは\n自分で決める', ['任意のサイトを除外、またはリストのサイトだけを記録', '日本語・English・中文に対応', '設定は Chrome アカウントで各デバイスに同期']],
  },
};

document.documentElement.lang = lang.replace('_', '-');
const [headline, points] = COPY[shot][lang];
document.getElementById('headline').textContent = headline;
document.getElementById('points').replaceChildren(
  ...points.map((p) => Object.assign(document.createElement('li'), { textContent: p })),
);

const page = document.getElementById('page');
const frame = document.createElement('iframe');

if (shot === '1') {
  document.getElementById('address').textContent = 'github.com';
  const ghost = document.createElement('div');
  ghost.className = 'ghost';
  for (const w of [38, 92, 84, 88, 60, 0, 90, 76, 86, 54]) {
    const b = document.createElement('b');
    b.style.width = `${w}%`;
    if (!w) b.style.visibility = 'hidden';
    ghost.append(b);
  }
  page.append(ghost);
  frame.className = 'popup';
  frame.src = `/popup.html?lang=${lang}`;
  frame.style.width = '320px';
  frame.style.height = '200px';
  frame.style.transform = 'scale(1.55)';
  frame.addEventListener('load', () => {
    // As tall as the popup's content, as Chrome sizes it.
    setTimeout(() => {
      const body = frame.contentDocument.body;
      const bottom = Math.max(...[...body.children].filter((c) => !c.hidden && c.offsetParent).map((c) => c.getBoundingClientRect().bottom));
      frame.style.height = `${Math.ceil(bottom + parseFloat(getComputedStyle(body).paddingBottom))}px`;
    }, 400);
  });
} else {
  document.getElementById('address').textContent = 'Tokitoki';
  frame.className = 'tab';
  frame.src = `/options.html?lang=${lang}`;
  const scale = 0.76;
  frame.style.width = `${Math.round(page.clientWidth / scale)}px`;
  frame.style.height = `${Math.round(page.clientHeight / scale)}px`;
  frame.style.transform = `scale(${scale})`;
}
page.append(frame);
