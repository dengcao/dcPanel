/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 界面通用工具：元素构造、提示、弹窗、格式化。
 */

(function () {
  'use strict';

  const { t } = window.I18N;

  window.I18N.add({
    'ui.close': '关闭',
    'ui.confirm': '请确认',
    'ui.ok': '确定',
    'ui.cancel': '取消',
    'ui.noData': '暂无数据',
    'ui.noResponse': '主进程无响应',
    'ui.unknownError': '未知错误',
    'ui.sec': '{n} 秒',
    'ui.min': '{n} 分',
    'ui.hour': '{n} 小时',
    'ui.day': '{n} 天',
  }, {
    'ui.close': 'Close',
    'ui.confirm': 'Please confirm',
    'ui.ok': 'OK',
    'ui.cancel': 'Cancel',
    'ui.noData': 'No data',
    'ui.noResponse': 'No response from the main process',
    'ui.unknownError': 'Unknown error',
    'ui.sec': '{n} s',
    'ui.min': '{n} min',
    'ui.hour': '{n} h',
    'ui.day': '{n} d',
  });

  /** 创建元素。attrs 支持 class / style / dataset / on* 事件 / 其它属性 */
  function h(tag, attrs, children) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === null || v === undefined || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'dataset') Object.assign(el.dataset, v);
        else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k === 'value') el.value = v;
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      }
    }
    append(el, children);
    return el;
  }

  function append(el, children) {
    if (children === null || children === undefined) return;
    if (Array.isArray(children)) { children.forEach((c) => append(el, c)); return; }
    if (children instanceof Node) { el.appendChild(children); return; }
    el.appendChild(document.createTextNode(String(children)));
  }

  function clear(el) {
    while (el.firstChild) el.removeChild(el.firstChild);
    return el;
  }

  /** 把主进程返回的 {ok,data,error} 解包；失败抛错，便于页面统一 try/catch */
  function unwrap(res) {
    if (!res) throw new Error(t('ui.noResponse'));
    if (res.ok === false) throw new Error(res.error || t('ui.unknownError'));
    return res.data;
  }

  /** 调用主进程并直接返回数据 */
  async function call(fn, ...args) {
    return unwrap(await fn(...args));
  }

  function toast(msg, type = 'info', ms = 2600) {
    const root = document.getElementById('toast-root');
    const el = h('div', { class: `toast ${type}` }, msg);
    root.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .25s'; }, ms);
    setTimeout(() => el.remove(), ms + 260);
  }

  function ok(msg) { toast(msg, 'ok'); }
  function err(e) { toast(e && e.message ? e.message : String(e), 'err', 5200); }

  const modalStack = [];

  /** 弹出模态框。返回 { el, body, close } */
  function modal({ title, body, foot, wide = false, onClose }) {
    const root = document.getElementById('modal-root');
    const bodyEl = h('div', { class: 'modal-body' });
    const footEl = h('div', { class: 'modal-foot' });
    const closeBtn = h('span', { class: 'modal-close', title: t('ui.close') }, '×');

    const box = h('div', { class: `modal${wide ? ' wide' : ''}` }, [
      h('div', { class: 'modal-head' }, [h('span', null, title || ''), closeBtn]),
      bodyEl,
      footEl,
    ]);

    let closed = false;
    function close() {
      if (closed) return;
      closed = true;
      const i = modalStack.indexOf(entry);
      if (i >= 0) modalStack.splice(i, 1);
      box.remove();
      if (!modalStack.length) root.hidden = true;
      if (onClose) onClose();
    }

    closeBtn.addEventListener('click', close);
    box.addEventListener('click', (e) => e.stopPropagation());

    append(bodyEl, body);
    if (foot) append(footEl, foot); else footEl.style.display = 'none';

    root.appendChild(box);
    root.hidden = false;
    const entry = { box, close };
    modalStack.push(entry);

    return { el: box, body: bodyEl, foot: footEl, close };
  }

  // 点击遮罩关闭最上层弹窗；只注册一次，避免每次开弹窗叠加监听
  document.addEventListener('click', (e) => {
    const root = document.getElementById('modal-root');
    if (!root || root.hidden || e.target !== root) return;
    const top = modalStack[modalStack.length - 1];
    if (top) top.close();
  });

  /** 确认框，返回 Promise<boolean> */
  function confirmDialog(message, { okText, danger = false } = {}) {
    return new Promise((resolve) => {
      let done = false;
      const m = modal({
        title: t('ui.confirm'),
        body: h('div', { style: { whiteSpace: 'pre-wrap' } }, message),
        foot: [
          h('button', { class: 'btn', onClick: () => { done = true; m.close(); resolve(false); } }, t('ui.cancel')),
          h('button', { class: `btn ${danger ? 'btn-danger' : 'btn-primary'}`, onClick: () => { done = true; m.close(); resolve(true); } }, okText || t('ui.ok')),
        ],
        onClose: () => { if (!done) resolve(false); },
      });
    });
  }

  /** 按钮点击期间禁用并显示加载态，避免重复提交 */
  function busy(btn, fn) {
    return async (...args) => {
      if (btn.disabled) return;
      const text = btn.textContent;
      btn.disabled = true;
      clear(btn);
      btn.appendChild(h('span', { class: 'spinner' }));
      try {
        await fn(...args);
      } catch (e) {
        err(e);
      } finally {
        btn.disabled = false;
        clear(btn);
        btn.textContent = text;
      }
    };
  }

  function fmtBytes(n) {
    const v = Number(n) || 0;
    if (v < 1024) return v + ' B';
    if (v < 1048576) return (v / 1024).toFixed(1) + ' KB';
    if (v < 1073741824) return (v / 1048576).toFixed(1) + ' MB';
    return (v / 1073741824).toFixed(2) + ' GB';
  }

  function fmtTime(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    const p = (x) => String(x).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  }

  function fmtUptime(ts) {
    if (!ts) return '—';
    const s = Math.floor((Date.now() - ts) / 1000);
    if (s < 60) return t('ui.sec', { n: s });
    if (s < 3600) return t('ui.min', { n: Math.floor(s / 60) });
    if (s < 86400) return t('ui.hour', { n: Math.floor(s / 3600) });
    return t('ui.day', { n: Math.floor(s / 86400) });
  }

  /** 空状态占位 */
  function empty(text) {
    return h('div', { class: 'table-empty' }, text);
  }

  /** 构造表格。columns: [{ title, key, render, width, align }] */
  function table(columns, rows, emptyText) {
    if (!rows || !rows.length) return h('div', { class: 'card-body' }, empty(emptyText || t('ui.noData')));
    const thead = h('thead', null, h('tr', null, columns.map((c) => h('th', { style: c.width ? { width: c.width } : null }, c.title))));
    const tbody = h('tbody', null, rows.map((row) => h('tr', null, columns.map((c) => {
      const td = h('td', { class: c.align === 'right' ? 'actions' : null });
      const v = c.render ? c.render(row) : row[c.key];
      if (v instanceof Node || Array.isArray(v)) append(td, v);
      else td.textContent = v === undefined || v === null ? '—' : String(v);
      return td;
    }))));
    return h('table', null, [thead, tbody]);
  }

  /** 表单行 */
  function field(label, control, help, required) {
    return h('div', { class: 'form-row' }, [
      h('label', { class: 'form-label' }, [label, required ? h('span', { class: 'req' }, '*') : null]),
      control,
      help ? h('div', { class: 'form-help' }, help) : null,
    ]);
  }

  function input(attrs = {}) { return h('input', { class: 'input', ...attrs }); }
  function select(options, attrs = {}) {
    const el = h('select', { class: 'select', ...attrs });
    for (const o of options) {
      const opt = h('option', { value: o.value }, o.label);
      if (o.disabled) opt.disabled = true;
      if (o.selected) opt.selected = true;
      el.appendChild(opt);
    }
    // 选项是后追加的，value 必须在追加之后设置，否则会被第一项覆盖
    if (attrs && attrs.value !== undefined) el.value = attrs.value;
    return el;
  }
  function textarea(attrs = {}) { return h('textarea', { class: 'textarea', ...attrs }); }

  window.UI = { h, append, clear, unwrap, call, toast, ok, err, modal, confirmDialog, busy, fmtBytes, fmtTime, fmtUptime, empty, table, field, input, select, textarea };
})();
