/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 首页：服务状态总览、一键启停、已装环境速览、站点列表。
 */

(function () {
  'use strict';

  const { h, clear, call, ok, err, busy, table, fmtUptime } = window.UI;
  const { t } = window.I18N;
  const api = window.dcpanel;
  window.DCPages = window.DCPages || {};

  window.I18N.add({
    'dash.webSvc': 'Web 服务',
    'dash.webSvcNote': 'Nginx / MySQL / MariaDB / Redis',
    'dash.phpPool': 'PHP 进程池',
    'dash.phpPoolNote': '已启动 / 已安装版本',
    'dash.sites': '站点',
    'dash.sitesNote': '{n} 个已启用',
    'dash.appProc': '应用进程',
    'dash.appProcNote': 'Node / Go / Java / Python',
    'dash.svc': '服务',
    'dash.svcSub': '　端口可在「设置」中修改',
    'dash.stopAll': '全部停止',
    'dash.stopAllConfirm': '将停止全部服务（PHP 进程池、应用站点、Nginx、数据库、Redis），确定继续？',
    'dash.stopAllDone': '已停止全部服务',
    'dash.startAll': '全部启动',
    'dash.startAllDone': '已启动全部服务',
    'dash.someFailed': '部分服务未能启动：\n{list}',
    'dash.phpPoolSub': '　php-cgi 实例组，由 Nginx upstream 负载均衡',
    'dash.phpRunning': '运行中 {run} / {total}',
    'dash.env': '已安装环境',
    'dash.envTotal': '共 {n} 个版本',
    'dash.sitesTotal': '共 {n} 个',
    'dash.col.service': '服务',
    'dash.col.version': '版本',
    'dash.col.port': '端口',
    'dash.col.pid': 'PID',
    'dash.col.uptime': '运行时长',
    'dash.col.status': '状态',
    'dash.col.actions': '操作',
    'dash.col.phpVersion': 'PHP 版本',
    'dash.col.procs': '进程',
    'dash.col.env': '环境',
    'dash.col.count': '版本数',
    'dash.col.installed': '已安装版本',
    'dash.col.domain': '域名',
    'dash.col.type': '类型',
    'dash.col.runtime': '运行时',
    'dash.notInstalled': '未安装',
    'dash.disabled': '已停用',
    'dash.start': '启动',
    'dash.stop': '停止',
    'dash.reload': '重载',
    'dash.started': '{name} 已启动',
    'dash.stopped': '{name} 已停止',
    'dash.restart': '重启',
    'dash.restarted': '{name} 已重启',
    'dash.nginxReloaded': 'Nginx 已重载',
    'dash.poolStarted': 'PHP {version} 进程池已启动',
    'dash.poolStopped': 'PHP {version} 进程池已停止',
    'dash.poolRestarted': 'PHP {version} 进程池已重启',
    'dash.noPhp': '尚未安装 PHP',
    'dash.noSites': '还没有站点，去「网站」页新建一个',
    'dash.andMore': '{domain} 等 {n} 个',
    'common.running': '运行中',
    'common.stopped': '已停止',
  }, {
    'dash.webSvc': 'Web services',
    'dash.webSvcNote': 'Nginx / MySQL / MariaDB / Redis',
    'dash.phpPool': 'PHP pools',
    'dash.phpPoolNote': 'started / installed versions',
    'dash.sites': 'Sites',
    'dash.sitesNote': '{n} enabled',
    'dash.appProc': 'App processes',
    'dash.appProcNote': 'Node / Go / Java / Python',
    'dash.svc': 'Services',
    'dash.svcSub': '  Ports can be changed in Settings',
    'dash.stopAll': 'Stop all',
    'dash.stopAllConfirm': 'This stops every service (PHP pools, app sites, Nginx, databases, Redis). Continue?',
    'dash.stopAllDone': 'All services stopped',
    'dash.startAll': 'Start all',
    'dash.startAllDone': 'All services started',
    'dash.someFailed': 'Some services failed to start:\n{list}',
    'dash.phpPoolSub': '  A group of php-cgi instances load-balanced by the Nginx upstream',
    'dash.phpRunning': 'running {run} / {total}',
    'dash.env': 'Installed environments',
    'dash.envTotal': '{n} versions in total',
    'dash.sitesTotal': '{n} in total',
    'dash.col.service': 'Service',
    'dash.col.version': 'Version',
    'dash.col.port': 'Port',
    'dash.col.pid': 'PID',
    'dash.col.uptime': 'Uptime',
    'dash.col.status': 'Status',
    'dash.col.actions': 'Actions',
    'dash.col.phpVersion': 'PHP version',
    'dash.col.procs': 'Processes',
    'dash.col.env': 'Environment',
    'dash.col.count': 'Versions',
    'dash.col.installed': 'Installed versions',
    'dash.col.domain': 'Domain',
    'dash.col.type': 'Type',
    'dash.col.runtime': 'Runtime',
    'dash.notInstalled': 'Not installed',
    'dash.disabled': 'Disabled',
    'dash.start': 'Start',
    'dash.stop': 'Stop',
    'dash.reload': 'Reload',
    'dash.started': '{name} started',
    'dash.stopped': '{name} stopped',
    'dash.restart': 'Restart',
    'dash.restarted': '{name} restarted',
    'dash.nginxReloaded': 'Nginx reloaded',
    'dash.poolStarted': 'PHP {version} pool started',
    'dash.poolStopped': 'PHP {version} pool stopped',
    'dash.poolRestarted': 'PHP {version} pool restarted',
    'dash.noPhp': 'No PHP installed yet',
    'dash.noSites': 'No sites yet, create one on the Sites page',
    'dash.andMore': '{domain} and {n} more',
    'common.running': 'Running',
    'common.stopped': 'Stopped',
  });

  const ENV_LABEL = {
    php: 'PHP', nginx: 'Nginx', mysql: 'MySQL', mariadb: 'MariaDB', redis: 'Redis',
    node: 'Node.js', go: 'Go', java: 'Java', python: 'Python',
  };

  function stat(label, value, note) {
    return h('div', { class: 'stat' }, [
      h('div', { class: 'stat-label' }, label),
      h('div', { class: 'stat-value' }, value),
      note ? h('div', { class: 'stat-note' }, note) : null,
    ]);
  }

  function runningTag(on) {
    return h('span', { class: 'tag ' + (on ? 'tag-green' : '') }, on ? t('common.running') : t('common.stopped'));
  }

  async function render(host, ctx) {
    const [ov, env, sites] = await Promise.all([
      call(api.services.overview),
      call(api.env.list),
      call(api.sites.list),
    ]);

    // ---------------------------------------------------------- 统计
    const svcCount = [ov.nginx, ov.mysql, ov.mariadb, ov.redis].filter((s) => s.running).length;
    const phpRunning = ov.phpPools.filter((p) => p.active).length;
    host.appendChild(h('div', { class: 'grid grid-4', style: { marginBottom: '16px' } }, [
      stat(t('dash.webSvc'), `${svcCount} / 4`, t('dash.webSvcNote')),
      stat(t('dash.phpPool'), `${phpRunning} / ${ov.phpPools.length}`, t('dash.phpPoolNote')),
      stat(t('dash.sites'), String(sites.length), t('dash.sitesNote', { n: sites.filter((s) => s.enabled).length })),
      stat(t('dash.appProc'), String(ov.appSites.filter((s) => s.running).length), t('dash.appProcNote')),
    ]));

    // ---------------------------------------------------------- 服务
    const rows = [
      { key: 'nginx', label: 'Nginx', s: ov.nginx, start: () => api.nginx.start(), stop: () => api.nginx.stop(), restart: () => api.nginx.restart(), extra: () => api.nginx.reload(), extraLabel: t('dash.reload') },
      { key: 'mysql', label: 'MySQL', s: ov.mysql, start: () => api.db.start('mysql'), stop: () => api.db.stop('mysql'), restart: () => api.db.restart('mysql') },
      { key: 'mariadb', label: 'MariaDB', s: ov.mariadb, start: () => api.db.start('mariadb'), stop: () => api.db.stop('mariadb'), restart: () => api.db.restart('mariadb') },
      { key: 'redis', label: 'Redis', s: ov.redis, start: () => api.redis.start(), stop: () => api.redis.stop(), restart: () => api.redis.restart() },
    ];

    const startAllBtn = h('button', { class: 'btn btn-primary' }, t('dash.startAll'));
    startAllBtn.onclick = busy(startAllBtn, async () => {
      const res = await call(api.services.startAll);
      const failed = res.filter((r) => !r.ok);
      if (failed.length) err(new Error(t('dash.someFailed', { list: failed.map((f) => `${f.name}：${f.error}`).join('\n') })));
      else ok(t('dash.startAllDone'));
      ctx.refresh();
    });

    const stopAllBtn = h('button', {
      class: 'btn btn-danger',
      onClick: async () => {
        if (!await window.UI.confirmDialog(t('dash.stopAllConfirm'), { okText: t('dash.stopAll'), danger: true })) return;
        await call(api.services.stopAll);
        ok(t('dash.stopAllDone'));
        ctx.refresh();
      },
    }, t('dash.stopAll'));

    const svcCard = h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('div', null, [h('span', { class: 'card-title' }, t('dash.svc')), h('span', { class: 'card-sub' }, t('dash.svcSub'))]),
        h('div', { class: 'btn-group' }, [startAllBtn, stopAllBtn]),
      ]),
      h('div', { class: 'card-body tight' }, table([
        { title: t('dash.col.service'), width: '140px', render: (r) => h('span', null, [h('span', { class: 'dot ' + (r.s.running ? 'on' : 'off') }), r.label]) },
        { title: t('dash.col.version'), width: '120px', render: (r) => r.s.version || t('dash.notInstalled') },
        { title: t('dash.col.port'), width: '90px', render: (r) => (r.s.port ? String(r.s.port) : '—') },
        { title: t('dash.col.pid'), width: '90px', render: (r) => (r.s.pid ? String(r.s.pid) : '—') },
        { title: t('dash.col.uptime'), width: '110px', render: (r) => (r.s.running ? fmtUptime(r.s.startedAt) : '—') },
        { title: t('dash.col.status'), width: '90px', render: (r) => runningTag(r.s.running) },
        {
          title: t('dash.col.actions'), align: 'right', render: (r) => {
            const startBtn = h('button', { class: 'btn btn-sm btn-primary' }, t('dash.start'));
            const stopBtn = h('button', { class: 'btn btn-sm' }, t('dash.stop'));
            const restartBtn = h('button', { class: 'btn btn-sm' }, t('dash.restart'));
            startBtn.onclick = busy(startBtn, async () => {
              await call(r.start);
              ok(t('dash.started', { name: r.label }));
              ctx.refresh();
            });
            stopBtn.onclick = busy(stopBtn, async () => {
              await call(r.stop);
              ok(t('dash.stopped', { name: r.label }));
              ctx.refresh();
            });
            restartBtn.onclick = busy(restartBtn, async () => {
              await call(r.restart);
              ok(t('dash.restarted', { name: r.label }));
              ctx.refresh();
            });
            startBtn.disabled = r.s.running;
            stopBtn.disabled = !r.s.running;

            const group = [startBtn, stopBtn, restartBtn];
            if (r.extra) {
              const reloadBtn = h('button', { class: 'btn btn-sm' }, r.extraLabel);
              reloadBtn.onclick = busy(reloadBtn, async () => {
                await call(r.extra);
                ok(t('dash.nginxReloaded'));
                ctx.refresh();
              });
              reloadBtn.disabled = !r.s.running;
              group.push(reloadBtn);
            }
            return h('div', { class: 'btn-group' }, group);
          },
        },
      ], rows)),
    ]);
    host.appendChild(svcCard);

    // ---------------------------------------------------------- PHP 进程池
    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('div', null, [h('span', { class: 'card-title' }, t('dash.phpPool')), h('span', { class: 'card-sub' }, t('dash.phpPoolSub'))]),
        h('span', { class: 'sub' }, t('dash.phpRunning', { run: phpRunning, total: ov.phpPools.length })),
      ]),
      h('div', { class: 'card-body tight' }, table([
        { title: t('dash.col.phpVersion'), width: '120px', render: (p) => p.version },
        { title: t('dash.col.port'), render: (p) => h('span', { class: 'mono' }, p.workers.map((w) => w.port).join(', ')) },
        { title: t('dash.col.procs'), width: '110px', render: (p) => `${p.running} / ${p.total}` },
        { title: 'upstream', width: '150px', render: (p) => h('span', { class: 'mono' }, p.upstream) },
        { title: t('dash.col.status'), width: '90px', render: (p) => runningTag(p.active) },
        {
          title: t('dash.col.actions'), align: 'right', render: (p) => {
            const startBtn = h('button', { class: 'btn btn-sm btn-primary' }, t('dash.start'));
            const stopBtn = h('button', { class: 'btn btn-sm' }, t('dash.stop'));
            const restartBtn = h('button', { class: 'btn btn-sm' }, t('dash.restart'));
            startBtn.onclick = busy(startBtn, async () => { await call(api.php.startPool, p.version); ok(t('dash.poolStarted', { version: p.version })); ctx.refresh(); });
            stopBtn.onclick = busy(stopBtn, async () => { await call(api.php.stopPool, p.version); ok(t('dash.poolStopped', { version: p.version })); ctx.refresh(); });
            restartBtn.onclick = busy(restartBtn, async () => { await call(api.php.restartPool, p.version); ok(t('dash.poolRestarted', { version: p.version })); ctx.refresh(); });
            startBtn.disabled = p.running === p.total;
            stopBtn.disabled = p.running === 0;
            return h('div', { class: 'btn-group' }, [startBtn, stopBtn, restartBtn]);
          },
        },
      ], ov.phpPools, t('dash.noPhp'))),
    ]));

    // ---------------------------------------------------------- 环境速览
    const envRows = Object.keys(ENV_LABEL).map((type) => {
      const v = type === 'php' ? env.php.map((x) => x.version) : env[type];
      return { type, label: ENV_LABEL[type], count: v.length, versions: v };
    });
    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('span', { class: 'card-title' }, t('dash.env')),
        h('span', { class: 'sub' }, t('dash.envTotal', { n: envRows.reduce((n, r) => n + r.count, 0) })),
      ]),
      h('div', { class: 'card-body tight' }, table([
        { title: t('dash.col.env'), width: '140px', render: (r) => r.label },
        { title: t('dash.col.count'), width: '80px', render: (r) => String(r.count) },
        {
          title: t('dash.col.installed'),
          render: (r) => (r.versions.length
            ? h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px' } }, r.versions.map((v) => h('span', { class: 'tag tag-blue' }, v)))
            : h('span', { class: 'muted' }, t('dash.notInstalled'))),
        },
      ], envRows)),
    ]));

    // ---------------------------------------------------------- 站点
    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('span', { class: 'card-title' }, t('dash.sites')),
        h('span', { class: 'sub' }, t('dash.sitesTotal', { n: sites.length })),
      ]),
      h('div', { class: 'card-body tight' }, table([
        {
          title: t('dash.col.domain'),
          render: (s) => {
            const list = s.domains || [];
            return h('span', { class: 'mono' }, list.length > 1 ? t('dash.andMore', { domain: list[0].domain, n: list.length }) : (list[0] ? list[0].domain : ''));
          },
        },
        { title: t('dash.col.type'), width: '100px', render: (s) => h('span', { class: 'tag' }, s.typeLabel) },
        { title: t('dash.col.runtime'), width: '130px', render: (s) => (s.type === 'php' ? `PHP ${s.phpVersion}` : `${s.typeLabel} ${s.runtimeVersion}`) },
        { title: t('dash.col.status'), width: '90px', render: (s) => (s.enabled ? runningTag(s.status.running) : h('span', { class: 'tag' }, t('dash.disabled'))) },
      ], sites, t('dash.noSites'))),
    ]));
  }

  window.DCPages.dashboard = { get title() { return t('page.dashboard'); }, render };
})();
