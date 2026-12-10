/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 面板入口：语言初始化、左侧导航切换页面、顶部服务状态、常驻刷新。
 * 各页面模块挂在 window.DCPages 上，由这里统一调度。
 */

(function () {
  'use strict';

  const { h, clear, call, err, modal, toast } = window.UI;
  const { t } = window.I18N;
  const api = window.dcpanel;

  window.I18N.add({
    'nav.dashboard': '首页',
    'nav.sites': '网站',
    'nav.database': '数据库',
    'nav.certs': '证书',
    'nav.env': '环境',
    'nav.services': '服务',
    'nav.conf': '配置',
    'nav.settings': '设置',
    'page.dashboard': '首页',
    'page.sites': '网站',
    'page.database': '数据库',
    'page.certs': '证书',
    'page.env': '环境',
    'page.services': '服务',
    'page.conf': '配置',
    'page.settings': '设置',
    'foot.home': '官网',
    'btn.refresh': '刷新',
    'btn.refreshTitle': '刷新当前页',
    'btn.langTitle': '切换界面语言 / Switch language',
    'btn.langNext': 'EN',
    'app.pageMissing': '页面不存在：{name}',
    'app.pageFailed': '页面加载失败：{msg}',
    'app.running': '运行中',
    'app.stopped': '已停止',
    'app.aboutTitle': '关于 dcPanel',
    'app.aboutLine': 'dcPanel v1.0.0 — Windows 一体化 Web 环境栈',
    'app.aboutDesc': '绿色免安装、离线可用、无需登录。全部组件均来自各项目官方站点。',
    'app.homepage': '官方网站',
    'app.repos': '代码仓库',
    'app.openHome': '打开官网',
    'app.ok': '确定',
    'app.langSaved': '界面语言已切换为 English',
  }, {
    'nav.dashboard': 'Dashboard',
    'nav.sites': 'Sites',
    'nav.database': 'Database',
    'nav.certs': 'Certificates',
    'nav.env': 'Environment',
    'nav.services': 'Services',
    'nav.conf': 'Config',
    'nav.settings': 'Settings',
    'page.dashboard': 'Dashboard',
    'page.sites': 'Sites',
    'page.database': 'Database',
    'page.certs': 'Certificates',
    'page.env': 'Environment',
    'page.services': 'Services',
    'page.conf': 'Config',
    'page.settings': 'Settings',
    'foot.home': 'Website',
    'btn.refresh': 'Refresh',
    'btn.refreshTitle': 'Refresh this page',
    'btn.langTitle': 'Switch language / 切换界面语言',
    'btn.langNext': '中文',
    'app.pageMissing': 'Page not found: {name}',
    'app.pageFailed': 'Failed to load the page: {msg}',
    'app.running': 'Running',
    'app.stopped': 'Stopped',
    'app.aboutTitle': 'About dcPanel',
    'app.aboutLine': 'dcPanel v1.0.0 — All-in-one web environment stack for Windows',
    'app.aboutDesc': 'Portable, works offline, no login required. Every component comes from its official upstream.',
    'app.homepage': 'Official website',
    'app.repos': 'Repositories',
    'app.openHome': 'Open website',
    'app.ok': 'OK',
    'app.langSaved': 'Interface language switched to English',
  });

  const pages = window.DCPages || {};
  let current = null;
  let currentEl = null;
  let currentLang = 'zh';

  const nav = document.getElementById('nav');
  const content = document.getElementById('content');
  const titleEl = document.getElementById('page-title');
  const footRoot = document.getElementById('foot-root');
  const langBtn = document.getElementById('btn-lang');

  async function render(name) {
    const page = pages[name];
    if (!page) { err(t('app.pageMissing', { name })); return; }

    current = name;
    for (const a of nav.querySelectorAll('.nav-item')) a.classList.toggle('active', a.dataset.page === name);
    titleEl.textContent = page.title || name;

    clear(content);
    const host = h('div');
    content.appendChild(host);
    currentEl = host;

    try {
      await page.render(host, { refresh: () => render(name) });
    } catch (e) {
      clear(host);
      host.appendChild(h('div', { class: 'alert alert-err' }, t('app.pageFailed', { msg: e.message })));
      console.error(e);
    }
    content.scrollTop = 0;
  }

  function showAbout() {
    modal({
      title: t('app.aboutTitle'),
      body: h('div', null, [
        h('p', { style: { margin: '0 0 8px' } }, [h('strong', null, t('app.aboutLine'))]),
        h('p', { class: 'sub', style: { margin: '0 0 12px' } }, t('app.aboutDesc')),
        h('div', { class: 'form-row' }, [
          h('div', { class: 'form-label' }, t('app.homepage')),
          h('div', { class: 'mono' }, 'http://d.5300.cn/dcPanel'),
        ]),
        h('div', { class: 'form-row' }, [
          h('div', { class: 'form-label' }, t('app.repos')),
          h('div', { class: 'mono' }, 'https://github.com/dengcao/dcPanel'),
          h('div', { class: 'mono' }, 'https://gitee.com/dengzhenhua/dcPanel'),
        ]),
      ]),
      foot: [
        h('button', {
          class: 'btn',
          onClick: () => api.app.openExternal('http://d.5300.cn/dcPanel'),
        }, t('app.openHome')),
        h('button', {
          class: 'btn btn-primary',
          onClick: () => { document.getElementById('modal-root').hidden = true; clear(document.getElementById('modal-root')); },
        }, t('app.ok')),
      ],
    });
  }

  /** 顶部状态条与侧栏根目录 */
  async function refreshChrome() {
    try {
      const ov = await call(api.services.overview);
      setChip('chip-nginx', 'Nginx', ov.nginx.running, ov.nginx.version);
      setChip('chip-mysql', 'MySQL', ov.mysql.running, ov.mysql.version);
      setChip('chip-mariadb', 'MariaDB', ov.mariadb.running, ov.mariadb.version);
      setChip('chip-redis', 'Redis', ov.redis.running, ov.redis.version);
    } catch { /* 状态条刷新失败不影响主流程 */ }

    if (footRoot.textContent === '—') {
      try {
        const info = await call(api.app.info);
        footRoot.textContent = info.root;
      } catch { /* 忽略 */ }
    }
  }

  function setChip(id, label, running, version) {
    const el = document.getElementById(id);
    el.className = 'status-chip ' + (running ? 'on' : 'off');
    el.textContent = `${label}${version ? ' ' + version : ''} · ${running ? t('app.running') : t('app.stopped')}`;
  }

  /** 切换语言：写回配置后整页重载，避免各页面残留旧文案 */
  async function switchLang(next) {
    if (next === currentLang) return;
    await call(api.settings.update, { lang: next });
    location.reload();
  }

  nav.addEventListener('click', (e) => {
    const item = e.target.closest('.nav-item');
    if (item) render(item.dataset.page);
  });

  document.getElementById('btn-refresh').addEventListener('click', () => {
    if (current) render(current);
    refreshChrome();
  });

  langBtn.addEventListener('click', () => switchLang(currentLang === 'zh' ? 'en' : 'zh'));

  for (const a of document.querySelectorAll('[data-ext]')) {
    a.addEventListener('click', (e) => {
      e.preventDefault();
      api.app.openExternal(a.dataset.ext);
    });
  }

  api.app.onAbout(showAbout);

  // 主进程自检与定时任务（运行库修复、证书续期）的结果
  api.app.onNotice((p) => {
    if (!p || !p.message) return;
    toast(p.message, p.kind === 'certs' ? 'err' : 'info', 8000);
  });

  // 服务状态每 5 秒刷新一次，页面本身不自动重绘以免打断输入
  setInterval(refreshChrome, 5000);

  (async function boot() {
    let resolved = window.I18N.detect();
    try {
      const r = await call(api.app.lang);
      if (r && r.resolved) resolved = r.resolved;
    } catch { /* 主进程不可用时退回系统语言 */ }

    currentLang = resolved;
    window.I18N.setLang(resolved);
    window.I18N.apply(document);
    langBtn.textContent = t('btn.langNext');
    document.title = 'dcPanel v1.0.0';

    refreshChrome();
    render('dashboard');
  })();
})();
