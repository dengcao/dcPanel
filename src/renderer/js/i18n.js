/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 界面文案：中英双语。页面里所有可见文字都通过 t('key') 取，
 * 语言由面板配置 dcPanel.json 的 lang 字段决定（留空则按系统语言）。
 */

(function () {
  'use strict';

  const DICT = { zh: {}, en: {} };

  /** 注册一批文案。entries 形如 { 'nav.sites': '网站' }，同时给出中英文 */
  function add(zh, en) {
    Object.assign(DICT.zh, zh);
    Object.assign(DICT.en, en);
  }

  let lang = 'zh';

  function setLang(l) {
    lang = DICT[l] ? l : 'zh';
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  }

  function getLang() { return lang; }

  /** 未配置时按系统语言挑一个，英文系统用英文，其余一律中文 */
  function detect() {
    const nav = (navigator.language || 'zh').toLowerCase();
    return nav.startsWith('zh') ? 'zh' : 'en';
  }

  /** 取文案；英文缺失时回退中文，再缺失就原样返回 key */
  function t(key, vars) {
    let s = DICT[lang][key];
    if (s === undefined) s = DICT.zh[key];
    if (s === undefined) return key;
    if (vars) {
      for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(String(vars[k]));
    }
    return s;
  }

  /** 把带 data-i18n / data-i18n-title 的静态节点刷成当前语言 */
  function apply(root) {
    for (const el of root.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
    for (const el of root.querySelectorAll('[data-i18n-title]')) el.title = t(el.dataset.i18nTitle);
  }

  window.I18N = { t, setLang, getLang, detect, apply, add, DICT };
  window.t = t;
})();
