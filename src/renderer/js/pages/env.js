/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 环境页：已安装组件与版本、当前启用版本、PHP 进程池与扩展。
 */

(function () {
  'use strict';

  const { h, clear, call, ok, err, busy, modal, table, field, input } = window.UI;
  const { t } = window.I18N;
  const api = window.dcpanel;
  window.DCPages = window.DCPages || {};

  window.I18N.add({
    'env.php': 'PHP',
    'env.phpSub': '　{n} 个版本　进程池端口与进程数可单独调整',
    'env.phpDefault': '默认版本：{version}',
    'env.phpDefaultUnset': '未设置',
    'env.col.version': '版本',
    'env.col.cgiCli': 'CGI / CLI',
    'env.col.port': '端口',
    'env.col.procs': '进程',
    'env.col.status': '状态',
    'env.col.actions': '操作',
    'env.default': '默认',
    'env.start': '启动',
    'env.stop': '停止',
    'env.restart': '重启',
    'env.setDefault': '设为默认',
    'env.pool': '进程池',
    'env.params': '参数',
    'env.unusable': '无法启动',
    'env.unusableTip': '该版本在本机跑不起来，通常是缺对应代数的 VC++ 运行库',
    'env.ext': '扩展',
    'env.info': '信息',
    'env.dir': '目录',
    'env.poolStarted': 'PHP {version} 已启动',
    'env.poolStopped': 'PHP {version} 已停止',
    'env.poolRestarted': 'PHP {version} 已重启',
    'env.defaultSet': '默认 PHP 版本已设为 {version}',
    'env.noPhp': '尚未安装 PHP，请先运行 node build/fetch.js',
    'env.web': 'Web 服务器与数据库',
    'env.webSub': '安装多个版本时在此切换当前启用的版本',
    'env.col.component': '组件',
    'env.col.current': '当前版本',
    'env.col.installed': '已安装',
    'env.notInstalled': '未安装',
    'env.switched': '{label} 已切换到 {version}，重启该服务后生效',
    'env.runtimes': '其它运行时',
    'env.runtimesSub': '站点创建时按版本选择，不设全局默认',
    'env.col.runtime': '运行时',
    'env.col.count': '版本数',
    'env.col.versions': '已安装版本',
    'env.paths': '目录结构',
    'env.col.usage': '用途',
    'env.col.path': '路径',
    'env.open': '打开',
    'env.pRoot': '环境根目录',
    'env.pRuntime': '组件',
    'env.pConf': '配置',
    'env.pData': '数据',
    'env.pLogs': '日志',
    'env.poolTitle': 'PHP {version} 进程池',
    'env.poolInfo': 'Windows 上没有 php-fpm，每个 php-cgi 进程一次只处理一个请求。dcPanel 为每个版本起一组进程，各绑一个端口，由 Nginx upstream 负载均衡。',
    'env.poolBasePort': '起始端口',
    'env.poolBasePortHelp': '该版本将占用 {from} ~ {to} 共 {n} 个端口。',
    'env.poolWorkers': '进程数',
    'env.poolWorkersHelp': '1 ~ 32。站点并发较高时可适当增加。',
    'env.save': '保存',
    'env.cancel': '取消',
    'env.poolSavedRestart': '已保存，端口或进程数变化需重启该进程池生效',
    'env.poolSaved': '已保存',
    'env.extTitle': 'PHP {version} 扩展',
    'env.extHelp': '勾选的扩展会以 extension= 形式写入该版本的 php.ini。可在「配置」页直接编辑完整 ini。',
    'env.extNone': '该版本没有 ext 目录或扩展未解压',
    'env.extSave': '保存并重写 php.ini',
    'env.extSaved': '已写入 php.ini，重启该版本进程池后生效',
    'env.infoTitle': 'PHP {version} 信息',
    'env.infoVersion': '版本',
    'env.infoBits': '位数',
    'env.infoBitsValue': '{n} 位',
    'env.infoSsl': 'OpenSSL',
    'env.infoOn': '已启用',
    'env.infoOff': '未启用',
    'env.infoFailed': '无法读取',
    'env.close': '关闭',
    'env.paramsTitle': 'PHP {version} 参数',
    'env.paramsHelp': '这里修改的是该版本 php.ini 里的常用项，保存后立即写入 php.ini，重启该版本进程池后生效。完整 ini 可在「配置」页编辑。',
    'env.paramsSaved': '已写入 php.ini，重启该版本进程池后生效',
    'env.deps': '运行库与依赖',
    'env.depsSub': '　扫描各组件可执行文件的导入表判断所需的 VC++ 运行库，缺失时用包内官方安装程序离线安装',
    'env.depsRecheck': '重新检测',
    'env.depsFix': '一键修复',
    'env.depsInstalling': '安装中，请在弹出的授权窗口中点「是」',
    'env.depsFixed': '运行库已修复',
    'env.depsFixedFailed': '部分运行库安装失败：{list}',
    'env.depsNeed': '检测到 {n} 个运行库需要安装或升级，否则部分组件无法启动。',
    'env.depsBroken': '以下组件无法启动：',
    'env.depsAllOk': '全部组件均可正常启动',
    'env.col.runtimeGen': '运行库',
    'env.col.arch': '架构',
    'env.col.installedVer': '已安装',
    'env.col.bundledVer': '随包版本',
    'env.col.depState': '状态',
    'env.depsNotInstalled': '未安装',
    'env.depsOk': '正常',
    'env.depsNeedTag': '需安装',
    'env.depsInstall': '安装',
    'env.depsNoInstaller': '包内无安装程序',
    'env.col.comp': '组件',
    'env.col.needGen': '依赖运行库',
    'env.col.errMsg': '错误信息',
    'env.depsManual': '需手动处理',
    'common.running': '运行中',
    'common.stopped': '已停止',
  }, {
    'env.php': 'PHP',
    'env.phpSub': '  {n} versions  pool ports and process counts can be tuned per version',
    'env.phpDefault': 'Default version: {version}',
    'env.phpDefaultUnset': 'not set',
    'env.col.version': 'Version',
    'env.col.cgiCli': 'CGI / CLI',
    'env.col.port': 'Port',
    'env.col.procs': 'Processes',
    'env.col.status': 'Status',
    'env.col.actions': 'Actions',
    'env.default': 'Default',
    'env.start': 'Start',
    'env.stop': 'Stop',
    'env.restart': 'Restart',
    'env.setDefault': 'Set as default',
    'env.pool': 'Pool',
    'env.params': 'Parameters',
    'env.unusable': 'Cannot start',
    'env.unusableTip': 'This version cannot start on this machine, usually because the matching VC++ runtime is missing',
    'env.ext': 'Extensions',
    'env.info': 'Info',
    'env.dir': 'Directory',
    'env.poolStarted': 'PHP {version} started',
    'env.poolStopped': 'PHP {version} stopped',
    'env.poolRestarted': 'PHP {version} restarted',
    'env.defaultSet': 'Default PHP version set to {version}',
    'env.noPhp': 'No PHP installed yet, run node build/fetch.js first',
    'env.web': 'Web server and databases',
    'env.webSub': 'Switch the active version here when several are installed',
    'env.col.component': 'Component',
    'env.col.current': 'Active version',
    'env.col.installed': 'Installed',
    'env.notInstalled': 'Not installed',
    'env.switched': '{label} switched to {version}, restart the service to apply',
    'env.runtimes': 'Other runtimes',
    'env.runtimesSub': 'The version is picked per site, there is no global default',
    'env.col.runtime': 'Runtime',
    'env.col.count': 'Versions',
    'env.col.versions': 'Installed versions',
    'env.paths': 'Directory layout',
    'env.col.usage': 'Purpose',
    'env.col.path': 'Path',
    'env.open': 'Open',
    'env.pRoot': 'Environment root',
    'env.pRuntime': 'Components',
    'env.pConf': 'Configuration',
    'env.pData': 'Data',
    'env.pLogs': 'Logs',
    'env.poolTitle': 'PHP {version} process pool',
    'env.poolInfo': 'Windows has no php-fpm and each php-cgi process handles one request at a time. dcPanel starts a group of processes per version, each bound to its own port and load-balanced by the Nginx upstream.',
    'env.poolBasePort': 'Base port',
    'env.poolBasePortHelp': 'This version will use ports {from} to {to}, {n} in total.',
    'env.poolWorkers': 'Processes',
    'env.poolWorkersHelp': '1 to 32. Raise it for busier sites.',
    'env.save': 'Save',
    'env.cancel': 'Cancel',
    'env.poolSavedRestart': 'Saved, restart this pool for the new port or process count to apply',
    'env.poolSaved': 'Saved',
    'env.extTitle': 'PHP {version} extensions',
    'env.extHelp': 'Checked extensions are written as extension= lines into php.ini of this version. The full ini can be edited on the Config page.',
    'env.extNone': 'This version has no ext directory or the extensions are not extracted',
    'env.extSave': 'Save and rewrite php.ini',
    'env.extSaved': 'Written to php.ini, restart this pool to apply',
    'env.infoTitle': 'PHP {version} information',
    'env.infoVersion': 'Version',
    'env.infoBits': 'Architecture',
    'env.infoBitsValue': '{n}-bit',
    'env.infoSsl': 'OpenSSL',
    'env.infoOn': 'enabled',
    'env.infoOff': 'disabled',
    'env.infoFailed': 'Cannot read',
    'env.close': 'Close',
    'env.paramsTitle': 'PHP {version} parameters',
    'env.paramsHelp': 'These are the common php.ini directives of this version. Saving writes php.ini immediately; restart this pool to apply. The full ini can be edited on the Config page.',
    'env.paramsSaved': 'Written to php.ini, restart this pool to apply',
    'env.deps': 'Runtimes and dependencies',
    'env.depsSub': '  The import table of every component binary tells which VC++ runtime generation it needs; missing ones are installed offline from the bundled official installers',
    'env.depsRecheck': 'Re-check',
    'env.depsFix': 'Fix all',
    'env.depsInstalling': 'Installing, please accept the elevation prompt',
    'env.depsFixed': 'Runtimes fixed',
    'env.depsFixedFailed': 'Some runtimes failed to install: {list}',
    'env.depsNeed': '{n} runtimes need to be installed or upgraded, otherwise some components cannot start.',
    'env.depsBroken': 'The following components cannot start:',
    'env.depsAllOk': 'Every component starts normally',
    'env.col.runtimeGen': 'Runtime',
    'env.col.arch': 'Architecture',
    'env.col.installedVer': 'Installed',
    'env.col.bundledVer': 'Bundled',
    'env.col.depState': 'State',
    'env.depsNotInstalled': 'not installed',
    'env.depsOk': 'OK',
    'env.depsNeedTag': 'needs install',
    'env.depsInstall': 'Install',
    'env.depsNoInstaller': 'no bundled installer',
    'env.col.comp': 'Component',
    'env.col.needGen': 'Required runtime',
    'env.col.errMsg': 'Error',
    'env.depsManual': 'manual fix required',
    'common.running': 'Running',
    'common.stopped': 'Stopped',
  });

  const ACTIVE_TYPES = [
    { key: 'nginx', label: 'Nginx' },
    { key: 'mysql', label: 'MySQL' },
    { key: 'mariadb', label: 'MariaDB' },
    { key: 'redis', label: 'Redis' },
  ];

  const RUNTIME_TYPES = [
    { key: 'node', label: 'Node.js' },
    { key: 'go', label: 'Go' },
    { key: 'java', label: 'Java' },
    { key: 'python', label: 'Python' },
  ];

  async function render(host, ctx) {
    const [env, settings, info, dep] = await Promise.all([
      call(api.env.list),
      call(api.settings.get),
      call(api.app.info),
      call(api.deps.check),
    ]);

    // ---------------------------------------------------------- PHP
    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('div', null, [
          h('span', { class: 'card-title' }, t('env.php')),
          h('span', { class: 'card-sub' }, t('env.phpSub', { n: env.php.length })),
        ]),
        h('span', { class: 'sub' }, t('env.phpDefault', { version: settings.php.default || t('env.phpDefaultUnset') })),
      ]),
      h('div', { class: 'card-body tight' }, table([
        {
          title: t('env.col.version'), width: '150px', render: (p) => h('span', null, [
            'PHP ' + p.version,
            settings.php.default === p.version ? h('span', { class: 'tag tag-blue', style: { marginLeft: '6px' } }, t('env.default')) : null,
            p.usable === false
              ? h('span', { class: 'tag tag-red', style: { marginLeft: '6px' }, title: p.probeError || t('env.unusableTip') }, t('env.unusable'))
              : null,
          ]),
        },
        { title: t('env.col.cgiCli'), width: '100px', render: (p) => h('span', { class: 'sub' }, [p.hasCgi ? 'cgi' : null, p.hasCli ? 'cli' : null].filter(Boolean).join(' / ') || '—') },
        { title: t('env.col.port'), width: '170px', render: (p) => h('span', { class: 'mono' }, p.pool.workers.map((w) => w.port).join(', ')) },
        { title: t('env.col.procs'), width: '90px', render: (p) => `${p.pool.running} / ${p.pool.total}` },
        { title: t('env.col.status'), width: '90px', render: (p) => h('span', { class: 'tag ' + (p.pool.active ? 'tag-green' : '') }, p.pool.active ? t('common.running') : t('common.stopped')) },
        {
          title: t('env.col.actions'), align: 'right', render: (p) => {
            const startBtn = h('button', { class: 'btn btn-sm btn-primary' }, t('env.start'));
            const stopBtn = h('button', { class: 'btn btn-sm' }, t('env.stop'));
            const restartBtn = h('button', { class: 'btn btn-sm' }, t('env.restart'));
            startBtn.onclick = busy(startBtn, async () => { await call(api.php.startPool, p.version); ok(t('env.poolStarted', { version: p.version })); ctx.refresh(); });
            stopBtn.onclick = busy(stopBtn, async () => { await call(api.php.stopPool, p.version); ok(t('env.poolStopped', { version: p.version })); ctx.refresh(); });
            restartBtn.onclick = busy(restartBtn, async () => { await call(api.php.restartPool, p.version); ok(t('env.poolRestarted', { version: p.version })); ctx.refresh(); });
            startBtn.disabled = p.pool.running === p.pool.total || p.usable === false;
            stopBtn.disabled = p.pool.running === 0;

            const defBtn = h('button', { class: 'btn btn-sm' }, t('env.setDefault'));
            defBtn.disabled = settings.php.default === p.version;
            defBtn.onclick = busy(defBtn, async () => {
              await call(api.settings.update, { php: { ...settings.php, default: p.version } });
              ok(t('env.defaultSet', { version: p.version }));
              ctx.refresh();
            });

            return h('div', { class: 'btn-group' }, [
              startBtn, stopBtn, restartBtn,
              h('button', { class: 'btn btn-sm', onClick: () => openPool(p, ctx) }, t('env.pool')),
              h('button', { class: 'btn btn-sm', onClick: () => openParams(p.version) }, t('env.params')),
              h('button', { class: 'btn btn-sm', onClick: () => openExtensions(p.version) }, t('env.ext')),
              h('button', { class: 'btn btn-sm', onClick: () => openPhpInfo(p.version) }, t('env.info')),
              defBtn,
              h('button', { class: 'btn btn-sm', onClick: () => api.app.openPath(p.dir) }, t('env.dir')),
            ]);
          },
        },
      ], env.php, t('env.noPhp'))),
    ]));

    // ---------------------------------------------------------- Web / 数据库
    const activeRows = ACTIVE_TYPES.map((x) => ({ ...x, versions: env[x.key], current: settings.active[x.key] }));
    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('span', { class: 'card-title' }, t('env.web')),
        h('span', { class: 'sub' }, t('env.webSub')),
      ]),
      h('div', { class: 'card-body tight' }, table([
        { title: t('env.col.component'), width: '140px', render: (r) => r.label },
        {
          title: t('env.col.current'), width: '170px', render: (r) => (r.versions.length
            ? h('select', {
              class: 'select',
              onChange: async (e) => {
                try {
                  await call(api.env.setActive, r.key, e.target.value);
                  ok(t('env.switched', { label: r.label, version: e.target.value }));
                } catch (ex) { err(ex); ctx.refresh(); }
              },
            }, r.versions.map((v) => {
              const o = h('option', { value: v }, v);
              if (v === r.current) o.selected = true;
              return o;
            }))
            : h('span', { class: 'muted' }, t('env.notInstalled'))),
        },
        {
          title: t('env.col.installed'), render: (r) => (r.versions.length
            ? h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px' } }, r.versions.map((v) => h('span', { class: 'tag ' + (v === r.current ? 'tag-blue' : '') }, v)))
            : '—'),
        },
      ], activeRows)),
    ]));

    // ---------------------------------------------------------- 其它运行时
    const runtimeRows = RUNTIME_TYPES.map((x) => ({ ...x, versions: env[x.key] }));
    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('span', { class: 'card-title' }, t('env.runtimes')),
        h('span', { class: 'sub' }, t('env.runtimesSub')),
      ]),
      h('div', { class: 'card-body tight' }, table([
        { title: t('env.col.runtime'), width: '140px', render: (r) => r.label },
        { title: t('env.col.count'), width: '80px', render: (r) => String(r.versions.length) },
        {
          title: t('env.col.versions'), render: (r) => (r.versions.length
            ? h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px' } }, r.versions.map((v) => h('span', { class: 'tag tag-blue' }, v)))
            : h('span', { class: 'muted' }, t('env.notInstalled'))),
        },
      ], runtimeRows)),
    ]));

    // ---------------------------------------------------------- 运行库与依赖
    host.appendChild(renderDeps(dep, ctx));

    // ---------------------------------------------------------- 路径
    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, h('span', { class: 'card-title' }, t('env.paths'))),
      h('div', { class: 'card-body' }, table([
        { title: t('env.col.usage'), width: '160px', render: (r) => r.label },
        { title: t('env.col.path'), render: (r) => h('span', { class: 'mono' }, r.path) },
        { title: '', width: '80px', align: 'right', render: (r) => h('button', { class: 'btn btn-sm', onClick: () => api.app.openPath(r.path) }, t('env.open')) },
      ], [
        { label: t('env.pRoot'), path: info.root },
        { label: t('env.pRuntime'), path: info.paths.runtime },
        { label: t('env.pConf'), path: info.paths.conf },
        { label: t('env.pData'), path: info.paths.data },
        { label: t('env.pLogs'), path: info.paths.logs },
      ])),
    ]));
  }

  // ---------------------------------------------------------------- 运行库与依赖

  function renderDeps(dep, ctx) {
    const broken = dep.components.filter((c) => !c.ok);

    const recheckBtn = h('button', { class: 'btn' }, t('env.depsRecheck'));
    recheckBtn.onclick = busy(recheckBtn, async () => { await call(api.deps.check, true); ctx.refresh(); });

    const fixBtn = h('button', { class: 'btn btn-primary', disabled: !dep.need.length }, t('env.depsFix'));
    fixBtn.onclick = busy(fixBtn, async () => {
      window.UI.toast(t('env.depsInstalling'), 'info', 6000);
      const r = await call(api.deps.fix);
      const failed = r.results.filter((x) => !x.ok);
      if (failed.length) err(new Error(t('env.depsFixedFailed', { list: failed.map((x) => `${x.gen} ${x.arch}`).join('、') })));
      else ok(t('env.depsFixed'));
      ctx.refresh();
    });

    const installBtn = (r) => {
      const b = h('button', { class: 'btn btn-sm btn-primary', disabled: !r.installer }, r.installer ? t('env.depsInstall') : t('env.depsNoInstaller'));
      b.onclick = busy(b, async () => {
        window.UI.toast(t('env.depsInstalling'), 'info', 6000);
        const res = await call(api.deps.install, [{ gen: r.gen, arch: r.arch }]);
        const failed = res.results.filter((x) => !x.ok);
        if (failed.length) err(new Error(t('env.depsFixedFailed', { list: failed.map((x) => `${x.gen} ${x.arch}`).join('、') })));
        else ok(t('env.depsFixed'));
        ctx.refresh();
      });
      return b;
    };

    return h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('div', null, [h('span', { class: 'card-title' }, t('env.deps')), h('span', { class: 'card-sub' }, t('env.depsSub'))]),
        h('div', { class: 'btn-group' }, [recheckBtn, fixBtn]),
      ]),
      h('div', { class: 'card-body tight' }, [
        dep.need.length ? h('div', { class: 'alert alert-warn', style: { margin: '0 0 8px' } }, t('env.depsNeed', { n: dep.need.length })) : null,
        broken.length
          ? h('div', { class: 'alert alert-err', style: { margin: '0 0 8px' } }, [
            h('div', null, t('env.depsBroken')),
            ...broken.map((c) => h('div', { class: 'mono', style: { fontSize: '12px' } }, `${c.type} ${c.version}：${c.error || ''}`)),
          ])
          : h('div', { class: 'alert alert-info', style: { margin: '0 0 8px' } }, t('env.depsAllOk')),
        table([
          { title: t('env.col.runtimeGen'), width: '170px', render: (r) => r.label },
          { title: t('env.col.arch'), width: '80px', render: (r) => r.arch },
          { title: t('env.col.installedVer'), width: '150px', render: (r) => (r.present ? (r.version || '—') : h('span', { class: 'tag tag-red' }, t('env.depsNotInstalled'))) },
          { title: t('env.col.bundledVer'), width: '150px', render: (r) => r.bundled || '—' },
          { title: t('env.col.depState'), width: '120px', render: (r) => h('span', { class: 'tag ' + (r.need ? 'tag-orange' : (r.present ? 'tag-green' : '')) }, r.need ? t('env.depsNeedTag') : (r.present ? t('env.depsOk') : t('env.depsNotInstalled'))) },
          { title: t('env.col.errMsg'), render: (r) => (r.versions.length ? h('span', { class: 'sub' }, r.versions.join('、')) : '—') },
          { title: t('env.col.actions'), align: 'right', render: (r) => installBtn(r) },
        ], dep.runtimes),
        dep.unsupported.length
          ? h('div', { class: 'form-help', style: { marginTop: '8px' } }, [
            t('env.depsManual') + '：',
            dep.unsupported.map((c) => `${c.type} ${c.version}`).join('、'),
          ])
          : null,
      ]),
    ]);
  }

  // ---------------------------------------------------------------- PHP 弹窗

  function openPool(p, ctx) {
    const portIn = input({ type: 'number', value: String(p.pool.basePort) });
    const workersIn = input({ type: 'number', min: 1, max: 32, value: String(p.pool.total) });

    const saveBtn = h('button', { class: 'btn btn-primary' }, t('env.save'));
    saveBtn.onclick = busy(saveBtn, async () => {
      const r = await call(api.php.updatePool, p.version, Number(portIn.value), Number(workersIn.value));
      ok(r.needRestart ? t('env.poolSavedRestart') : t('env.poolSaved'));
      m.close();
      ctx.refresh();
    });

    const m = modal({
      title: t('env.poolTitle', { version: p.version }),
      body: h('div', null, [
        h('div', { class: 'alert alert-info' }, t('env.poolInfo')),
        field(t('env.poolBasePort'), portIn, t('env.poolBasePortHelp', {
          from: p.pool.basePort,
          to: p.pool.basePort + p.pool.total - 1,
          n: p.pool.total,
        }), true),
        field(t('env.poolWorkers'), workersIn, t('env.poolWorkersHelp'), true),
      ]),
      foot: [h('button', { class: 'btn', onClick: () => m.close() }, t('env.cancel')), saveBtn],
    });
  }

  /** php.ini 常用项的中文说明，与主进程 INI_PARAMS 的键一一对应 */
  const PARAM_HINT = {
    memory_limit: '单个请求可用的内存上限',
    upload_max_filesize: '单个上传文件的大小上限',
    post_max_size: 'POST 数据大小上限，需不小于上传限制',
    max_execution_time: '脚本最长执行秒数',
    max_input_time: '解析请求数据的最长秒数',
    max_file_uploads: '一次请求最多上传的文件数',
    default_socket_timeout: '套接字超时秒数',
    'session.gc_maxlifetime': '会话有效期秒数',
    'date.timezone': '默认时区',
    display_errors: '是否把错误直接输出到页面',
    'opcache.enable': '开启 OPcache 加速',
    'opcache.memory_consumption': 'OPcache 占用内存（MB）',
    'opcache.max_accelerated_files': 'OPcache 可缓存的脚本数',
    'opcache.revalidate_freq': 'OPcache 检查文件变更的间隔秒数',
  };

  async function openParams(version) {
    const { params, defs } = await call(api.php.params, version);
    const inputs = {};
    const rows = defs.map((d) => {
      const i = input({ value: params[d.key] !== undefined ? params[d.key] : d.def });
      inputs[d.key] = i;
      return field(d.key, i, PARAM_HINT[d.key] || '');
    });

    const saveBtn = h('button', { class: 'btn btn-primary' }, t('env.save'));
    saveBtn.onclick = busy(saveBtn, async () => {
      const patch = {};
      for (const [k, i] of Object.entries(inputs)) patch[k] = i.value.trim();
      await call(api.php.setParams, version, patch);
      ok(t('env.paramsSaved'));
      m.close();
    });

    const m = modal({
      title: t('env.paramsTitle', { version }),
      wide: true,
      body: h('div', null, [
        h('div', { class: 'form-help', style: { marginBottom: '8px' } }, t('env.paramsHelp')),
        h('div', { class: 'grid grid-2' }, rows),
      ]),
      foot: [h('button', { class: 'btn', onClick: () => m.close() }, t('env.cancel')), saveBtn],
    });
  }

  async function openExtensions(version) {
    const exts = await call(api.php.extensions, version);
    const box = h('div', { class: 'checkbox-grid' });
    if (!exts.length) box.appendChild(h('span', { class: 'muted' }, t('env.extNone')));

    for (const e of exts) {
      const chk = h('input', { type: 'checkbox' });
      chk.checked = e.enabled;
      chk.dataset.file = e.file;
      box.appendChild(h('label', { class: 'checkbox-item' }, [chk, e.name]));
    }

    const saveBtn = h('button', { class: 'btn btn-primary' }, t('env.extSave'));
    saveBtn.onclick = busy(saveBtn, async () => {
      const files = [...box.querySelectorAll('input[type=checkbox]')].filter((c) => c.checked).map((c) => c.dataset.file);
      await call(api.php.setExtensions, version, files);
      ok(t('env.extSaved'));
      m.close();
    });

    const m = modal({
      title: t('env.extTitle', { version }),
      wide: true,
      body: h('div', null, [
        h('div', { class: 'form-help', style: { marginBottom: '8px' } }, t('env.extHelp')),
        box,
      ]),
      foot: [h('button', { class: 'btn', onClick: () => m.close() }, t('env.cancel')), saveBtn],
    });
  }

  async function openPhpInfo(version) {
    const info = await call(api.php.info, version);
    const m = modal({
      title: t('env.infoTitle', { version }),
      wide: true,
      body: h('div', null, [
        info.ok
          ? h('div', { class: 'grid grid-3', style: { marginBottom: '12px' } }, [
            h('div', { class: 'stat' }, [h('div', { class: 'stat-label' }, t('env.infoVersion')), h('div', { class: 'stat-value' }, info.version)]),
            h('div', { class: 'stat' }, [h('div', { class: 'stat-label' }, t('env.infoBits')), h('div', { class: 'stat-value' }, t('env.infoBitsValue', { n: info.bits }))]),
            h('div', { class: 'stat' }, [h('div', { class: 'stat-label' }, t('env.infoSsl')), h('div', { class: 'stat-value' }, info.openssl ? t('env.infoOn') : t('env.infoOff'))]),
          ])
          : h('div', { class: 'alert alert-err' }, info.error || t('env.infoFailed')),
        h('div', { class: 'code-view' }, info.raw || ''),
      ]),
      foot: [h('button', { class: 'btn btn-primary', onClick: () => m.close() }, t('env.close'))],
    });
  }

  window.DCPages.env = { get title() { return t('page.env'); }, render };
})();
