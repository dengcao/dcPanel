/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 配置页：在线编辑 Nginx / PHP / MySQL / MariaDB / Redis 及站点 vhost
 * 的配置文件，保存前自动备份为 .bak，并提示需要执行的重载动作。
 */

(function () {
  'use strict';

  const { h, clear, call, ok, err, busy, confirmDialog, textarea } = window.UI;
  const { t } = window.I18N;
  const api = window.dcpanel;
  window.DCPages = window.DCPages || {};

  window.I18N.add({
    'conf.placeholder': '选择左侧配置文件开始编辑',
    'conf.save': '保存',
    'conf.saved': '已保存（上一版本已备份为 .bak）',
    'conf.restore': '还原备份',
    'conf.restoreConfirm': '将用最近一次备份（.bak）覆盖当前文件，确定继续？',
    'conf.restored': '已还原',
    'conf.openDir': '打开所在目录',
    'conf.notGenerated': '该文件尚未生成，保存后即创建。',
    'conf.hintText': '配置已变更，需要执行以下动作才会生效：',
    'conf.hintDone': '已执行：{label}',
    'conf.notGeneratedTag': '未生成',
  }, {
    'conf.placeholder': 'Pick a configuration file on the left to start editing',
    'conf.save': 'Save',
    'conf.saved': 'Saved (the previous version was backed up as .bak)',
    'conf.restore': 'Restore backup',
    'conf.restoreConfirm': 'The latest backup (.bak) will overwrite the current file. Continue?',
    'conf.restored': 'Restored',
    'conf.openDir': 'Open folder',
    'conf.notGenerated': 'This file has not been generated yet, saving creates it.',
    'conf.hintText': 'The configuration changed, run the following action to apply it:',
    'conf.hintDone': 'Done: {label}',
    'conf.notGeneratedTag': 'Missing',
  });

  let selected = null;

  async function render(host, ctx) {
    const items = await call(api.conf.list);
    if (!selected || !items.some((i) => i.key === selected)) {
      selected = items.length ? items[0].key : null;
    }

    const editor = textarea({ spellcheck: 'false', placeholder: t('conf.placeholder') });
    editor.style.height = 'calc(100vh - 300px)';
    editor.style.minHeight = '360px';

    const pathEl = h('div', { class: 'mono sub' }, '');
    const noteEl = h('div', { class: 'form-help' }, '');
    const actions = h('div', { class: 'btn-group' });
    const hintBar = h('div');

    let current = null;

    async function open(key) {
      selected = key;
      for (const el of listEl.querySelectorAll('.conf-item')) el.classList.toggle('active', el.dataset.key === key);

      const data = await call(api.conf.read, key);
      const item = items.find((i) => i.key === key);
      current = item;
      editor.value = data.content || '';
      editor.disabled = false;
      pathEl.textContent = data.path;
      noteEl.textContent = item.note || '';
      clear(actions);
      clear(hintBar);

      const saveBtn = h('button', { class: 'btn btn-primary' }, t('conf.save'));
      saveBtn.onclick = busy(saveBtn, async () => {
        await call(api.conf.write, key, editor.value);
        ok(t('conf.saved'));
        await showHint(key);
      });

      const restoreBtn = h('button', { class: 'btn' }, t('conf.restore'));
      restoreBtn.onclick = async () => {
        if (!await confirmDialog(t('conf.restoreConfirm'), { okText: t('conf.restore') })) return;
        try {
          await call(api.conf.restore, key);
          ok(t('conf.restored'));
          await open(key);
        } catch (e) { err(e); }
      };

      const dirBtn = h('button', { class: 'btn' }, t('conf.openDir'));
      dirBtn.onclick = () => api.app.openPath(data.path.replace(/[\\/][^\\/]*$/, ''));

      actions.append(saveBtn, restoreBtn, dirBtn);
      if (!data.exists) noteEl.textContent = t('conf.notGenerated') + (item.note ? ' ' + item.note : '');
    }

    async function showHint(key) {
      clear(hintBar);
      const hint = await call(api.conf.hint, key);
      if (!hint.action) return;

      const btn = h('button', { class: 'btn btn-sm' }, hint.label);
      btn.onclick = busy(btn, async () => {
        if (hint.action === 'nginx-reload') await call(api.nginx.reload);
        else if (hint.action === 'php-restart') {
          await call(api.php.stopPool, hint.version);
          await call(api.php.startPool, hint.version);
        } else if (hint.action === 'db-restart') {
          await call(api.db.stop, hint.engine);
          await call(api.db.start, hint.engine);
        } else if (hint.action === 'redis-restart') {
          await call(api.redis.stop);
          await call(api.redis.start);
        }
        ok(t('conf.hintDone', { label: hint.label }));
      });

      hintBar.appendChild(h('div', { class: 'alert alert-warn', style: { marginTop: '12px', display: 'flex', alignItems: 'center', gap: '10px' } }, [
        h('span', null, t('conf.hintText')),
        btn,
      ]));
    }

    // 左侧分组列表
    const groups = new Map();
    for (const it of items) {
      if (!groups.has(it.group)) groups.set(it.group, []);
      groups.get(it.group).push(it);
    }

    const listEl = h('div', { class: 'conf-list' });
    for (const [group, arr] of groups) {
      listEl.appendChild(h('div', { class: 'conf-group' }, group));
      for (const it of arr) {
        listEl.appendChild(h('div', {
          class: 'conf-item',
          dataset: { key: it.key },
          onClick: () => { open(it.key).catch(err); },
        }, [
          h('span', { class: 'conf-item-label' }, it.label),
          it.exists ? null : h('span', { class: 'tag tag-orange' }, t('conf.notGeneratedTag')),
        ]));
      }
    }

    host.appendChild(h('div', { class: 'conf-layout' }, [
      h('div', { class: 'card conf-side' }, h('div', { class: 'card-body tight' }, listEl)),
      h('div', { class: 'card conf-main' }, [
        h('div', { class: 'card-head' }, [h('div', null, [pathEl, noteEl]), actions]),
        h('div', { class: 'card-body' }, [editor, hintBar]),
      ]),
    ]));

    if (selected) await open(selected);
  }

  window.DCPages.conf = { get title() { return t('page.conf'); }, render };
})();
