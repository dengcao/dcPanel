/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 网站管理：站点增删改查、伪静态规则、PHP 版本与扩展、
 * 以及 Node / Go / Java / Python 独立应用站点的版本与启动命令。
 */

(function () {
  'use strict';

  const { h, clear, call, ok, err, busy, modal, confirmDialog, table, field, input, select, textarea, fmtUptime } = window.UI;
  const { t } = window.I18N;
  const api = window.dcpanel;
  window.DCPages = window.DCPages || {};

  window.I18N.add({
    'sites.list': '站点列表',
    'sites.total': '　共 {n} 个',
    'sites.new': '+ 新建站点',
    'sites.col.domain': '域名',
    'sites.col.type': '类型',
    'sites.col.runtime': '运行时',
    'sites.col.root': '目录',
    'sites.col.status': '状态',
    'sites.col.actions': '操作',
    'sites.disabled': '已停用',
    'sites.pool': '进程池 {run}/{total}',
    'sites.poolDown': '进程池未启动',
    'sites.running': '运行中 {pid}',
    'sites.notRunning': '未运行',
    'sites.start': '启动',
    'sites.stop': '停止',
    'sites.restart': '重启',
    'sites.logs': '日志',
    'sites.edit': '编辑',
    'sites.disable': '停用',
    'sites.enable': '启用',
    'sites.delete': '删除',
    'sites.started': '已启动',
    'sites.stopped': '已停止',
    'sites.restarted': '已重启',
    'sites.disabledDone': '站点已停用',
    'sites.enabledDone': '站点已启用',
    'sites.deleted': '站点已删除',
    'sites.empty': '还没有站点，点击右上角「新建站点」开始部署',
    'sites.logsTitle': '{name} — 日志',
    'sites.loading': '读取中…',
    'sites.logsHelpPhp': 'PHP 站点没有独立进程日志。运行错误见「配置」页 php.ini 中 error_log 指向的文件。',
    'sites.logsHelpApp': '应用进程的标准输出与标准错误合并写入该文件。',
    'sites.clear': '清空',
    'sites.refresh': '刷新',
    'sites.close': '关闭',
    'sites.cleared': '已清空',
    'sites.noLogs': '（暂无日志）',
    'sites.readFailed': '读取失败：{msg}',
    'sites.delConfirmManaged': '确定删除站点「{name}」吗？\n\n域名：{domains}\n目录：{root}\n\n同时删除站点目录及其全部文件？',
    'sites.delConfirmKeep': '确定删除站点「{name}」吗？\n\n域名：{domains}\n目录：{root}\n\n该目录不在 data/sites 下，只会移除配置，文件保留。',
    'sites.editTitle': '编辑站点 — {name}',
    'sites.newTitle': '新建站点',
    'sites.namePlaceholder': '留空则使用第一个域名',
    'sites.rootPlaceholder': '留空则使用 data/sites/<名称>',
    'sites.rewritePlaceholder': '例如：\ntry_files $uri $uri/ /index.php?$query_string;',
    'sites.presetPick': '插入常用规则…',
    'sites.browse': '浏览',
    'sites.pickRoot': '选择站点目录',
    'sites.domainPlaceholder': 'example.com 或 localhost',
    'sites.certPlaceholder': '证书文件（.pem / .crt）',
    'sites.keyPlaceholder': '私钥文件（.key）',
    'sites.genCert': '生成临时证书',
    'sites.certNote': '已生成自签名证书，有效期至 {date}。浏览器会提示「不受信任」，可手动信任或换成自己的证书。',
    'sites.certHelp': '也可以点「浏览」选择已有的证书与私钥。',
    'sites.certPick': '选择已有证书',
    'sites.certPickHelp': '这里列出「证书」页里已登记或已签发的证书，选中后自动填入下面的文件路径。',
    'sites.certManual': '手动指定文件',
    'sites.certNone': '暂无证书',
    'sites.certNoneHelp': '还没有登记任何证书。去「证书」页申请或登记之后，就能在这里直接选用。',
    'sites.certGoPage': '去证书页',
    'sites.certExpired': '已过期',
    'sites.certPicked': '已选用证书「{name}」',
    'sites.pickCert': '选择 SSL 证书文件',
    'sites.pickKey': '选择 SSL 私钥文件',
    'sites.certFile': '证书文件',
    'sites.keyFile': '私钥文件',
    'sites.allFiles': '所有文件',
    'sites.remove': '移除',
    'sites.addDomain': '+ 添加域名',
    'sites.domainHint': '一个站点可绑定多个域名，每个域名都能单独开启 SSL 并指定自己的证书。启用 SSL 的域名会把 HTTP 请求自动跳转到 HTTPS。',
    'sites.noPhp': '未安装 PHP',
    'sites.notInstalledType': '未安装 {type}',
    'sites.extNone': '该版本没有 ext 目录或未解压扩展',
    'sites.extNote': '勾选后写入该版本的 php.ini，需重启该版本进程池才会生效。',
    'sites.fType': '站点类型',
    'sites.fTypeHelp': 'PHP 站点由 Nginx + php-cgi 承载；其余类型为独立常驻进程。',
    'sites.fName': '站点名称',
    'sites.fDomain': '域名',
    'sites.fRoot': '站点目录',
    'sites.fRootHelp': '留空则自动创建 data/sites/<站点名称>。PHP 站点会自动放一个 phpinfo 探针。',
    'sites.fPhp': 'PHP 版本',
    'sites.fPhpHelp': '站点由该版本的 php-cgi 进程池承载。',
    'sites.fExt': 'PHP 扩展',
    'sites.fRuntime': '运行时版本',
    'sites.fRuntimeHelp': '程序将以 {type} 所选版本的可执行文件启动。',
    'sites.fPort': '监听端口',
    'sites.fPortHelp': '应用只监听本机回环地址，Nginx 反向代理到该端口。',
    'sites.fCommand': '启动命令',
    'sites.fCommandHelp': '首词为 node / go / java / python 时会被替换为所选版本的实际路径；可用 {port} 占位当前端口。',
    'sites.fEnv': '环境变量',
    'sites.fEnvHelp': '可选。同时自动注入 PORT、DCPANEL_SITE 以及各运行时的 HOME / PATH。',
    'sites.fEnvPlaceholder': '每行一个 KEY=VALUE',
    'sites.fRewrite': '伪静态规则',
    'sites.rewriteHint': '规则会原样写入该站点 vhost 的 location / 块内（PHP 站点）。留空则使用默认的 try_files 规则。',
    'sites.fIndex': '默认首页',
    'sites.fIndexHelp': '多个用空格分隔，按顺序匹配。留空则沿用 Nginx 全局默认。',
    'sites.fExpire': '到期时间',
    'sites.expireNever': '永久',
    'sites.expireDate': '指定日期',
    'sites.fExpireHelp': '到期后站点停止响应并显示到期提示页，续期后自动恢复。',
    'sites.expired': '已到期',
    'sites.expireAt': '到期：{date}',
    'sites.fMaxBody': '上传大小上限',
    'sites.fReadTimeout': '读取超时（秒）',
    'sites.fSendTimeout': '发送超时（秒）',
    'sites.fConnectTimeout': '连接超时（秒）',
    'sites.fLimitsHelp': '留空则沿用 Nginx 全局参数。',
    'sites.fWorkers': '独立进程数',
    'sites.fWorkersHelp': '0 表示与其他站点共用该 PHP 版本的公共进程池；1 ~ 32 表示为本站点单独起一组 php-cgi 进程。',
    'sites.poolStart': '启动进程池',
    'sites.poolStop': '停止进程池',
    'sites.poolRestart': '重启进程池',
    'sites.poolStarted': '独立进程池已启动',
    'sites.poolStopped': '独立进程池已停止',
    'sites.poolRestarted': '独立进程池已重启',
    'sites.phpUnusableNote': '已排除 {n} 个在本机无法启动的 PHP 版本',
    'sites.cancel': '取消',
    'sites.save': '保存修改',
    'sites.create': '创建站点',
    'sites.updated': '站点已更新',
    'sites.created': '站点已创建',
    'rw.default': '默认（PHP 路由）',
    'rw.laravel': 'Laravel / ThinkPHP 5+',
    'rw.wordpress': 'WordPress',
    'rw.discuz': 'Discuz / 传统 CMS',
    'rw.noIndex': '去掉 index.php',
    'rw.static': '静态站点',
  }, {
    'sites.list': 'Sites',
    'sites.total': '  {n} in total',
    'sites.new': '+ New site',
    'sites.col.domain': 'Domain',
    'sites.col.type': 'Type',
    'sites.col.runtime': 'Runtime',
    'sites.col.root': 'Directory',
    'sites.col.status': 'Status',
    'sites.col.actions': 'Actions',
    'sites.disabled': 'Disabled',
    'sites.pool': 'Pool {run}/{total}',
    'sites.poolDown': 'Pool not started',
    'sites.running': 'Running {pid}',
    'sites.notRunning': 'Not running',
    'sites.start': 'Start',
    'sites.stop': 'Stop',
    'sites.restart': 'Restart',
    'sites.logs': 'Logs',
    'sites.edit': 'Edit',
    'sites.disable': 'Disable',
    'sites.enable': 'Enable',
    'sites.delete': 'Delete',
    'sites.started': 'Started',
    'sites.stopped': 'Stopped',
    'sites.restarted': 'Restarted',
    'sites.disabledDone': 'Site disabled',
    'sites.enabledDone': 'Site enabled',
    'sites.deleted': 'Site deleted',
    'sites.empty': 'No sites yet, click "New site" in the top right to deploy one',
    'sites.logsTitle': '{name} — logs',
    'sites.loading': 'Loading…',
    'sites.logsHelpPhp': 'PHP sites have no process log of their own. Runtime errors go to the file pointed at by error_log in php.ini on the Config page.',
    'sites.logsHelpApp': 'Standard output and standard error of the app process are merged into this file.',
    'sites.clear': 'Clear',
    'sites.refresh': 'Refresh',
    'sites.close': 'Close',
    'sites.cleared': 'Cleared',
    'sites.noLogs': '(no logs yet)',
    'sites.readFailed': 'Failed to read: {msg}',
    'sites.delConfirmManaged': 'Delete site "{name}"?\n\nDomains: {domains}\nDirectory: {root}\n\nThe site directory and all of its files will be deleted as well?',
    'sites.delConfirmKeep': 'Delete site "{name}"?\n\nDomains: {domains}\nDirectory: {root}\n\nThis directory is outside data/sites, only the configuration is removed and files are kept.',
    'sites.editTitle': 'Edit site — {name}',
    'sites.newTitle': 'New site',
    'sites.namePlaceholder': 'Empty means the first domain is used',
    'sites.rootPlaceholder': 'Empty means data/sites/<name>',
    'sites.rewritePlaceholder': 'For example:\ntry_files $uri $uri/ /index.php?$query_string;',
    'sites.presetPick': 'Insert a common rule…',
    'sites.browse': 'Browse',
    'sites.pickRoot': 'Select the site directory',
    'sites.domainPlaceholder': 'example.com or localhost',
    'sites.certPlaceholder': 'Certificate file (.pem / .crt)',
    'sites.keyPlaceholder': 'Private key file (.key)',
    'sites.genCert': 'Generate a temporary certificate',
    'sites.certNote': 'Self-signed certificate generated, valid until {date}. Browsers will warn that it is not trusted; trust it manually or replace it with your own.',
    'sites.certHelp': 'You can also click "Browse" to pick an existing certificate and key.',
    'sites.certPick': 'Use an existing certificate',
    'sites.certPickHelp': 'Lists the certificates registered or issued on the Certificates page; picking one fills in the file paths below.',
    'sites.certManual': 'Specify files manually',
    'sites.certNone': 'No certificate yet',
    'sites.certNoneHelp': 'No certificate is registered yet. Apply for or register one on the Certificates page, then pick it here.',
    'sites.certGoPage': 'Open Certificates',
    'sites.certExpired': 'expired',
    'sites.certPicked': 'Certificate "{name}" selected',
    'sites.pickCert': 'Select the SSL certificate file',
    'sites.pickKey': 'Select the SSL private key file',
    'sites.certFile': 'Certificate files',
    'sites.keyFile': 'Private key files',
    'sites.allFiles': 'All files',
    'sites.remove': 'Remove',
    'sites.addDomain': '+ Add domain',
    'sites.domainHint': 'A site can bind several domains, and each domain can enable SSL with its own certificate. Domains with SSL redirect HTTP requests to HTTPS automatically.',
    'sites.noPhp': 'No PHP installed',
    'sites.notInstalledType': '{type} is not installed',
    'sites.extNone': 'This version has no ext directory or the extensions are not extracted',
    'sites.extNote': 'Checked extensions are written to php.ini of this version; restart its process pool to apply.',
    'sites.fType': 'Site type',
    'sites.fTypeHelp': 'PHP sites are served by Nginx + php-cgi; the other types run as standalone long-lived processes.',
    'sites.fName': 'Site name',
    'sites.fDomain': 'Domain',
    'sites.fRoot': 'Site directory',
    'sites.fRootHelp': 'Empty means data/sites/<site name> is created. PHP sites get a phpinfo probe automatically.',
    'sites.fPhp': 'PHP version',
    'sites.fPhpHelp': 'The site is served by the php-cgi pool of this version.',
    'sites.fExt': 'PHP extensions',
    'sites.fRuntime': 'Runtime version',
    'sites.fRuntimeHelp': 'The program starts with the executable of the selected {type} version.',
    'sites.fPort': 'Listen port',
    'sites.fPortHelp': 'The app listens on the loopback address only; Nginx reverse-proxies to this port.',
    'sites.fCommand': 'Start command',
    'sites.fCommandHelp': 'A leading node / go / java / python is replaced with the real path of the selected version; use {port} as a placeholder for the port.',
    'sites.fEnv': 'Environment variables',
    'sites.fEnvHelp': 'Optional. PORT, DCPANEL_SITE and the HOME / PATH of each runtime are injected automatically.',
    'sites.fEnvPlaceholder': 'One KEY=VALUE per line',
    'sites.fRewrite': 'Rewrite rules',
    'sites.rewriteHint': 'The rules are written as-is into the location / block of the site vhost (PHP sites). Leave empty to use the default try_files rule.',
    'sites.fIndex': 'Default index',
    'sites.fIndexHelp': 'Space separated, matched in order. Leave empty to use the Nginx global default.',
    'sites.fExpire': 'Expiry',
    'sites.expireNever': 'Never',
    'sites.expireDate': 'On a date',
    'sites.fExpireHelp': 'An expired site stops responding and shows a notice page; it recovers automatically once renewed.',
    'sites.expired': 'Expired',
    'sites.expireAt': 'Expires: {date}',
    'sites.fMaxBody': 'Max upload size',
    'sites.fReadTimeout': 'Read timeout (s)',
    'sites.fSendTimeout': 'Send timeout (s)',
    'sites.fConnectTimeout': 'Connect timeout (s)',
    'sites.fLimitsHelp': 'Leave empty to use the Nginx global parameters.',
    'sites.fWorkers': 'Dedicated processes',
    'sites.fWorkersHelp': '0 shares the public pool of this PHP version; 1 to 32 starts a dedicated group of php-cgi processes for this site.',
    'sites.poolStart': 'Start pool',
    'sites.poolStop': 'Stop pool',
    'sites.poolRestart': 'Restart pool',
    'sites.poolStarted': 'Dedicated pool started',
    'sites.poolStopped': 'Dedicated pool stopped',
    'sites.poolRestarted': 'Dedicated pool restarted',
    'sites.phpUnusableNote': '{n} PHP versions that cannot start on this machine were excluded',
    'sites.cancel': 'Cancel',
    'sites.save': 'Save changes',
    'sites.create': 'Create site',
    'sites.updated': 'Site updated',
    'sites.created': 'Site created',
    'rw.default': 'Default (PHP routing)',
    'rw.laravel': 'Laravel / ThinkPHP 5+',
    'rw.wordpress': 'WordPress',
    'rw.discuz': 'Discuz / legacy CMS',
    'rw.noIndex': 'Remove index.php',
    'rw.static': 'Static site',
  });

  const TYPES = [
    { value: 'php', label: 'PHP' },
    { value: 'node', label: 'Node.js' },
    { value: 'go', label: 'Go' },
    { value: 'java', label: 'Java' },
    { value: 'python', label: 'Python' },
  ];

  /** 常用伪静态模板，插入 location / 块内 */
  const REWRITE_PRESETS = {
    'rw.default': 'try_files $uri $uri/ /index.php?$query_string;',
    'rw.laravel': 'try_files $uri $uri/ /index.php?$query_string;',
    'rw.wordpress': 'try_files $uri $uri/ /index.php?$query_string;\n\nlocation ~* ^/wp-(admin|includes|content)/ {\n    # 允许后台与静态资源\n}',
    'rw.discuz': 'if (!-e $request_filename) {\n    rewrite ^/(.*)$ /index.php?s=$1 last;\n}',
    'rw.noIndex': 'if ($request_uri ~* "^/index\\.php/") {\n    rewrite ^/index\\.php/(.*)$ /$1 permanent;\n}\ntry_files $uri $uri/ /index.php?$query_string;',
    'rw.static': 'try_files $uri $uri/ =404;',
  };

  function certFilters() {
    return [
      { name: t('sites.certFile'), extensions: ['pem', 'crt', 'cer', 'cer7'] },
      { name: t('sites.allFiles'), extensions: ['*'] },
    ];
  }
  function keyFilters() {
    return [
      { name: t('sites.keyFile'), extensions: ['key', 'pem'] },
      { name: t('sites.allFiles'), extensions: ['*'] },
    ];
  }

  // ---------------------------------------------------------------- 列表

  async function render(host, ctx) {
    const [sites, env] = await Promise.all([call(api.sites.list), call(api.env.list)]);
    const state = { sites, env };

    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('div', null, [
          h('span', { class: 'card-title' }, t('sites.list')),
          h('span', { class: 'card-sub' }, t('sites.total', { n: sites.length })),
        ]),
        h('button', { class: 'btn btn-primary', onClick: () => openForm(null, ctx, state) }, t('sites.new')),
      ]),
      h('div', { class: 'card-body tight' }, table([
        {
          title: t('sites.col.domain'), render: (s) => h('div', null, [
            ...(s.domains || []).map((d) => h('div', { class: 'domain-line' }, [h('span', { class: 'mono' }, d.domain), d.ssl ? h('span', { class: 'tag tag-green' }, 'SSL') : null])),
            s.expired ? h('div', { class: 'domain-line' }, h('span', { class: 'tag tag-red' }, t('sites.expired'))) : null,
            s.expireAt ? h('div', { class: 'domain-line' }, h('span', { class: 'sub' }, t('sites.expireAt', { date: new Date(s.expireAt).toISOString().slice(0, 10) }))) : null,
          ]),
        },
        { title: t('sites.col.type'), width: '90px', render: (s) => h('span', { class: 'tag' }, s.typeLabel) },
        {
          title: t('sites.col.runtime'), width: '140px', render: (s) => (s.type === 'php'
            ? h('span', null, `PHP ${s.phpVersion}`)
            : h('span', null, `${s.typeLabel} ${s.runtimeVersion}`)),
        },
        { title: t('sites.col.root'), render: (s) => h('span', { class: 'mono ellipsis', title: s.root }, s.root) },
        {
          title: t('sites.col.status'), width: '110px', render: (s) => {
            if (!s.enabled) return h('span', { class: 'tag' }, t('sites.disabled'));
            if (s.type === 'php') {
              const p = s.status.pool;
              return h('span', { class: 'tag ' + (p.active ? 'tag-green' : 'tag-orange') }, p.active ? t('sites.pool', { run: p.running, total: p.total }) : t('sites.poolDown'));
            }
            return h('span', { class: 'tag ' + (s.status.running ? 'tag-green' : '') }, s.status.running ? t('sites.running', { pid: s.status.pid || '' }) : t('sites.notRunning'));
          },
        },
        {
          title: t('sites.col.actions'), align: 'right', render: (s) => {
            const group = [];
            if (s.type !== 'php') {
              const startBtn = h('button', { class: 'btn btn-sm btn-primary' }, t('sites.start'));
              const stopBtn = h('button', { class: 'btn btn-sm' }, t('sites.stop'));
              const restartBtn = h('button', { class: 'btn btn-sm' }, t('sites.restart'));
              startBtn.onclick = busy(startBtn, async () => { await call(api.sites.start, s.id); ok(t('sites.started')); ctx.refresh(); });
              stopBtn.onclick = busy(stopBtn, async () => { await call(api.sites.stop, s.id); ok(t('sites.stopped')); ctx.refresh(); });
              restartBtn.onclick = busy(restartBtn, async () => { await call(api.sites.restart, s.id); ok(t('sites.restarted')); ctx.refresh(); });
              startBtn.disabled = s.status.running || !s.enabled;
              stopBtn.disabled = !s.status.running;
              restartBtn.disabled = !s.enabled;
              group.push(startBtn, stopBtn, restartBtn);
              group.push(h('button', { class: 'btn btn-sm', onClick: () => openLogs(s) }, t('sites.logs')));
            } else {
              if (s.phpWorkers) {
                const p = s.status.pool;
                const startBtn = h('button', { class: 'btn btn-sm btn-primary' }, t('sites.poolStart'));
                const stopBtn = h('button', { class: 'btn btn-sm' }, t('sites.poolStop'));
                const restartBtn = h('button', { class: 'btn btn-sm' }, t('sites.poolRestart'));
                startBtn.onclick = busy(startBtn, async () => { await call(api.sites.startPool, s.id); ok(t('sites.poolStarted')); ctx.refresh(); });
                stopBtn.onclick = busy(stopBtn, async () => { await call(api.sites.stopPool, s.id); ok(t('sites.poolStopped')); ctx.refresh(); });
                restartBtn.onclick = busy(restartBtn, async () => { await call(api.sites.restartPool, s.id); ok(t('sites.poolRestarted')); ctx.refresh(); });
                startBtn.disabled = p.running === p.total || !s.enabled;
                stopBtn.disabled = p.running === 0;
                restartBtn.disabled = !s.enabled;
                group.push(startBtn, stopBtn, restartBtn);
              }
              group.push(h('button', { class: 'btn btn-sm', onClick: () => openLogs(s) }, t('sites.logs')));
            }
            group.push(h('button', { class: 'btn btn-sm', onClick: () => openForm(s, ctx, state) }, t('sites.edit')));
            group.push(h('button', {
              class: 'btn btn-sm',
              onClick: async () => {
                await call(api.sites.setEnabled, s.id, !s.enabled);
                ok(s.enabled ? t('sites.disabledDone') : t('sites.enabledDone'));
                ctx.refresh();
              },
            }, s.enabled ? t('sites.disable') : t('sites.enable')));
            group.push(h('button', { class: 'btn btn-sm btn-danger', onClick: () => removeSite(s, ctx) }, t('sites.delete')));
            return h('div', { class: 'btn-group' }, group);
          },
        },
      ], sites, t('sites.empty'))),
    ]));
  }

  // ---------------------------------------------------------------- 日志

  async function openLogs(site) {
    const view = h('div', { class: 'code-view' }, t('sites.loading'));
    const m = modal({
      title: t('sites.logsTitle', { name: site.name }),
      wide: true,
      body: h('div', null, [
        h('div', { class: 'form-help', style: { marginBottom: '8px' } },
          site.type === 'php' ? t('sites.logsHelpPhp') : t('sites.logsHelpApp')),
        view,
      ]),
      foot: [
        h('button', {
          class: 'btn',
          onClick: async () => {
            try { await call(api.sites.clearLogs, site.id); ok(t('sites.cleared')); await load(); } catch (e) { err(e); }
          },
        }, t('sites.clear')),
        h('button', { class: 'btn', onClick: () => load() }, t('sites.refresh')),
        h('button', { class: 'btn btn-primary', onClick: () => m.close() }, t('sites.close')),
      ],
    });

    async function load() {
      try {
        const text = await call(api.sites.logs, site.id, 500);
        view.textContent = text || t('sites.noLogs');
      } catch (e) {
        view.textContent = t('sites.readFailed', { msg: e.message });
      }
    }
    await load();
  }

  // ---------------------------------------------------------------- 删除

  async function removeSite(site, ctx) {
    const isManaged = await isManagedRoot(site.root);
    const domains = (site.domains || []).map((d) => d.domain).join('、');
    const msg = t(isManaged ? 'sites.delConfirmManaged' : 'sites.delConfirmKeep', { name: site.name, domains, root: site.root });
    const del = await confirmDialog(msg, { okText: t('sites.delete'), danger: true });
    if (!del) return;
    try {
      await call(api.sites.remove, site.id, isManaged);
      ok(t('sites.deleted'));
      ctx.refresh();
    } catch (e) { err(e); }
  }

  /** 判断站点目录是否由面板托管（位于 data/sites 下），决定删除时能否一并删文件 */
  async function isManagedRoot(root) {
    const info = await call(api.app.info);
    const base = info.paths.data.replace(/\\/g, '/') + '/sites/';
    return String(root).replace(/\\/g, '/').startsWith(base);
  }

  // ---------------------------------------------------------------- 新建 / 编辑

  async function openForm(site, ctx, state) {
    const editing = !!site;
    const env = state.env;
    // 面板里已登记 / 已签发的证书，供域名直接选用
    let certs = [];
    try { certs = await call(api.certs.list); } catch { /* 证书读取失败时退回手动指定文件 */ }
    const typeSel = select(TYPES.map((x) => ({ value: x.value, label: x.label })), { value: site ? site.type : 'php' });
    const nameIn = input({ placeholder: t('sites.namePlaceholder'), value: site ? site.name : '' });
    const rootIn = input({ placeholder: t('sites.rootPlaceholder'), value: site ? site.root : '' });
    const rewriteIn = textarea({ placeholder: t('sites.rewritePlaceholder'), value: site ? site.rewrite || '' : '' });
    const presetSel = select([{ value: '', label: t('sites.presetPick') }, ...Object.keys(REWRITE_PRESETS).map((k) => ({ value: k, label: t(k) }))]);

    // ---------------------------------------------------------- 域名列表
    const domainBox = h('div', { class: 'domain-rows' });
    const rows = [];

    /** 「浏览」按钮：调系统选择框，把所选路径写回输入框。dir 为 true 时选目录 */
    function browseBtn(target, title, { filters, dir = false } = {}) {
      const b = h('button', { class: 'btn btn-sm', type: 'button' }, t('sites.browse'));
      b.onclick = async () => {
        try {
          const opts = { title, defaultPath: target.value.trim() || undefined, filters };
          const r = await call(dir ? api.app.pickDir : api.app.pickFile, opts);
          if (r && !r.canceled) target.value = r.path;
        } catch (e) { err(e); }
      };
      return b;
    }

    function addDomainRow(d = {}) {
      const domainIn = input({ placeholder: t('sites.domainPlaceholder'), value: d.domain || '' });
      const sslChk = h('input', { type: 'checkbox' });
      const certIn = input({ placeholder: t('sites.certPlaceholder'), value: d.sslCert || '' });
      const keyIn = input({ placeholder: t('sites.keyPlaceholder'), value: d.sslKey || '' });
      const certNote = h('div', { class: 'form-help' });

      // 已登记的证书直接选，不用再翻文件。一张都没有时也要把这一行显示出来，
      // 否则只会看到下面两个路径框，误以为面板不支持选证书
      const certSel = select(
        [{ value: '', label: certs.length ? t('sites.certManual') : t('sites.certNone') }].concat(certs.map((c) => ({
          value: c.id,
          label: `${c.name}${c.domains && c.domains.length > 1 ? `（${c.domains.join(', ')}）` : ''}${c.expired ? ` · ${t('sites.certExpired')}` : ''}`,
        }))),
        certs.length ? { value: (certs.find((c) => c.cert === d.sslCert) || {}).id || '' } : { disabled: true },
      );
      certSel.addEventListener('change', () => {
        const c = certs.find((x) => x.id === certSel.value);
        if (!c) return;
        certIn.value = c.cert;
        keyIn.value = c.key;
        certNote.textContent = t('sites.certPicked', { name: c.name });
      });
      // 路径被手工改过之后，下拉不能再显示成「已选某证书」
      const syncCertSel = () => {
        const c = certs.find((x) => x.id === certSel.value);
        if (c && (c.cert !== certIn.value.trim() || c.key !== keyIn.value.trim())) certSel.value = '';
      };
      certIn.addEventListener('input', syncCertSel);
      keyIn.addEventListener('input', syncCertSel);

      /** 让面板生成一张自签名证书，浏览器会提示不受信任，适合本机 / 内网调试 */
      const genBtn = h('button', { class: 'btn btn-sm', type: 'button' }, t('sites.genCert'));
      genBtn.onclick = busy(genBtn, async () => {
        const domain = domainIn.value.trim().toLowerCase();
        try {
          const r = await call(api.ssl.selfSigned, domain);
          certIn.value = r.cert;
          keyIn.value = r.key;
          certSel.value = '';
          certNote.textContent = t('sites.certNote', { date: r.notAfter });
        } catch (e) { err(e); }
      });

      const gotoCertsBtn = h('button', { class: 'btn btn-sm', type: 'button' }, t('sites.certGoPage'));
      gotoCertsBtn.onclick = () => {
        m.close();
        const item = document.querySelector('.nav-item[data-page="certs"]');
        if (item) item.click();
      };

      const sslBox = h('div', { class: 'domain-ssl' }, [
        certs.length
          ? field(t('sites.certPick'), certSel, t('sites.certPickHelp'))
          : field(t('sites.certPick'), h('div', { class: 'path-row' }, [certSel, gotoCertsBtn]), t('sites.certNoneHelp')),
        h('div', { class: 'path-row' }, [certIn, browseBtn(certIn, t('sites.pickCert'), { filters: certFilters() })]),
        h('div', { class: 'path-row' }, [keyIn, browseBtn(keyIn, t('sites.pickKey'), { filters: keyFilters() })]),
        h('div', { class: 'path-row' }, [genBtn, h('span', { class: 'form-help' }, t('sites.certHelp'))]),
        certNote,
      ]);
      sslChk.checked = !!d.ssl;
      sslBox.hidden = !sslChk.checked;
      sslChk.addEventListener('change', () => { sslBox.hidden = !sslChk.checked; });

      const delBtn = h('button', { class: 'btn btn-sm btn-danger', type: 'button' }, t('sites.remove'));
      const el = h('div', { class: 'domain-row' }, [
        h('div', { class: 'domain-row-head' }, [
          domainIn,
          h('label', { class: 'checkbox-item' }, [sslChk, 'SSL']),
          delBtn,
        ]),
        sslBox,
      ]);

      const row = { el, domainIn, sslChk, certIn, keyIn };
      rows.push(row);
      domainBox.appendChild(el);
      delBtn.onclick = () => {
        if (rows.length === 1) {
          // 至少保留一行，清空即可
          domainIn.value = '';
          sslChk.checked = false;
          certIn.value = '';
          keyIn.value = '';
          certSel.value = '';
          certNote.textContent = '';
          sslBox.hidden = true;
          return;
        }
        rows.splice(rows.indexOf(row), 1);
        el.remove();
      };
      return row;
    }

    for (const d of (site && site.domains) || []) addDomainRow(d);
    if (!rows.length) addDomainRow();

    const domainField = field(t('sites.fDomain'), h('div', null, [
      domainBox,
      h('button', {
        class: 'btn btn-sm',
        type: 'button',
        style: { marginTop: '8px' },
        onClick: () => addDomainRow(),
      }, t('sites.addDomain')),
    ]), t('sites.domainHint'), true);

    // PHP 专属
    // 在本机跑不起来的版本（多为缺 VC 运行库）不进下拉，避免建出起不来的站点；
    // 站点原本用的版本即使已不可用也保留在列表里，免得保存时被悄悄换掉
    const phpAll = env.php || [];
    const phpVersions = phpAll.filter((p) => p.usable !== false).map((p) => p.version);
    const phpSkipped = phpAll.length - phpVersions.length;
    if (site && site.type === 'php' && site.phpVersion && !phpVersions.includes(site.phpVersion)) phpVersions.unshift(site.phpVersion);
    const phpSel = select(phpVersions.length ? phpVersions.map((v) => ({ value: v, label: `PHP ${v}` })) : [{ value: '', label: t('sites.noPhp'), disabled: true }], { value: site && site.type === 'php' ? site.phpVersion : (phpVersions.find((v) => v.startsWith('8.3')) || phpVersions[0] || '') });
    const extBox = h('div', { class: 'checkbox-grid' });
    const extNote = h('div', { class: 'form-help' }, t('sites.extNote'));
    const workersIn = input({ type: 'number', min: 0, max: 32, value: site && site.type === 'php' ? String(site.phpWorkers || 0) : '0' });
    const phpSkippedNote = phpSkipped > 0 ? h('div', { class: 'form-help' }, t('sites.phpUnusableNote', { n: phpSkipped })) : null;

    // 站点级基本配置：默认首页、到期时间、请求限制
    const indexIn = input({ placeholder: 'index.php index.html', value: site ? (site.index || '') : '' });
    const expireSel = select([
      { value: 'never', label: t('sites.expireNever') },
      { value: 'date', label: t('sites.expireDate') },
    ], { value: site && site.expireAt ? 'date' : 'never' });
    const expireIn = input({ type: 'date', value: site && site.expireAt ? new Date(site.expireAt).toISOString().slice(0, 10) : '' });
    expireIn.hidden = expireSel.value !== 'date';
    expireSel.addEventListener('change', () => { expireIn.hidden = expireSel.value !== 'date'; });

    const lim = (site && site.limits) || {};
    const maxBodyIn = input({ placeholder: '50m', value: lim.maxBody || '' });
    const readIn = input({ type: 'number', min: 0, value: lim.readTimeout ? String(lim.readTimeout) : '' });
    const sendIn = input({ type: 'number', min: 0, value: lim.sendTimeout ? String(lim.sendTimeout) : '' });
    const connectIn = input({ type: 'number', min: 0, value: lim.connectTimeout ? String(lim.connectTimeout) : '' });

    // 应用站点专属
    const appBox = h('div');
    let runtimeSel, portIn, cmdIn, envIn;

    // 各类型默认启动命令，新建时预填
    const tplCache = {};
    for (const x of ['node', 'go', 'java', 'python']) {
      try { tplCache[x] = await call(api.sites.templates, x, 3000); } catch { tplCache[x] = { startCommand: '' }; }
    }

    function buildAppBox(type) {
      clear(appBox);
      const versions = env[type] || [];
      const sameType = editing && site.type === type;
      runtimeSel = select(
        versions.length ? versions.map((v) => ({ value: v, label: `${type} ${v}` })) : [{ value: '', label: t('sites.notInstalledType', { type }), disabled: true }],
        { value: sameType ? site.runtimeVersion : (versions[versions.length - 1] || '') },
      );
      portIn = input({ type: 'number', min: 1024, max: 65535, value: sameType ? String(site.port) : String(nextPort()) });
      cmdIn = input({ value: sameType ? site.startCommand : ((tplCache[type] || {}).startCommand || '') });
      envIn = textarea({ placeholder: t('sites.fEnvPlaceholder'), value: sameType && site.env ? Object.entries(site.env).map(([k, v]) => `${k}=${v}`).join('\n') : '' });
      envIn.style.minHeight = '80px';

      appBox.appendChild(field(t('sites.fRuntime'), runtimeSel, t('sites.fRuntimeHelp', { type }), true));
      appBox.appendChild(field(t('sites.fPort'), portIn, t('sites.fPortHelp'), true));
      appBox.appendChild(field(t('sites.fCommand'), cmdIn, t('sites.fCommandHelp'), true));
      appBox.appendChild(field(t('sites.fEnv'), envIn, t('sites.fEnvHelp')));
    }

    /** 分配一个未被其它应用站点占用的端口 */
    function nextPort() {
      const used = new Set(state.sites.filter((s) => s.type !== 'php').map((s) => Number(s.port)));
      for (let p = 3000; p < 9000; p++) if (!used.has(p)) return p;
      return 3000;
    }

    async function loadExtensions(version) {
      clear(extBox);
      if (!version) return;
      const exts = await call(api.php.extensions, version);
      if (!exts.length) {
        extBox.appendChild(h('span', { class: 'muted' }, t('sites.extNone')));
        return;
      }
      for (const e of exts) {
        const chk = h('input', { type: 'checkbox' });
        chk.checked = e.enabled;
        chk.dataset.file = e.file;
        extBox.appendChild(h('label', { class: 'checkbox-item' }, [chk, e.name]));
      }
    }

    const phpBox = h('div', null, [
      field(t('sites.fPhp'), phpSel, t('sites.fPhpHelp'), true),
      phpSkippedNote,
      field(t('sites.fWorkers'), workersIn, t('sites.fWorkersHelp')),
      field(t('sites.fExt'), extBox, null),
      extNote,
    ]);

    function syncType() {
      const type = typeSel.value;
      phpBox.hidden = type !== 'php';
      appBox.hidden = type === 'php';
      if (type === 'php') loadExtensions(phpSel.value);
      else buildAppBox(type);
    }

    typeSel.addEventListener('change', syncType);
    phpSel.addEventListener('change', () => loadExtensions(phpSel.value));
    presetSel.addEventListener('change', () => {
      const k = presetSel.value;
      if (!k) return;
      rewriteIn.value = REWRITE_PRESETS[k];
      presetSel.value = '';
    });
    syncType();

    const body = h('div', null, [
      h('div', { class: 'grid grid-2', style: { marginBottom: '14px' } }, [
        field(t('sites.fType'), typeSel, t('sites.fTypeHelp'), true),
        field(t('sites.fName'), nameIn),
      ]),
      domainField,
      field(t('sites.fRoot'), h('div', { class: 'path-row' }, [rootIn, browseBtn(rootIn, t('sites.pickRoot'), { dir: true })]), t('sites.fRootHelp')),
      phpBox,
      appBox,
      field(t('sites.fRewrite'), h('div', null, [h('div', { style: { marginBottom: '6px' } }, presetSel), rewriteIn]), t('sites.rewriteHint')),
      field(t('sites.fIndex'), indexIn, t('sites.fIndexHelp')),
      field(t('sites.fExpire'), h('div', { class: 'path-row' }, [expireSel, expireIn]), t('sites.fExpireHelp')),
      field(t('sites.fMaxBody'), maxBodyIn, t('sites.fLimitsHelp')),
      h('div', { class: 'grid grid-3', style: { marginBottom: '14px' } }, [
        field(t('sites.fReadTimeout'), readIn),
        field(t('sites.fSendTimeout'), sendIn),
        field(t('sites.fConnectTimeout'), connectIn),
      ]),
    ]);

    const saveBtn = h('button', { class: 'btn btn-primary' }, editing ? t('sites.save') : t('sites.create'));
    saveBtn.onclick = busy(saveBtn, async () => {
      const type = typeSel.value;
      const domains = rows.map((r) => ({
        domain: r.domainIn.value.trim().toLowerCase(),
        ssl: r.sslChk.checked,
        sslCert: r.sslChk.checked ? r.certIn.value.trim() : '',
        sslKey: r.sslChk.checked ? r.keyIn.value.trim() : '',
      })).filter((d) => d.domain);
      const payload = {
        type,
        name: nameIn.value.trim() || (domains[0] ? domains[0].domain : ''),
        domains,
        root: rootIn.value.trim() || undefined,
        rewrite: rewriteIn.value,
        enabled: editing ? site.enabled : true,
        index: indexIn.value.trim(),
        expireAt: expireSel.value === 'date' && expireIn.value ? new Date(`${expireIn.value}T23:59:59`).getTime() : 0,
        limits: {
          maxBody: maxBodyIn.value.trim(),
          readTimeout: Number(readIn.value) || 0,
          sendTimeout: Number(sendIn.value) || 0,
          connectTimeout: Number(connectIn.value) || 0,
        },
      };

      if (type === 'php') {
        payload.phpVersion = phpSel.value;
        payload.phpWorkers = Number(workersIn.value) || 0;
      } else {
        payload.runtimeVersion = runtimeSel.value;
        payload.port = Number(portIn.value);
        payload.startCommand = cmdIn.value.trim();
        payload.env = parseEnv(envIn.value);
      }

      if (editing) await call(api.sites.update, site.id, payload);
      else await call(api.sites.create, payload);

      // 扩展属于 PHP 版本的全局配置，单独保存
      if (type === 'php') {
        const files = [...extBox.querySelectorAll('input[type=checkbox]')].filter((c) => c.checked).map((c) => c.dataset.file);
        await call(api.php.setExtensions, phpSel.value, files);
      }

      ok(editing ? t('sites.updated') : t('sites.created'));
      m.close();
      ctx.refresh();
    });

    const m = modal({
      title: editing ? t('sites.editTitle', { name: site.name }) : t('sites.newTitle'),
      wide: true,
      body,
      foot: [h('button', { class: 'btn', onClick: () => m.close() }, t('sites.cancel')), saveBtn],
    });
  }

  function parseEnv(text) {
    const out = {};
    for (const line of String(text).split(/\r?\n/)) {
      const v = line.trim();
      if (!v || v.startsWith('#')) continue;
      const i = v.indexOf('=');
      if (i < 1) continue;
      out[v.slice(0, i).trim()] = v.slice(i + 1).trim();
    }
    return out;
  }

  window.DCPages.sites = { get title() { return t('page.sites'); }, render };
})();
