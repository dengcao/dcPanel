/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 服务页：Nginx / MySQL / MariaDB / Redis / PHP 进程池 / 应用站点
 * 的启动与停止，全部受管进程清单，以及日志查看。
 */

(function () {
  'use strict';

  const { h, clear, call, ok, err, busy, confirmDialog, table, fmtUptime } = window.UI;
  const { t } = window.I18N;
  const api = window.dcpanel;
  window.DCPages = window.DCPages || {};

  window.I18N.add({
    'svc.base': '基础服务',
    'svc.baseSub': '　面板关闭后服务继续运行，退出面板时自动停止',
    'svc.stopAll': '全部停止',
    'svc.stopAllConfirm': '将停止全部服务（PHP 进程池、应用站点、Nginx、数据库、Redis），确定继续？',
    'svc.stopAllDone': '已停止全部服务',
    'svc.startAll': '全部启动',
    'svc.restartAll': '全部重启',
    'svc.startAllDone': '已启动全部服务',
    'svc.restartAllDone': '已重启全部服务',
    'svc.someFailed': '部分服务未能启动：\n{list}',
    'svc.sitePools': '站点独立进程池',
    'svc.sitePoolsCount': '共 {n} 个',
    'svc.sitePoolStarted': '站点「{name}」的独立进程池已启动',
    'svc.sitePoolStopped': '站点「{name}」的独立进程池已停止',
    'svc.sitePoolRestarted': '站点「{name}」的独立进程池已重启',
    'svc.noSitePools': '还没有申请独立进程的 PHP 站点',
    'svc.clear': '清空',
    'svc.clearConfirm': '将清空当前选中的日志文件内容，确定继续？',
    'svc.cleared': '日志已清空',
    'svc.col.service': '服务',
    'svc.col.version': '版本',
    'svc.col.port': '端口',
    'svc.col.pid': 'PID',
    'svc.col.uptime': '运行时长',
    'svc.col.status': '状态',
    'svc.col.actions': '操作',
    'svc.notInstalled': '未安装',
    'svc.start': '启动',
    'svc.stop': '停止',
    'svc.reload': '重载',
    'svc.test': '校验配置',
    'svc.started': '{name} 已启动',
    'svc.stopped': '{name} 已停止',
    'svc.restarted': '{name} 已重启',
    'svc.nginxReloaded': 'Nginx 已重载',
    'svc.testOk': '配置校验通过',
    'svc.testFailed': '配置校验失败：\n{output}',
    'svc.phpPools': 'PHP 进程池',
    'svc.phpPoolsCount': '运行中 {run} / {total}',
    'svc.col.php': 'PHP',
    'svc.col.procs': '进程',
    'svc.poolStarted': 'PHP {version} 已启动',
    'svc.poolStopped': 'PHP {version} 已停止',
    'svc.poolRestarted': 'PHP {version} 已重启',
    'svc.noPhp': '尚未安装 PHP',
    'svc.appSites': '应用站点进程',
    'svc.appSitesCount': '共 {n} 个',
    'svc.col.site': '站点',
    'svc.col.type': '类型',
    'svc.notRunning': '未运行',
    'svc.restart': '重启',
    'svc.siteStarted': '已启动',
    'svc.siteStopped': '已停止',
    'svc.siteRestarted': '已重启',
    'svc.noAppSites': '还没有 Node / Go / Java / Python 站点',
    'svc.procs': '受管进程',
    'svc.procsCount': '共 {n} 个',
    'svc.col.id': '标识',
    'svc.col.exe': '可执行文件',
    'svc.col.started': '启动于',
    'svc.ago': '{time}前',
    'svc.noProcs': '当前没有运行中的受管进程',
    'svc.logs': '日志',
    'svc.read': '读取',
    'svc.openDir': '打开所在目录',
    'svc.logPick': '选择日志文件后点击「读取」',
    'svc.logEmpty': '（文件为空或尚未生成）',
    'svc.log.nginxErr': 'Nginx 错误日志',
    'svc.log.nginxAcc': 'Nginx 访问日志',
    'svc.log.panelErr': '面板（phpMyAdmin）错误日志',
    'svc.log.mysqlErr': 'MySQL 错误日志',
    'svc.log.mariadbErr': 'MariaDB 错误日志',
    'svc.log.redis': 'Redis 日志',
    'common.running': '运行中',
    'common.stopped': '已停止',
  }, {
    'svc.base': 'Core services',
    'svc.baseSub': '  Services keep running when the window is closed and stop when the panel quits',
    'svc.stopAll': 'Stop all',
    'svc.stopAllConfirm': 'This stops every service (PHP pools, app sites, Nginx, databases, Redis). Continue?',
    'svc.stopAllDone': 'All services stopped',
    'svc.startAll': 'Start all',
    'svc.restartAll': 'Restart all',
    'svc.startAllDone': 'All services started',
    'svc.restartAllDone': 'All services restarted',
    'svc.someFailed': 'Some services failed to start:\n{list}',
    'svc.sitePools': 'Dedicated site pools',
    'svc.sitePoolsCount': '{n} in total',
    'svc.sitePoolStarted': 'Dedicated pool of site "{name}" started',
    'svc.sitePoolStopped': 'Dedicated pool of site "{name}" stopped',
    'svc.sitePoolRestarted': 'Dedicated pool of site "{name}" restarted',
    'svc.noSitePools': 'No PHP site has a dedicated pool yet',
    'svc.clear': 'Clear',
    'svc.clearConfirm': 'This empties the selected log file. Continue?',
    'svc.cleared': 'Log cleared',
    'svc.col.service': 'Service',
    'svc.col.version': 'Version',
    'svc.col.port': 'Port',
    'svc.col.pid': 'PID',
    'svc.col.uptime': 'Uptime',
    'svc.col.status': 'Status',
    'svc.col.actions': 'Actions',
    'svc.notInstalled': 'Not installed',
    'svc.start': 'Start',
    'svc.stop': 'Stop',
    'svc.reload': 'Reload',
    'svc.test': 'Test config',
    'svc.started': '{name} started',
    'svc.stopped': '{name} stopped',
    'svc.restarted': '{name} restarted',
    'svc.nginxReloaded': 'Nginx reloaded',
    'svc.testOk': 'Configuration test passed',
    'svc.testFailed': 'Configuration test failed:\n{output}',
    'svc.phpPools': 'PHP process pools',
    'svc.phpPoolsCount': 'running {run} / {total}',
    'svc.col.php': 'PHP',
    'svc.col.procs': 'Processes',
    'svc.poolStarted': 'PHP {version} started',
    'svc.poolStopped': 'PHP {version} stopped',
    'svc.poolRestarted': 'PHP {version} restarted',
    'svc.noPhp': 'No PHP installed yet',
    'svc.appSites': 'App site processes',
    'svc.appSitesCount': '{n} in total',
    'svc.col.site': 'Site',
    'svc.col.type': 'Type',
    'svc.notRunning': 'Not running',
    'svc.restart': 'Restart',
    'svc.siteStarted': 'Started',
    'svc.siteStopped': 'Stopped',
    'svc.siteRestarted': 'Restarted',
    'svc.noAppSites': 'No Node / Go / Java / Python sites yet',
    'svc.procs': 'Managed processes',
    'svc.procsCount': '{n} in total',
    'svc.col.id': 'ID',
    'svc.col.exe': 'Executable',
    'svc.col.started': 'Started',
    'svc.ago': '{time} ago',
    'svc.noProcs': 'No managed process is running',
    'svc.logs': 'Logs',
    'svc.read': 'Read',
    'svc.openDir': 'Open folder',
    'svc.logPick': 'Pick a log file and click "Read"',
    'svc.logEmpty': '(the file is empty or has not been created yet)',
    'svc.log.nginxErr': 'Nginx error log',
    'svc.log.nginxAcc': 'Nginx access log',
    'svc.log.panelErr': 'Panel (phpMyAdmin) error log',
    'svc.log.mysqlErr': 'MySQL error log',
    'svc.log.mariadbErr': 'MariaDB error log',
    'svc.log.redis': 'Redis log',
    'common.running': 'Running',
    'common.stopped': 'Stopped',
  });

  async function render(host, ctx) {
    const [ov, info] = await Promise.all([call(api.services.overview), call(api.app.info)]);

    /** 全部启动 / 全部重启的结果里逐项记录成败，失败项集中提示 */
    function reportAll(res, doneMsg) {
      const failed = res.filter((r) => !r.ok);
      if (failed.length) err(new Error(t('svc.someFailed', { list: failed.map((f) => `${f.name}：${f.error}`).join('\n') })));
      else ok(doneMsg);
    }

    // ---------------------------------------------------------- 基础服务
    const rows = [
      { label: 'Nginx', s: ov.nginx, start: () => api.nginx.start(), stop: () => api.nginx.stop(), restart: () => api.nginx.restart(), reload: () => api.nginx.reload(), test: () => api.nginx.test() },
      { label: 'MySQL', s: ov.mysql, start: () => api.db.start('mysql'), stop: () => api.db.stop('mysql'), restart: () => api.db.restart('mysql') },
      { label: 'MariaDB', s: ov.mariadb, start: () => api.db.start('mariadb'), stop: () => api.db.stop('mariadb'), restart: () => api.db.restart('mariadb') },
      { label: 'Redis', s: ov.redis, start: () => api.redis.start(), stop: () => api.redis.stop(), restart: () => api.redis.restart() },
    ];

    const startAllBtn = h('button', { class: 'btn btn-primary' }, t('svc.startAll'));
    startAllBtn.onclick = busy(startAllBtn, async () => {
      reportAll(await call(api.services.startAll), t('svc.startAllDone'));
      ctx.refresh();
    });

    const restartAllBtn = h('button', { class: 'btn' }, t('svc.restartAll'));
    restartAllBtn.onclick = busy(restartAllBtn, async () => {
      if (!await confirmDialog(t('svc.restartAll') + '？', { okText: t('svc.restartAll') })) return;
      reportAll(await call(api.services.restartAll), t('svc.restartAllDone'));
      ctx.refresh();
    });

    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('div', null, [h('span', { class: 'card-title' }, t('svc.base')), h('span', { class: 'card-sub' }, t('svc.baseSub'))]),
        h('div', { class: 'btn-group' }, [
          startAllBtn,
          restartAllBtn,
          h('button', {
            class: 'btn btn-danger',
            onClick: async () => {
              if (!await confirmDialog(t('svc.stopAllConfirm'), { okText: t('svc.stopAll'), danger: true })) return;
              await call(api.services.stopAll);
              ok(t('svc.stopAllDone'));
              ctx.refresh();
            },
          }, t('svc.stopAll')),
        ]),
      ]),
      h('div', { class: 'card-body tight' }, table([
        { title: t('svc.col.service'), width: '150px', render: (r) => h('span', null, [h('span', { class: 'dot ' + (r.s.running ? 'on' : 'off') }), r.label]) },
        { title: t('svc.col.version'), width: '130px', render: (r) => r.s.version || t('svc.notInstalled') },
        { title: t('svc.col.port'), width: '90px', render: (r) => (r.s.port ? String(r.s.port) : '—') },
        { title: t('svc.col.pid'), width: '90px', render: (r) => (r.s.pid ? String(r.s.pid) : '—') },
        { title: t('svc.col.uptime'), width: '110px', render: (r) => (r.s.running ? fmtUptime(r.s.startedAt) : '—') },
        { title: t('svc.col.status'), width: '90px', render: (r) => h('span', { class: 'tag ' + (r.s.running ? 'tag-green' : '') }, r.s.running ? t('common.running') : t('common.stopped')) },
        {
          title: t('svc.col.actions'), align: 'right', render: (r) => {
            const startBtn = h('button', { class: 'btn btn-sm btn-primary' }, t('svc.start'));
            const stopBtn = h('button', { class: 'btn btn-sm' }, t('svc.stop'));
            const restartBtn = h('button', { class: 'btn btn-sm' }, t('svc.restart'));
            startBtn.onclick = busy(startBtn, async () => { await call(r.start); ok(t('svc.started', { name: r.label })); ctx.refresh(); });
            stopBtn.onclick = busy(stopBtn, async () => { await call(r.stop); ok(t('svc.stopped', { name: r.label })); ctx.refresh(); });
            restartBtn.onclick = busy(restartBtn, async () => { await call(r.restart); ok(t('svc.restarted', { name: r.label })); ctx.refresh(); });
            startBtn.disabled = r.s.running;
            stopBtn.disabled = !r.s.running;

            const group = [startBtn, stopBtn, restartBtn];
            if (r.reload) {
              const reloadBtn = h('button', { class: 'btn btn-sm' }, t('svc.reload'));
              reloadBtn.onclick = busy(reloadBtn, async () => { await call(r.reload); ok(t('svc.nginxReloaded')); ctx.refresh(); });
              reloadBtn.disabled = !r.s.running;
              group.push(reloadBtn);

              const testBtn = h('button', { class: 'btn btn-sm' }, t('svc.test'));
              testBtn.onclick = busy(testBtn, async () => {
                const res = await call(r.test);
                if (res.ok) ok(t('svc.testOk')); else err(new Error(t('svc.testFailed', { output: res.output })));
              });
              group.push(testBtn);
            }
            return h('div', { class: 'btn-group' }, group);
          },
        },
      ], rows)),
    ]));

    // ---------------------------------------------------------- PHP 进程池
    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('span', { class: 'card-title' }, t('svc.phpPools')),
        h('span', { class: 'sub' }, t('svc.phpPoolsCount', { run: ov.phpPools.filter((p) => p.active).length, total: ov.phpPools.length })),
      ]),
      h('div', { class: 'card-body tight' }, table([
        { title: t('svc.col.php'), width: '120px', render: (p) => p.version },
        { title: t('svc.col.port'), render: (p) => h('span', { class: 'mono' }, p.workers.map((w) => w.port).join(', ')) },
        { title: t('svc.col.procs'), width: '110px', render: (p) => `${p.running} / ${p.total}` },
        { title: t('svc.col.status'), width: '90px', render: (p) => h('span', { class: 'tag ' + (p.active ? 'tag-green' : '') }, p.active ? t('common.running') : t('common.stopped')) },
        {
          title: t('svc.col.actions'), align: 'right', render: (p) => {
            const startBtn = h('button', { class: 'btn btn-sm btn-primary' }, t('svc.start'));
            const stopBtn = h('button', { class: 'btn btn-sm' }, t('svc.stop'));
            const restartBtn = h('button', { class: 'btn btn-sm' }, t('svc.restart'));
            startBtn.onclick = busy(startBtn, async () => { await call(api.php.startPool, p.version); ok(t('svc.poolStarted', { version: p.version })); ctx.refresh(); });
            stopBtn.onclick = busy(stopBtn, async () => { await call(api.php.stopPool, p.version); ok(t('svc.poolStopped', { version: p.version })); ctx.refresh(); });
            restartBtn.onclick = busy(restartBtn, async () => { await call(api.php.restartPool, p.version); ok(t('svc.poolRestarted', { version: p.version })); ctx.refresh(); });
            startBtn.disabled = p.running === p.total;
            stopBtn.disabled = p.running === 0;
            return h('div', { class: 'btn-group' }, [startBtn, stopBtn, restartBtn]);
          },
        },
      ], ov.phpPools, t('svc.noPhp'))),
    ]));

    // ---------------------------------------------------------- 站点独立进程池
    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('span', { class: 'card-title' }, t('svc.sitePools')),
        h('span', { class: 'sub' }, t('svc.sitePoolsCount', { n: ov.sitePools.length })),
      ]),
      h('div', { class: 'card-body tight' }, table([
        { title: t('svc.col.site'), render: (p) => p.site.name },
        { title: t('svc.col.php'), width: '120px', render: (p) => p.version },
        { title: t('svc.col.port'), render: (p) => h('span', { class: 'mono' }, p.workers.map((w) => w.port).join(', ')) },
        { title: t('svc.col.procs'), width: '110px', render: (p) => `${p.running} / ${p.total}` },
        { title: t('svc.col.status'), width: '90px', render: (p) => h('span', { class: 'tag ' + (p.active ? 'tag-green' : '') }, p.active ? t('common.running') : t('common.stopped')) },
        {
          title: t('svc.col.actions'), align: 'right', render: (p) => {
            const startBtn = h('button', { class: 'btn btn-sm btn-primary' }, t('svc.start'));
            const stopBtn = h('button', { class: 'btn btn-sm' }, t('svc.stop'));
            const restartBtn = h('button', { class: 'btn btn-sm' }, t('svc.restart'));
            startBtn.onclick = busy(startBtn, async () => { await call(api.sites.startPool, p.site.id); ok(t('svc.sitePoolStarted', { name: p.site.name })); ctx.refresh(); });
            stopBtn.onclick = busy(stopBtn, async () => { await call(api.sites.stopPool, p.site.id); ok(t('svc.sitePoolStopped', { name: p.site.name })); ctx.refresh(); });
            restartBtn.onclick = busy(restartBtn, async () => { await call(api.sites.restartPool, p.site.id); ok(t('svc.sitePoolRestarted', { name: p.site.name })); ctx.refresh(); });
            startBtn.disabled = p.running === p.total;
            stopBtn.disabled = p.running === 0;
            return h('div', { class: 'btn-group' }, [startBtn, stopBtn, restartBtn]);
          },
        },
      ], ov.sitePools, t('svc.noSitePools'))),
    ]));

    // ---------------------------------------------------------- 应用站点
    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('span', { class: 'card-title' }, t('svc.appSites')),
        h('span', { class: 'sub' }, t('svc.appSitesCount', { n: ov.appSites.length })),
      ]),
      h('div', { class: 'card-body tight' }, table([
        { title: t('svc.col.site'), render: (s) => s.name },
        { title: t('svc.col.type'), width: '100px', render: (s) => h('span', { class: 'tag' }, s.type) },
        { title: t('svc.col.pid'), width: '90px', render: (s) => (s.pid ? String(s.pid) : '—') },
        { title: t('svc.col.uptime'), width: '110px', render: (s) => (s.running ? fmtUptime(s.startedAt) : '—') },
        { title: t('svc.col.status'), width: '90px', render: (s) => h('span', { class: 'tag ' + (s.running ? 'tag-green' : '') }, s.running ? t('common.running') : t('svc.notRunning')) },
        {
          title: t('svc.col.actions'), align: 'right', render: (s) => {
            const startBtn = h('button', { class: 'btn btn-sm btn-primary' }, t('svc.start'));
            const stopBtn = h('button', { class: 'btn btn-sm' }, t('svc.stop'));
            const restartBtn = h('button', { class: 'btn btn-sm' }, t('svc.restart'));
            startBtn.onclick = busy(startBtn, async () => { await call(api.sites.start, s.id); ok(t('svc.siteStarted')); ctx.refresh(); });
            stopBtn.onclick = busy(stopBtn, async () => { await call(api.sites.stop, s.id); ok(t('svc.siteStopped')); ctx.refresh(); });
            restartBtn.onclick = busy(restartBtn, async () => { await call(api.sites.restart, s.id); ok(t('svc.siteRestarted')); ctx.refresh(); });
            startBtn.disabled = s.running;
            stopBtn.disabled = !s.running;
            return h('div', { class: 'btn-group' }, [startBtn, stopBtn, restartBtn]);
          },
        },
      ], ov.appSites, t('svc.noAppSites'))),
    ]));

    // ---------------------------------------------------------- 受管进程
    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('span', { class: 'card-title' }, t('svc.procs')),
        h('span', { class: 'sub' }, t('svc.procsCount', { n: ov.processes.length })),
      ]),
      h('div', { class: 'card-body tight' }, table([
        { title: t('svc.col.id'), width: '200px', render: (p) => h('span', { class: 'mono' }, p.id) },
        { title: t('svc.col.pid'), width: '90px', render: (p) => String(p.pid) },
        { title: t('svc.col.exe'), render: (p) => h('span', { class: 'mono ellipsis', title: p.exe }, p.exe) },
        { title: t('svc.col.started'), width: '170px', render: (p) => t('svc.ago', { time: fmtUptime(p.startedAt) }) },
      ], ov.processes, t('svc.noProcs'))),
    ]));

    // ---------------------------------------------------------- 日志
    const logs = info.paths.logs;
    const files = [
      { label: t('svc.log.nginxErr'), path: `${logs}/nginx/error.log` },
      { label: t('svc.log.nginxAcc'), path: `${logs}/nginx/access.log` },
      { label: t('svc.log.panelErr'), path: `${logs}/nginx/panel-error.log` },
      { label: t('svc.log.mysqlErr'), path: `${logs}/db/mysql-error.log` },
      { label: t('svc.log.mariadbErr'), path: `${logs}/db/mariadb-error.log` },
      { label: t('svc.log.redis'), path: `${logs}/redis/redis.log` },
    ];

    const view = h('div', { class: 'code-view' }, t('svc.logPick'));
    const sel = h('select', { class: 'select', style: { maxWidth: '320px' } }, files.map((f) => h('option', { value: f.path }, f.label)));
    const readBtn = h('button', { class: 'btn btn-primary' }, t('svc.read'));
    readBtn.onclick = busy(readBtn, async () => {
      const text = await call(api.logs.tail, sel.value, 400);
      view.textContent = text || t('svc.logEmpty');
    });
    const openBtn = h('button', { class: 'btn' }, t('svc.openDir'));
    openBtn.onclick = () => api.app.openPath(logs);
    const clearBtn = h('button', { class: 'btn btn-danger' }, t('svc.clear'));
    clearBtn.onclick = busy(clearBtn, async () => {
      if (!await confirmDialog(t('svc.clearConfirm'), { okText: t('svc.clear'), danger: true })) return;
      await call(api.logs.clear, sel.value);
      view.textContent = t('svc.logEmpty');
      ok(t('svc.cleared'));
    });

    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('span', { class: 'card-title' }, t('svc.logs')),
        h('div', { class: 'btn-group' }, [sel, readBtn, clearBtn, openBtn]),
      ]),
      h('div', { class: 'card-body' }, view),
    ]));
  }

  window.DCPages.services = { get title() { return t('page.services'); }, render };
})();
