/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 数据库管理：MySQL 与 MariaDB 双引擎、库与用户管理、
 * 大文件导入导出（走命令行流式读写，不受 PHP 上传限制），
 * 以及内嵌的 phpMyAdmin。
 */

(function () {
  'use strict';

  const { h, clear, call, ok, err, busy, modal, confirmDialog, table, field, input, select, fmtBytes } = window.UI;
  const { t } = window.I18N;
  const api = window.dcpanel;
  window.DCPages = window.DCPages || {};

  window.I18N.add({
    'db.tabPort': '{label} {version}（端口 {port}）',
    'db.pma': 'phpMyAdmin',
    'db.title': '{label} {version}',
    'db.notInstalled': '未安装',
    'db.head': '　端口 {port}　root 密码：{state}',
    'db.pwdSet': '已设置',
    'db.pwdDefault': '默认 root',
    'db.start': '启动',
    'db.stop': '停止',
    'db.restart': '重启',
    'db.changeRoot': '修改 root 密码',
    'db.exportAll': '导出全部',
    'db.stoppedAlert': '{label} 未运行。{hint}',
    'db.stoppedHintReady': '启动后即可管理数据库。',
    'db.stoppedHintInit': '首次启动会自动初始化数据目录（可能需要几十秒）。',
    'db.readFailed': '读取数据库信息失败：{msg}',
    'db.databases': '数据库',
    'db.total': '　共 {n} 个',
    'db.recommended': '推荐',
    'db.newDb': '+ 新建数据库',
    'db.col.name': '库名',
    'db.col.tables': '表数',
    'db.col.size': '大小',
    'db.col.actions': '操作',
    'db.import': '导入',
    'db.export': '导出',
    'db.delete': '删除',
    'db.imported': '已导入 {name}（{size}）到 {db}',
    'db.exported': '已导出到 {name}（{size}）',
    'db.exportedAll': '已导出全部数据库到 {name}（{size}）',
    'db.noDatabases': '还没有数据库',
    'db.users': '用户',
    'db.newUser': '+ 新建用户',
    'db.col.user': '用户名',
    'db.col.host': '主机',
    'db.grant': '授权',
    'db.noUsers': '没有用户',
    'db.dropUserConfirm': '确定删除用户 \'{user}\'@\'{host}\' 吗？',
    'db.userDropped': '用户已删除',
    'db.dropDbConfirm': '确定删除数据库「{name}」吗？此操作不可恢复。',
    'db.dbDropped': '数据库已删除',
    'db.started': '{label} 已启动',
    'db.stopped': '{label} 已停止',
    'db.restarted': '{label} 已重启',
    'db.newDbTitle': '新建数据库',
    'db.dbNamePlaceholder': '仅字母、数字、下划线，最长 64 位',
    'db.charset': '字符集',
    'db.collation': '排序规则',
    'db.create': '创建',
    'db.dbCreated': '数据库已创建',
    'db.newUserTitle': '新建用户',
    'db.userPlaceholder': '仅字母、数字、下划线',
    'db.password': '密码',
    'db.host': '主机',
    'db.hostHelp': '% 表示允许任意主机；仅本机可填 localhost。',
    'db.grantDb': '授权数据库',
    'db.noGrant': '暂不授权',
    'db.userCreated': '用户已创建',
    'db.grantTitle': '授权 — \'{user}\'@\'{host}\'',
    'db.grantWarn': '将授予该用户对所选库的全部权限（ALL PRIVILEGES）。',
    'db.granted': '已授权',
    'db.rootTitle': '修改 root 密码 — {label}',
    'db.rootWarn': '修改后请重启该数据库服务使连接恢复正常；phpMyAdmin 登录同样使用新密码。',
    'db.newPwd': '新密码',
    'db.confirmPwd': '确认密码',
    'db.save': '保存',
    'db.pwdEmpty': '密码不能为空',
    'db.pwdMismatch': '两次输入的密码不一致',
    'db.rootChanged': 'root 密码已修改，phpMyAdmin 登录请使用新密码',
    'db.cancel': '取消',
    'db.close': '关闭',
    'db.pmaTitle': 'phpMyAdmin',
    'db.pmaHead': '　PHP {version}　端口 {port}（仅本机回环访问）',
    'db.pmaNoPhp': '未安装',
    'db.pmaStartAll': '一键启动',
    'db.pmaRegen': '重新生成配置',
    'db.pmaManage': '管理 {name}（端口 {port}）',
    'db.pmaStarted': 'phpMyAdmin 所需服务已启动',
    'db.pmaRegenDone': 'phpMyAdmin 配置已重新生成',
    'db.pmaNeed': 'phpMyAdmin 需要 Nginx 与 PHP {version} 进程池同时运行。当前 Nginx：{nginx}，PHP 进程池：{pool}。点击右上角「一键启动」即可。',
    'db.pmaHelp': '选择要管理的数据库后会在浏览器中打开 phpMyAdmin，登录页的「服务器」下拉里同样可以在 MySQL 与 MariaDB 之间切换。登录账号 root，密码见「数据库」页的 root 密码（默认 root）。',
    'db.pmaBrowserOnly': 'phpMyAdmin 在系统浏览器中打开，不在面板内嵌：大文件导入导出建议使用「数据库」页的命令行导入导出，不受网页上传大小限制。',
    'common.running': '运行中',
    'common.stopped': '已停止',
  }, {
    'db.tabPort': '{label} {version} (port {port})',
    'db.pma': 'phpMyAdmin',
    'db.title': '{label} {version}',
    'db.notInstalled': 'not installed',
    'db.head': '  Port {port}  root password: {state}',
    'db.pwdSet': 'set',
    'db.pwdDefault': 'default root',
    'db.start': 'Start',
    'db.stop': 'Stop',
    'db.restart': 'Restart',
    'db.changeRoot': 'Change root password',
    'db.exportAll': 'Export all',
    'db.stoppedAlert': '{label} is not running. {hint}',
    'db.stoppedHintReady': 'Start it to manage databases.',
    'db.stoppedHintInit': 'The data directory is initialized on first start (may take a few dozen seconds).',
    'db.readFailed': 'Failed to read database information: {msg}',
    'db.databases': 'Databases',
    'db.total': '  {n} in total',
    'db.recommended': 'recommended',
    'db.newDb': '+ New database',
    'db.col.name': 'Name',
    'db.col.tables': 'Tables',
    'db.col.size': 'Size',
    'db.col.actions': 'Actions',
    'db.import': 'Import',
    'db.export': 'Export',
    'db.delete': 'Delete',
    'db.imported': 'Imported {name} ({size}) into {db}',
    'db.exported': 'Exported to {name} ({size})',
    'db.exportedAll': 'Exported all databases to {name} ({size})',
    'db.noDatabases': 'No databases yet',
    'db.users': 'Users',
    'db.newUser': '+ New user',
    'db.col.user': 'User',
    'db.col.host': 'Host',
    'db.grant': 'Grant',
    'db.noUsers': 'No users',
    'db.dropUserConfirm': 'Drop user \'{user}\'@\'{host}\'?',
    'db.userDropped': 'User dropped',
    'db.dropDbConfirm': 'Drop database "{name}"? This cannot be undone.',
    'db.dbDropped': 'Database dropped',
    'db.started': '{label} started',
    'db.stopped': '{label} stopped',
    'db.restarted': '{label} restarted',
    'db.newDbTitle': 'New database',
    'db.dbNamePlaceholder': 'Letters, digits and underscores only, up to 64 characters',
    'db.charset': 'Charset',
    'db.collation': 'Collation',
    'db.create': 'Create',
    'db.dbCreated': 'Database created',
    'db.newUserTitle': 'New user',
    'db.userPlaceholder': 'Letters, digits and underscores only',
    'db.password': 'Password',
    'db.host': 'Host',
    'db.hostHelp': '% allows any host; use localhost for this machine only.',
    'db.grantDb': 'Database to grant',
    'db.noGrant': 'No grant for now',
    'db.userCreated': 'User created',
    'db.grantTitle': 'Grant — \'{user}\'@\'{host}\'',
    'db.grantWarn': 'The user gets ALL PRIVILEGES on the selected database.',
    'db.granted': 'Granted',
    'db.rootTitle': 'Change root password — {label}',
    'db.rootWarn': 'Restart the database service afterwards so connections recover; phpMyAdmin uses the new password too.',
    'db.newPwd': 'New password',
    'db.confirmPwd': 'Confirm password',
    'db.save': 'Save',
    'db.pwdEmpty': 'Password cannot be empty',
    'db.pwdMismatch': 'The two passwords do not match',
    'db.rootChanged': 'Root password changed, use it to log in to phpMyAdmin',
    'db.cancel': 'Cancel',
    'db.close': 'Close',
    'db.pmaTitle': 'phpMyAdmin',
    'db.pmaHead': '  PHP {version}  port {port} (loopback only)',
    'db.pmaNoPhp': 'not installed',
    'db.pmaStartAll': 'Start all',
    'db.pmaRegen': 'Regenerate config',
    'db.pmaManage': 'Manage {name} (port {port})',
    'db.pmaStarted': 'Services required by phpMyAdmin started',
    'db.pmaRegenDone': 'phpMyAdmin configuration regenerated',
    'db.pmaNeed': 'phpMyAdmin needs both Nginx and the PHP {version} pool. Nginx: {nginx}, PHP pool: {pool}. Click "Start all" in the top right.',
    'db.pmaHelp': 'Pick the database to manage and phpMyAdmin opens in your browser; the "Server" dropdown on the login page also switches between MySQL and MariaDB. Log in as root with the root password shown on the Database page (default root).',
    'db.pmaBrowserOnly': 'phpMyAdmin opens in the system browser instead of being embedded. For large files use the command-line import/export on the Database page, it is not limited by the web upload size.',
    'common.running': 'Running',
    'common.stopped': 'Stopped',
  });

  let tab = 'mysql';

  async function render(host, ctx) {
    const [status, settings] = await Promise.all([call(api.db.status), call(api.settings.get)]);

    const tabs = h('div', { class: 'tabs' }, [
      ...status.map((s) => h('div', {
        class: 'tab' + (tab === s.key ? ' active' : ''),
        onClick: () => { tab = s.key; ctx.refresh(); },
      }, [
        h('span', { class: 'dot ' + (s.running ? 'on' : 'off') }),
        t('db.tabPort', { label: s.label, version: s.version || '', port: s.port }),
      ])),
      h('div', {
        class: 'tab' + (tab === 'pma' ? ' active' : ''),
        onClick: () => { tab = 'pma'; ctx.refresh(); },
      }, t('db.pma')),
    ]);
    host.appendChild(tabs);

    if (tab === 'pma') return renderPhpMyAdmin(host, ctx, settings);
    return renderEngine(host, ctx, status.find((s) => s.key === tab));
  }

  // ---------------------------------------------------------------- 单个引擎

  async function renderEngine(host, ctx, st) {
    const key = st.key;

    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('div', null, [
          h('span', { class: 'card-title' }, t('db.title', { label: st.label, version: st.version || t('db.notInstalled') })),
          h('span', { class: 'card-sub' }, t('db.head', { port: st.port, state: st.initialized ? t('db.pwdSet') : t('db.pwdDefault') })),
        ]),
        h('div', { class: 'btn-group' }, [
          startStopButtons(st, ctx),
          h('button', {
            class: 'btn',
            onClick: () => openRootPassword(st, ctx),
          }, t('db.changeRoot')),
          h('button', {
            class: 'btn',
            onClick: async () => {
              try {
                const r = await call(api.db.exportSql, key, '', true);
                if (!r.canceled) ok(t('db.exportedAll', { name: r.name, size: fmtBytes(r.bytes) }));
              } catch (e) { err(e); }
            },
          }, t('db.exportAll')),
        ]),
      ]),
    ]));

    if (!st.running) {
      host.appendChild(h('div', { class: 'card' }, h('div', { class: 'card-body' }, [
        h('div', { class: 'alert alert-info' }, t('db.stoppedAlert', {
          label: st.label,
          hint: st.initialized ? t('db.stoppedHintReady') : t('db.stoppedHintInit'),
        })),
      ])));
      return;
    }

    let dbs = [];
    let users = [];
    try {
      [dbs, users] = await Promise.all([call(api.db.listDatabases, key), call(api.db.listUsers, key)]);
    } catch (e) {
      host.appendChild(h('div', { class: 'card' }, h('div', { class: 'card-body' }, h('div', { class: 'alert alert-err' }, t('db.readFailed', { msg: e.message })))));
      return;
    }

    // ---------------------------------------------------------- 数据库
    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('div', null, [h('span', { class: 'card-title' }, t('db.databases')), h('span', { class: 'card-sub' }, t('db.total', { n: dbs.length }))]),
        h('button', { class: 'btn btn-primary', onClick: () => openCreateDb(key, ctx) }, t('db.newDb')),
      ]),
      h('div', { class: 'card-body tight' }, table([
        { title: t('db.col.name'), render: (d) => h('span', { class: 'mono' }, d.name) },
        { title: t('db.col.tables'), width: '90px', render: (d) => String(d.tables) },
        { title: t('db.col.size'), width: '110px', render: (d) => fmtBytes(d.size) },
        {
          title: t('db.col.actions'), align: 'right', render: (d) => {
            const impBtn = h('button', { class: 'btn btn-sm' }, t('db.import'));
            const expBtn = h('button', { class: 'btn btn-sm' }, t('db.export'));
            impBtn.onclick = busy(impBtn, async () => {
              const r = await call(api.db.importSql, key, d.name);
              if (r.canceled) return;
              ok(t('db.imported', { name: r.name, size: fmtBytes(r.bytes), db: d.name }));
              ctx.refresh();
            });
            expBtn.onclick = busy(expBtn, async () => {
              const r = await call(api.db.exportSql, key, d.name, false);
              if (r.canceled) return;
              ok(t('db.exported', { name: r.name, size: fmtBytes(r.bytes) }));
            });
            return h('div', { class: 'btn-group' }, [
              impBtn, expBtn,
              h('button', { class: 'btn btn-sm btn-danger', onClick: () => dropDb(key, d, ctx) }, t('db.delete')),
            ]);
          },
        },
      ], dbs, t('db.noDatabases'))),
    ]));

    // ---------------------------------------------------------- 用户
    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('div', null, [h('span', { class: 'card-title' }, t('db.users')), h('span', { class: 'card-sub' }, t('db.total', { n: users.length }))]),
        h('button', { class: 'btn btn-primary', onClick: () => openCreateUser(key, dbs, ctx) }, t('db.newUser')),
      ]),
      h('div', { class: 'card-body tight' }, table([
        { title: t('db.col.user'), render: (u) => h('span', { class: 'mono' }, u.user) },
        { title: t('db.col.host'), width: '160px', render: (u) => h('span', { class: 'mono' }, u.host) },
        {
          title: t('db.col.actions'), align: 'right', render: (u) => {
            const isRoot = u.user === 'root';
            return h('div', { class: 'btn-group' }, [
              h('button', { class: 'btn btn-sm', onClick: () => openGrant(key, u, dbs, ctx) }, t('db.grant')),
              h('button', {
                class: 'btn btn-sm btn-danger',
                disabled: isRoot,
                onClick: async () => {
                  if (!await confirmDialog(t('db.dropUserConfirm', { user: u.user, host: u.host }), { okText: t('db.delete'), danger: true })) return;
                  try { await call(api.db.dropUser, key, u.user, u.host); ok(t('db.userDropped')); ctx.refresh(); } catch (e) { err(e); }
                },
              }, t('db.delete')),
            ]);
          },
        },
      ], users, t('db.noUsers'))),
    ]));
  }

  function startStopButtons(st, ctx) {
    const startBtn = h('button', { class: 'btn btn-primary' }, t('db.start'));
    const stopBtn = h('button', { class: 'btn' }, t('db.stop'));
    const restartBtn = h('button', { class: 'btn' }, t('db.restart'));
    startBtn.onclick = busy(startBtn, async () => {
      await call(api.db.start, st.key);
      ok(t('db.started', { label: st.label }));
      ctx.refresh();
    });
    stopBtn.onclick = busy(stopBtn, async () => {
      await call(api.db.stop, st.key);
      ok(t('db.stopped', { label: st.label }));
      ctx.refresh();
    });
    restartBtn.onclick = busy(restartBtn, async () => {
      await call(api.db.restart, st.key);
      ok(t('db.restarted', { label: st.label }));
      ctx.refresh();
    });
    startBtn.disabled = st.running;
    stopBtn.disabled = !st.running;
    return [startBtn, stopBtn, restartBtn];
  }

  async function dropDb(key, d, ctx) {
    if (!await confirmDialog(t('db.dropDbConfirm', { name: d.name }), { okText: t('db.delete'), danger: true })) return;
    try { await call(api.db.drop, key, d.name); ok(t('db.dbDropped')); ctx.refresh(); } catch (e) { err(e); }
  }

  // ---------------------------------------------------------------- 弹窗

  function openCreateDb(key, ctx) {
    const nameIn = input({ placeholder: t('db.dbNamePlaceholder') });
    const charsetSel = select([
      { value: 'utf8mb4', label: `utf8mb4（${t('db.recommended')}）` },
      { value: 'utf8', label: 'utf8' },
      { value: 'gbk', label: 'gbk' },
      { value: 'latin1', label: 'latin1' },
    ]);
    const collationSel = select([
      { value: 'utf8mb4_general_ci', label: 'utf8mb4_general_ci' },
      { value: 'utf8mb4_unicode_ci', label: 'utf8mb4_unicode_ci' },
      { value: 'utf8mb4_0900_ai_ci', label: 'utf8mb4_0900_ai_ci' },
      { value: 'utf8mb4_bin', label: 'utf8mb4_bin' },
    ]);

    charsetSel.addEventListener('change', () => {
      const base = charsetSel.value;
      clear(collationSel);
      for (const c of [base + '_general_ci', base + '_unicode_ci', base + '_bin']) {
        collationSel.appendChild(h('option', { value: c }, c));
      }
    });

    const saveBtn = h('button', { class: 'btn btn-primary' }, t('db.create'));
    saveBtn.onclick = busy(saveBtn, async () => {
      await call(api.db.create, key, nameIn.value.trim(), charsetSel.value, collationSel.value);
      ok(t('db.dbCreated'));
      m.close();
      ctx.refresh();
    });

    const m = modal({
      title: t('db.newDbTitle'),
      body: h('div', null, [
        field(t('db.col.name'), nameIn, null, true),
        field(t('db.charset'), charsetSel),
        field(t('db.collation'), collationSel),
      ]),
      foot: [h('button', { class: 'btn', onClick: () => m.close() }, t('db.cancel')), saveBtn],
    });
  }

  function openCreateUser(key, dbs, ctx) {
    const userIn = input({ placeholder: t('db.userPlaceholder') });
    const passIn = input({ type: 'password', placeholder: t('db.password') });
    const hostIn = input({ value: '%' });
    const dbSel = select([{ value: '', label: t('db.noGrant') }, ...dbs.map((d) => ({ value: d.name, label: d.name }))]);

    const saveBtn = h('button', { class: 'btn btn-primary' }, t('db.create'));
    saveBtn.onclick = busy(saveBtn, async () => {
      await call(api.db.createUser, key, userIn.value.trim(), passIn.value, hostIn.value.trim() || '%', dbSel.value || null);
      ok(t('db.userCreated'));
      m.close();
      ctx.refresh();
    });

    const m = modal({
      title: t('db.newUserTitle'),
      body: h('div', null, [
        field(t('db.col.user'), userIn, null, true),
        field(t('db.password'), passIn, null, true),
        field(t('db.host'), hostIn, t('db.hostHelp')),
        field(t('db.grantDb'), dbSel),
      ]),
      foot: [h('button', { class: 'btn', onClick: () => m.close() }, t('db.cancel')), saveBtn],
    });
  }

  function openGrant(key, user, dbs, ctx) {
    const dbSel = select(dbs.length ? dbs.map((d) => ({ value: d.name, label: d.name })) : [{ value: '', label: t('db.noDatabases'), disabled: true }]);
    const saveBtn = h('button', { class: 'btn btn-primary' }, t('db.grant'));
    saveBtn.onclick = busy(saveBtn, async () => {
      await call(api.db.grant, key, user.user, user.host, dbSel.value);
      ok(t('db.granted'));
      m.close();
    });
    const m = modal({
      title: t('db.grantTitle', { user: user.user, host: user.host }),
      body: h('div', null, [
        h('div', { class: 'alert alert-warn' }, t('db.grantWarn')),
        field(t('db.databases'), dbSel, null, true),
      ]),
      foot: [h('button', { class: 'btn', onClick: () => m.close() }, t('db.cancel')), saveBtn],
    });
  }

  function openRootPassword(st, ctx) {
    const p1 = input({ type: 'password', placeholder: t('db.newPwd') });
    const p2 = input({ type: 'password', placeholder: t('db.confirmPwd') });
    const saveBtn = h('button', { class: 'btn btn-primary' }, t('db.save'));
    saveBtn.onclick = busy(saveBtn, async () => {
      if (!p1.value) throw new Error(t('db.pwdEmpty'));
      if (p1.value !== p2.value) throw new Error(t('db.pwdMismatch'));
      await call(api.db.setRootPassword, st.key, p1.value);
      ok(t('db.rootChanged'));
      m.close();
      ctx.refresh();
    });
    const m = modal({
      title: t('db.rootTitle', { label: st.label }),
      body: h('div', null, [
        h('div', { class: 'alert alert-warn' }, t('db.rootWarn')),
        field(t('db.newPwd'), p1, null, true),
        field(t('db.confirmPwd'), p2, null, true),
      ]),
      foot: [h('button', { class: 'btn', onClick: () => m.close() }, t('db.cancel')), saveBtn],
    });
  }

  // ---------------------------------------------------------------- phpMyAdmin

  async function renderPhpMyAdmin(host, ctx, settings) {
    // 版本由主进程挑选：phpMyAdmin 5.2 要求 PHP >= 7.2，界面不能自己回退到旧版本
    const pmaVersion = await call(api.php.pmaVersion);
    const pool = pmaVersion ? await call(api.php.poolStatus, pmaVersion) : null;
    const nginx = await call(api.nginx.status);
    const servers = await call(api.db.pmaServers);
    const base = `http://127.0.0.1:${settings.ports.panel}/`;

    const ready = nginx.running && pool && pool.active;
    const startAllBtn = h('button', { class: 'btn btn-primary', disabled: ready }, t('db.pmaStartAll'));
    startAllBtn.onclick = busy(startAllBtn, async () => {
      if (!nginx.running) await call(api.nginx.start);
      if (pmaVersion && !(pool && pool.active)) await call(api.php.startPool, pmaVersion);
      ok(t('db.pmaStarted'));
      ctx.refresh();
    });

    // phpMyAdmin 的登录页支持用 ?server=N 预选服务器，N 与 config.inc.php 里的下标一致
    const launch = servers.map((s) => h('button', {
      class: 'btn btn-primary',
      disabled: !ready,
      onClick: () => api.app.openExternal(`${base}?server=${s.index}`),
    }, t('db.pmaManage', { name: s.label, port: s.port })));

    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('div', null, [
          h('span', { class: 'card-title' }, t('db.pmaTitle')),
          h('span', { class: 'card-sub' }, t('db.pmaHead', { version: pmaVersion || t('db.pmaNoPhp'), port: settings.ports.panel })),
        ]),
        h('div', { class: 'btn-group' }, [
          startAllBtn,
          h('button', {
            class: 'btn',
            onClick: async () => {
              try { await call(api.db.phpmyadminConfig); ok(t('db.pmaRegenDone')); ctx.refresh(); } catch (e) { err(e); }
            },
          }, t('db.pmaRegen')),
        ]),
      ]),
      h('div', { class: 'card-body' }, [
        ready
          ? null
          : h('div', { class: 'alert alert-warn' }, t('db.pmaNeed', {
            version: pmaVersion || '',
            nginx: nginx.running ? t('common.running') : t('common.stopped'),
            pool: pool && pool.active ? t('common.running') : t('common.stopped'),
          })),
        h('div', { class: 'form-help', style: { marginBottom: '12px' } }, t('db.pmaHelp')),
        h('div', { class: 'btn-group' }, launch),
        h('div', { class: 'form-help', style: { marginTop: '12px' } }, t('db.pmaBrowserOnly')),
      ]),
    ]));
  }

  window.DCPages.database = { get title() { return t('page.database'); }, render };
})();
