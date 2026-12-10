/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 设置页：界面语言、全部端口、Nginx 与 Redis 运行参数、phpMyAdmin 使用的 PHP 版本。
 */

(function () {
  'use strict';

  const { h, clear, call, ok, err, busy, field, input, select, table } = window.UI;
  const { t } = window.I18N;
  const api = window.dcpanel;
  window.DCPages = window.DCPages || {};

  window.I18N.add({
    'set.lang': '界面语言',
    'set.langSub': '切换后立即生效，菜单与托盘同步跟随',
    'set.langLabel': '语言 / Language',
    'set.langHelp': '「自动」按系统语言选择：中文系统用中文，其余系统用英文。',
    'set.langAuto': '自动（当前：{lang}）',
    'set.langZh': '简体中文',
    'set.langEn': 'English',
    'set.ports': '端口',
    'set.portsSub': '　默认 MySQL 3306、MariaDB 3307，可全部修改',
    'set.col.usage': '用途',
    'set.col.note': '说明',
    'set.col.port': '端口',
    'set.col.actions': '操作',
    'set.save': '保存',
    'set.portUnchanged': '端口未变化',
    'set.portChanged': '{label} 端口已改为 {port}，{hint}',
    'set.port.http': 'HTTP',
    'set.port.https': 'HTTPS',
    'set.port.panel': '面板内置服务',
    'set.port.mysql': 'MySQL',
    'set.port.mariadb': 'MariaDB',
    'set.port.redis': 'Redis',
    'set.note.http': '站点 HTTP 监听端口，修改后重载 Nginx 生效',
    'set.note.https': '启用 SSL 的站点监听端口，修改后重载 Nginx 生效',
    'set.note.panel': 'phpMyAdmin 等内置站点端口，仅监听 127.0.0.1，修改后重载 Nginx 生效',
    'set.note.mysql': '修改后重启 MySQL 生效',
    'set.note.mariadb': '修改后重启 MariaDB 生效',
    'set.note.redis': '修改后重启 Redis 生效',
    'set.nginx': 'Nginx 运行参数',
    'set.nginxSave': '保存并重载 Nginx',
    'set.nginxSaved': '已保存并重载 Nginx',
    'set.nginxSavedFailed': '已保存。Nginx 未运行，重载失败：{msg}',
    'set.nginxWorkers': '工作进程数',
    'set.nginxConn': '单进程并发连接数',
    'set.nginxBody': '单次请求体上限，与 PHP 的 upload_max_filesize 保持一致',
    'set.redis': 'Redis 运行参数',
    'set.redisSave': '保存并重启 Redis',
    'set.redisSaved': '已保存并重启 Redis',
    'set.redisSavedFailed': '已保存。Redis 重启失败：{msg}',
    'set.redisMem': '最大内存占用，例如 256mb、1gb',
    'set.redisPwd': '默认仅监听 127.0.0.1；如需对外提供建议设置密码',
    'set.redisPwdSet': '已设置，留空保持不变',
    'set.redisPwdEmpty': '留空表示不设密码',
    'set.pma': 'phpMyAdmin',
    'set.pmaPhp': '使用的 PHP 版本',
    'set.pmaHelp': 'phpMyAdmin 由该版本的 php-cgi 进程池承载，需同时启动 Nginx 与该进程池。phpMyAdmin 5.2 要求 PHP 7.2 及以上。',
    'set.pmaNoPhp': '未安装 PHP 7.2 及以上版本',
    'set.pmaSaved': '已保存，重载 Nginx 后生效',
    'set.about': '关于',
    'set.col.item': '项目',
    'set.col.value': '内容',
    'set.aboutName': '名称',
    'set.aboutRoot': '环境根目录',
    'set.aboutHome': '官方网站',
    'set.aboutRepo': '代码仓库',
  }, {
    'set.lang': 'Interface language',
    'set.langSub': '  Applies immediately, the menu and tray follow along',
    'set.langLabel': 'Language / 语言',
    'set.langHelp': '"Auto" follows the system language: Chinese systems use Chinese, everything else uses English.',
    'set.langAuto': 'Auto (currently: {lang})',
    'set.langZh': '简体中文',
    'set.langEn': 'English',
    'set.ports': 'Ports',
    'set.portsSub': '  Defaults are MySQL 3306 and MariaDB 3307, all of them can be changed',
    'set.col.usage': 'Purpose',
    'set.col.note': 'Note',
    'set.col.port': 'Port',
    'set.col.actions': 'Actions',
    'set.save': 'Save',
    'set.portUnchanged': 'Port unchanged',
    'set.portChanged': '{label} port changed to {port}, {hint}',
    'set.port.http': 'HTTP',
    'set.port.https': 'HTTPS',
    'set.port.panel': 'Panel service',
    'set.port.mysql': 'MySQL',
    'set.port.mariadb': 'MariaDB',
    'set.port.redis': 'Redis',
    'set.note.http': 'HTTP listen port for sites, reload Nginx after changing',
    'set.note.https': 'Listen port for sites with SSL, reload Nginx after changing',
    'set.note.panel': 'Port of built-in sites such as phpMyAdmin, listens on 127.0.0.1 only, reload Nginx after changing',
    'set.note.mysql': 'Restart MySQL after changing',
    'set.note.mariadb': 'Restart MariaDB after changing',
    'set.note.redis': 'Restart Redis after changing',
    'set.nginx': 'Nginx parameters',
    'set.nginxSave': 'Save and reload Nginx',
    'set.nginxSaved': 'Saved and Nginx reloaded',
    'set.nginxSavedFailed': 'Saved. Nginx is not running, reload failed: {msg}',
    'set.nginxWorkers': 'Worker processes',
    'set.nginxConn': 'Connections per worker',
    'set.nginxBody': 'Max request body size, keep it in sync with upload_max_filesize in PHP',
    'set.redis': 'Redis parameters',
    'set.redisSave': 'Save and restart Redis',
    'set.redisSaved': 'Saved and Redis restarted',
    'set.redisSavedFailed': 'Saved. Restarting Redis failed: {msg}',
    'set.redisMem': 'Max memory, for example 256mb or 1gb',
    'set.redisPwd': 'Listens on 127.0.0.1 by default; set a password if it must be reachable from outside',
    'set.redisPwdSet': 'Already set, leave empty to keep it',
    'set.redisPwdEmpty': 'Empty means no password',
    'set.pma': 'phpMyAdmin',
    'set.pmaPhp': 'PHP version used',
    'set.pmaHelp': 'phpMyAdmin is served by the php-cgi pool of this version, so both Nginx and that pool must be running. phpMyAdmin 5.2 requires PHP 7.2 or newer.',
    'set.pmaNoPhp': 'No PHP 7.2 or newer installed',
    'set.pmaSaved': 'Saved, reload Nginx to apply',
    'set.about': 'About',
    'set.col.item': 'Item',
    'set.col.value': 'Value',
    'set.aboutName': 'Name',
    'set.aboutRoot': 'Environment root',
    'set.aboutHome': 'Official website',
    'set.aboutRepo': 'Repositories',
  });

  const PORT_ITEMS = [
    { key: 'http' },
    { key: 'https' },
    { key: 'panel' },
    { key: 'mysql' },
    { key: 'mariadb' },
    { key: 'redis' },
  ];

  async function render(host, ctx) {
    const [settings, info, phpList, langInfo] = await Promise.all([
      call(api.settings.get),
      call(api.app.info),
      call(api.php.list),
      call(api.app.lang),
    ]);

    // ---------------------------------------------------------- 语言
    const langSel = select([
      { value: '', label: t('set.langAuto', { lang: langInfo.resolved === 'zh' ? t('set.langZh') : t('set.langEn') }) },
      { value: 'zh', label: t('set.langZh') },
      { value: 'en', label: t('set.langEn') },
    ], { value: settings.lang || '' });
    langSel.addEventListener('change', async () => {
      try {
        await call(api.settings.update, { lang: langSel.value });
        location.reload();
      } catch (e) { err(e); }
    });

    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('div', null, [h('span', { class: 'card-title' }, t('set.lang')), h('span', { class: 'card-sub' }, t('set.langSub'))]),
      ]),
      h('div', { class: 'card-body' }, field(t('set.langLabel'), langSel, t('set.langHelp'))),
    ]));

    // ---------------------------------------------------------- 端口
    const portRows = PORT_ITEMS.map((p) => ({ ...p, label: t('set.port.' + p.key), note: t('set.note.' + p.key), value: settings.ports[p.key] }));
    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('div', null, [h('span', { class: 'card-title' }, t('set.ports')), h('span', { class: 'card-sub' }, t('set.portsSub'))]),
      ]),
      h('div', { class: 'card-body tight' }, table([
        { title: t('set.col.usage'), width: '150px', render: (r) => r.label },
        { title: t('set.col.note'), render: (r) => h('span', { class: 'sub' }, r.note) },
        {
          title: t('set.col.port'), width: '130px', render: (r) => {
            const inEl = input({ type: 'number', min: 1, max: 65535, value: String(r.value) });
            inEl.classList.add('input-sm');
            return inEl;
          },
        },
        {
          title: t('set.col.actions'), width: '110px', align: 'right', render: (r) => {
            const btn = h('button', { class: 'btn btn-sm' }, t('set.save'));
            btn.onclick = busy(btn, async () => {
              const inputEl = btn.closest('tr').querySelector('input');
              const res = await call(api.settings.setPort, r.key, Number(inputEl.value));
              if (res.unchanged) { ok(t('set.portUnchanged')); return; }
              ok(t('set.portChanged', { label: r.label, port: res.port, hint: res.hint }));
              ctx.refresh();
            });
            return btn;
          },
        },
      ], portRows)),
    ]));

    // ---------------------------------------------------------- Nginx
    const workersIn = input({ type: 'number', min: 1, max: 64, value: String(settings.nginxWorkers || 2) });
    const connIn = input({ type: 'number', min: 128, max: 65535, value: String(settings.nginxConnections || 1024) });
    const bodyIn = input({ value: settings.nginxMaxBody || '1024m' });
    const nginxSave = h('button', { class: 'btn btn-primary' }, t('set.nginxSave'));
    nginxSave.onclick = busy(nginxSave, async () => {
      await call(api.settings.update, {
        nginxWorkers: Number(workersIn.value),
        nginxConnections: Number(connIn.value),
        nginxMaxBody: bodyIn.value.trim(),
      });
      try { await call(api.nginx.reload); ok(t('set.nginxSaved')); } catch (e) { ok(t('set.nginxSavedFailed', { msg: e.message })); }
      ctx.refresh();
    });

    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, h('span', { class: 'card-title' }, t('set.nginx'))),
      h('div', { class: 'card-body' }, [
        h('div', { class: 'grid grid-3', style: { marginBottom: '14px' } }, [
          field('worker_processes', workersIn, t('set.nginxWorkers')),
          field('worker_connections', connIn, t('set.nginxConn')),
          field('client_max_body_size', bodyIn, t('set.nginxBody')),
        ]),
        nginxSave,
      ]),
    ]));

    // ---------------------------------------------------------- Redis
    const memIn = input({ value: settings.redisMaxMemory || '256mb' });
    const pwdIn = input({ type: 'password', placeholder: settings.redisPassword ? t('set.redisPwdSet') : t('set.redisPwdEmpty'), value: '' });
    const redisSave = h('button', { class: 'btn btn-primary' }, t('set.redisSave'));
    redisSave.onclick = busy(redisSave, async () => {
      const patch = { redisMaxMemory: memIn.value.trim() };
      if (pwdIn.value) patch.redisPassword = pwdIn.value;
      await call(api.settings.update, patch);
      try { await call(api.redis.stop); await call(api.redis.start); ok(t('set.redisSaved')); } catch (e) { ok(t('set.redisSavedFailed', { msg: e.message })); }
      ctx.refresh();
    });

    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, h('span', { class: 'card-title' }, t('set.redis'))),
      h('div', { class: 'card-body' }, [
        h('div', { class: 'grid grid-2', style: { marginBottom: '14px' } }, [
          field('maxmemory', memIn, t('set.redisMem')),
          field('requirepass', pwdIn, t('set.redisPwd')),
        ]),
        redisSave,
      ]),
    ]));

    // ---------------------------------------------------------- phpMyAdmin
    // phpMyAdmin 5.2 要求 PHP >= 7.2，旧版本不放进下拉框，避免选了跑不起来
    const pmaCapable = phpList.filter((p) => {
      const [maj, min] = String(p.version).split('.').map((n) => parseInt(n, 10) || 0);
      return maj > 7 || (maj === 7 && min >= 2);
    });
    const pmaEffective = await call(api.php.pmaVersion);
    const pmaSel = select(
      pmaCapable.length ? pmaCapable.map((p) => ({ value: p.version, label: `PHP ${p.version}` })) : [{ value: '', label: t('set.pmaNoPhp'), disabled: true }],
      { value: pmaEffective || '' },
    );
    const pmaSave = h('button', { class: 'btn btn-primary' }, t('set.save'));
    pmaSave.onclick = busy(pmaSave, async () => {
      await call(api.settings.update, { phpmyadmin: { ...settings.phpmyadmin, phpVersion: pmaSel.value } });
      await call(api.db.phpmyadminConfig);
      try { await call(api.nginx.reload); } catch { /* Nginx 未运行 */ }
      ok(t('set.pmaSaved'));
    });

    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, h('span', { class: 'card-title' }, t('set.pma'))),
      h('div', { class: 'card-body' }, [
        field(t('set.pmaPhp'), pmaSel, t('set.pmaHelp')),
        pmaSave,
      ]),
    ]));

    // ---------------------------------------------------------- 关于
    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, h('span', { class: 'card-title' }, t('set.about'))),
      h('div', { class: 'card-body tight' }, table([
        { title: t('set.col.item'), width: '160px', render: (r) => r.label },
        { title: t('set.col.value'), render: (r) => (r.link ? h('a', { href: '#', onClick: (e) => { e.preventDefault(); api.app.openExternal(r.link); } }, r.value) : h('span', { class: r.mono ? 'mono' : null }, r.value)) },
      ], [
        { label: t('set.aboutName'), value: `${info.name} v${info.version}` },
        { label: t('set.aboutRoot'), value: info.root, mono: true },
        { label: 'Electron', value: info.electron, mono: true },
        { label: 'Node.js', value: info.node, mono: true },
        { label: t('set.aboutHome'), value: info.homepage, link: info.homepage },
        ...info.repositories.map((r) => ({ label: t('set.aboutRepo'), value: r, link: r })),
      ])),
    ]));
  }

  window.DCPages.settings = { get title() { return t('page.settings'); }, render };
})();
