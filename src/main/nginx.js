/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * Nginx 管理：主配置与站点 vhost 的生成、启停、重载与配置校验。
 *
 * 以 conf/nginx 作为 prefix 运行，站点配置统一放在 conf/nginx/sites/ 下，
 * 面板每次变更站点后调用 reload() 平滑生效。
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { P, ensureDir, listVersions, binPath, versionDir, toPosix } = require('./paths');
const store = require('./store');
const proc = require('./proc');
const php = require('./php');
const db = require('./db');
const { t } = require('./i18n');

const PROC_ID = 'nginx';

/** nginx 的临时目录。prefix 下默认路径父级不存在会导致启动失败，因此显式指定并预先建好 */
const TEMP_DIR = path.join(path.dirname(P.nginxConf), 'temp');

/** 当前启用的 Nginx 版本；未指定时取已安装的第一个 */
function activeVersion() {
  const cfg = store.get();
  const installed = listVersions('nginx');
  if (cfg.active.nginx && installed.includes(cfg.active.nginx)) return cfg.active.nginx;
  return installed[0] || null;
}

function installDir() {
  const v = activeVersion();
  return v ? versionDir('nginx', v) : null;
}

function exe() {
  const v = activeVersion();
  return v ? binPath('nginx', v, 'exe') : null;
}

/** nginx 的 mime.types / fastcgi_params 位于安装目录，prefix 指向 conf/nginx 后必须用绝对路径引用 */
function confInclude(name) {
  const dir = installDir();
  return dir ? toPosix(path.join(dir, 'conf', name)) : name;
}

function num(v, def) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : def;
}

/** 全局参数，出厂值在 store.defaults().nginx */
function globalParams() {
  const g = store.get().nginx || {};
  return {
    workers: num(g.workers, 2),
    connections: num(g.connections, 1024),
    maxBody: g.maxBody || '1024m',
    keepalive: num(g.keepalive, 65),
    fastcgiReadTimeout: num(g.fastcgiReadTimeout, 600),
    proxyReadTimeout: num(g.proxyReadTimeout, 600),
    proxySendTimeout: num(g.proxySendTimeout, 600),
    proxyConnectTimeout: num(g.proxyConnectTimeout, 60),
  };
}

/** 站点级参数，未设置时继承全局 */
function siteLimits(site) {
  const g = globalParams();
  const l = site.limits || {};
  return {
    maxBody: l.maxBody || g.maxBody,
    readTimeout: num(l.readTimeout, g.fastcgiReadTimeout),
    sendTimeout: num(l.sendTimeout, g.proxySendTimeout),
    connectTimeout: num(l.connectTimeout, g.proxyConnectTimeout),
  };
}

/** 默认首页。只放行文件名里可能出现的字符，避免把指令注入到配置里 */
function siteIndex(site) {
  const raw = String(site.index || '').trim();
  const tokens = raw.split(/\s+/).filter((x) => /^[A-Za-z0-9._\-]+$/.test(x));
  if (tokens.length) return tokens.join(' ');
  return site.type === 'php' ? 'index.php index.html index.htm' : 'index.html';
}

/** 到期时间：为空表示永久 */
function isExpired(site) {
  const ts = Number(site.expireAt);
  return Number.isFinite(ts) && ts > 0 && Date.now() > ts;
}

// ------------------------------------------------------------ 主配置

function generateConf() {
  const cfg = store.get();
  const g = globalParams();
  ensureDir(P.nginxSites);
  ensureDir(P.nginxLogs);
  ensureDir(P.acmeChallenge);
  ensureDir(TEMP_DIR);

  const upstreams = [...php.allPools(), ...php.sitePools()]
    .filter((p) => p.total > 0)
    .map((p) => {
      const servers = p.workers.map((w) => `    server 127.0.0.1:${w.port};`).join('\n');
      return `  upstream ${p.upstream} {\n${servers}\n  }`;
    })
    .join('\n\n');

  const body = `worker_processes  ${g.workers};
pid "${toPosix(path.join(P.nginxLogs, 'nginx.pid'))}";

events {
    worker_connections  ${g.connections};
}

http {
    include       ${confInclude('mime.types')};
    default_type  application/octet-stream;

    sendfile        on;
    keepalive_timeout  ${g.keepalive};
    server_tokens   off;

    # 大文件上传与 phpMyAdmin 导入需要放宽；单文件上限与 PHP 的 upload_max_filesize 保持一致
    client_max_body_size  ${g.maxBody};
    client_body_buffer_size 8m;

    access_log  "${toPosix(path.join(P.nginxLogs, 'access.log'))}";
    error_log   "${toPosix(path.join(P.nginxLogs, 'error.log'))}" warn;

    client_body_temp_path  "${toPosix(path.join(TEMP_DIR, 'client_body'))}";
    proxy_temp_path        "${toPosix(path.join(TEMP_DIR, 'proxy'))}";
    fastcgi_temp_path      "${toPosix(path.join(TEMP_DIR, 'fastcgi'))}";
    uwsgi_temp_path        "${toPosix(path.join(TEMP_DIR, 'uwsgi'))}";
    scgi_temp_path         "${toPosix(path.join(TEMP_DIR, 'scgi'))}";

    # PHP 进程池：每个版本一组 php-cgi 实例，Nginx 在其间负载均衡
${upstreams}

    # 只有客户端真的发起 WebSocket 升级时才带 Connection: upgrade，
    # 否则普通 JSON / AI 接口请求会被后端当成升级握手
    map $http_upgrade $connection_upgrade {
        default upgrade;
        ''      close;
    }

    # 证书签发用的 HTTP-01 验证目录。域名还没建成站点时也走这里
    server {
        listen ${cfg.ports.http} default_server;
        server_name _;
        root "${toPosix(P.acmeChallenge)}";

        location ^~ /.well-known/acme-challenge/ {
            try_files $uri =404;
        }

        location / {
            return 404;
        }
    }

    include "${toPosix(P.nginxSites)}/*.conf";
}
`;

  const tmp = P.nginxConf + '.tmp';
  fs.writeFileSync(tmp, body, 'utf8');
  fs.renameSync(tmp, P.nginxConf);
  return P.nginxConf;
}

// ------------------------------------------------------------ 站点 vhost

/**
 * 把用户填写的伪静态规则原样写入 location / 块。
 * 反向代理站点不写默认规则：try_files 会在 content 阶段之前短路，
 * 同一个 location 里一旦出现 try_files ... =404，proxy_pass 永远不会被执行。
 */
function buildRewriteBlock(site) {
  const rules = (site.rewrite || '').trim();
  if (rules) return rules;
  if (site.type === 'php') return '        try_files $uri $uri/ /index.php?$query_string;';
  return '';
}

/** 站点优先用自己申请的独立进程池，否则用 PHP 版本的公共池 */
function phpPass(site) {
  const own = php.sitePoolStatus(site);
  if (own) return own.total > 1 ? own.upstream : `127.0.0.1:${own.basePort}`;
  const pool = php.poolStatus(site.phpVersion);
  return pool.total > 1 ? pool.upstream : `127.0.0.1:${pool.basePort}`;
}

function buildLocationBlock(site) {
  const lim = siteLimits(site);
  if (site.type === 'php') {
    return `    location / {
${buildRewriteBlock(site)}
    }

    location ~ \\.php($|/) {
        fastcgi_pass   ${phpPass(site)};
        fastcgi_index  index.php;
        fastcgi_split_path_info ^(.+\\.php)(/.+)$;
        fastcgi_param  SCRIPT_FILENAME  $document_root$fastcgi_script_name;
        fastcgi_param  PATH_INFO        $fastcgi_path_info;
        fastcgi_connect_timeout ${lim.connectTimeout};
        fastcgi_read_timeout ${lim.readTimeout};
        fastcgi_send_timeout ${lim.sendTimeout};
        # AI 接口：Authorization 等请求头显式交给 PHP，响应不缓冲以支持流式输出
        fastcgi_param  HTTP_AUTHORIZATION $http_authorization;
        fastcgi_buffering off;
        include        ${confInclude('fastcgi_params')};
    }`;
  }
  // Node / Go / Java / Python：反向代理到本机端口
  const target = `http://127.0.0.1:${site.port}`;
  const rewrite = buildRewriteBlock(site);
  return `    location / {
        proxy_pass         ${target};
        proxy_http_version 1.1;
        proxy_set_header   Upgrade $http_upgrade;
        proxy_set_header   Connection $connection_upgrade;
        proxy_set_header   Host $host;
        proxy_set_header   X-Real-IP $remote_addr;
        proxy_set_header   X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header   X-Forwarded-Proto $scheme;
        # AI 接口：请求头原样透传（Authorization / Content-Type 等），
        # 请求与响应都不缓冲，Chat Completions 这类 SSE 流式输出才能逐块到达
        proxy_set_header   Authorization $http_authorization;
        proxy_set_header   Content-Type $http_content_type;
        proxy_buffering    off;
        proxy_request_buffering off;
        proxy_cache        off;
        proxy_connect_timeout ${lim.connectTimeout};
        proxy_read_timeout ${lim.readTimeout};
        proxy_send_timeout ${lim.sendTimeout};${rewrite ? '\n' + rewrite : ''}
    }`;
}

const CHALLENGE_BLOCK = `    location ^~ /.well-known/acme-challenge/ {
        root "${toPosix(P.acmeChallenge)}";
        try_files $uri =404;
    }
`;

/**
 * 一个域名一个 server 块：Nginx 的证书是按 server 块（SNI）生效的，
 * 不同域名要用各自的证书就必须拆开写。启用 SSL 的域名额外生成一个 HTTP 跳转块。
 */
function buildDomainConf(site, d, { root, logBase, locationBlock }) {
  const cfg = store.get();
  const lim = siteLimits(site);
  const ssl = !!(d.ssl && d.sslCert && d.sslKey);
  const listen = ssl ? `    listen ${cfg.ports.https} ssl;` : `    listen ${cfg.ports.http};`;
  const sslBlock = ssl
    ? `    ssl_certificate      "${toPosix(d.sslCert)}";
    ssl_certificate_key  "${toPosix(d.sslKey)}";
    ssl_protocols        TLSv1.2 TLSv1.3;
`
    : '';

  const main = `server {
${listen}
    server_name  ${d.domain};
    root         "${root}";
    index        ${siteIndex(site)};

    access_log  "${toPosix(path.join(logBase, 'access.log'))}";
    error_log   "${toPosix(path.join(logBase, 'error.log'))}";

    client_max_body_size ${lim.maxBody};

${sslBlock}${CHALLENGE_BLOCK}
${locationBlock}

    location ~ /\\.(?!well-known).* {
        deny all;
    }
}
`;

  if (!ssl) return main;

  return `${main}
server {
    listen ${cfg.ports.http};
    server_name  ${d.domain};

${CHALLENGE_BLOCK}
    location / {
        return 301 https://$host$request_uri;
    }
}
`;
}

/** 到期站点：只返回一个说明页，不再转发任何请求 */
function buildExpiredConf(site, d, logBase) {
  const cfg = store.get();
  const ssl = !!(d.ssl && d.sslCert && d.sslKey);
  const page = `expired-${site.id}.html`;
  const listen = ssl ? `    listen ${cfg.ports.https} ssl;` : `    listen ${cfg.ports.http};`;
  const sslBlock = ssl
    ? `    ssl_certificate      "${toPosix(d.sslCert)}";
    ssl_certificate_key  "${toPosix(d.sslKey)}";
    ssl_protocols        TLSv1.2 TLSv1.3;
`
    : '';
  const date = new Date(Number(site.expireAt)).toISOString().slice(0, 10);

  const body = `server {
${listen}
    server_name  ${d.domain};
    root         "${toPosix(path.dirname(P.nginxConf))}";

    access_log  "${toPosix(path.join(logBase, 'access.log'))}";
    error_log   "${toPosix(path.join(logBase, 'error.log'))}";

${sslBlock}${CHALLENGE_BLOCK}
    location / {
        try_files /${page} =404;
    }
}
`;
  return body + (ssl ? `
server {
    listen ${cfg.ports.http};
    server_name  ${d.domain};

${CHALLENGE_BLOCK}
    location / {
        try_files /${page} =404;
    }
}
` : '');
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** 到期提示页。内容里不能出现 $，否则会被 Nginx 当成变量 */
function writeExpiredPage(site) {
  const date = new Date(Number(site.expireAt)).toISOString().slice(0, 10);
  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(site.name)}</title>
<style>
  body { margin: 0; height: 100vh; display: flex; align-items: center; justify-content: center;
         font-family: "Microsoft YaHei", system-ui, sans-serif; background: #f5f6f8; color: #333; }
  .box { background: #fff; border-radius: 10px; padding: 40px 48px; box-shadow: 0 6px 24px rgba(0,0,0,.08); text-align: center; }
  h1 { margin: 0 0 12px; font-size: 22px; }
  p { margin: 6px 0; color: #666; }
  .date { color: #d9534f; font-weight: 600; }
</style>
</head>
<body>
  <div class="box">
    <h1>${escapeHtml(site.name)}</h1>
    <p>该站点已到期，暂时无法访问。</p>
    <p>到期时间：<span class="date">${date}</span></p>
    <p>请联系管理员在 dcPanel 中延长有效期。</p>
  </div>
</body>
</html>
`;
  const file = path.join(path.dirname(P.nginxConf), `expired-${site.id}.html`);
  fs.writeFileSync(file, html, 'utf8');
  return file;
}

function buildSiteConf(site) {
  const logBase = path.join(P.siteLogs, site.id);
  ensureDir(logBase);

  if (isExpired(site)) {
    writeExpiredPage(site);
    return (site.domains || []).map((d) => buildExpiredConf(site, d, logBase)).join('\n');
  }

  const shared = {
    root: toPosix(site.root),
    logBase,
    locationBlock: buildLocationBlock(site),
  };
  return (site.domains || []).map((d) => buildDomainConf(site, d, shared)).join('\n');
}

function writeSiteConf(site) {
  ensureDir(P.nginxSites);
  const file = path.join(P.nginxSites, `${site.id}.conf`);
  fs.writeFileSync(file, buildSiteConf(site), 'utf8');
  return file;
}

function removeSiteConf(id) {
  const file = path.join(P.nginxSites, `${id}.conf`);
  if (fs.existsSync(file)) fs.unlinkSync(file);
  const page = path.join(path.dirname(P.nginxConf), `expired-${id}.html`);
  if (fs.existsSync(page)) { try { fs.unlinkSync(page); } catch { /* 忽略 */ } }
  return true;
}

/**
 * 面板内置站点：仅监听回环地址，承载 phpMyAdmin。
 * 绑定 127.0.0.1 而非 0.0.0.0，避免管理入口暴露到局域网。
 */
function writePanelConf() {
  const cfg = store.get();
  const pma = path.join(P.tools, 'phpmyadmin');
  if (!fs.existsSync(pma)) return null;

  // 端口或数据库版本变化后 phpMyAdmin 的 config.inc.php 要跟着更新
  try { db.writePhpMyAdminConfig(); } catch { /* 组件尚未就绪时忽略 */ }

  const version = php.pmaVersion();
  if (!version) return null;
  const pool = php.poolStatus(version);
  const pass = pool.total > 1 ? pool.upstream : `127.0.0.1:${pool.basePort}`;

  ensureDir(P.nginxSites);
  // 旧版本的面板 vhost 文件名不同，留着会与新文件重复监听同一端口
  for (const legacy of ['_dcenv-panel.conf', '_dcpanel-panel.conf']) {
    const old = path.join(P.nginxSites, legacy);
    if (fs.existsSync(old)) fs.unlinkSync(old);
  }
  const file = path.join(P.nginxSites, '_dcpanel.conf');
  const body = `server {
    listen 127.0.0.1:${cfg.ports.panel};
    server_name localhost;
    root "${toPosix(pma)}";
    index index.php;

    access_log "${toPosix(path.join(P.nginxLogs, 'panel-access.log'))}";
    error_log  "${toPosix(path.join(P.nginxLogs, 'panel-error.log'))}";

    client_max_body_size ${(cfg.nginx || {}).maxBody || '1024m'};

    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }

    location ~ \\.php$ {
        fastcgi_pass   ${pass};
        fastcgi_index  index.php;
        fastcgi_param  SCRIPT_FILENAME $document_root$fastcgi_script_name;
        fastcgi_read_timeout 600;
        include        ${confInclude('fastcgi_params')};
    }
}
`;
  fs.writeFileSync(file, body, 'utf8');
  return file;
}

/** 重新生成全部配置（主配置 + 所有站点 + 面板站点） */
function regenerate() {
  const cfg = store.get();
  generateConf();
  for (const site of cfg.sites) if (site.enabled !== false) writeSiteConf(site);
  writePanelConf();
  return { ok: true };
}

// ------------------------------------------------------------ 启停

function baseArgs() {
  // prefix 指向 conf/nginx，因此 pid、临时目录等默认相对路径都落在 conf/nginx 下，
  // 这里把 pid 与启动阶段的错误日志都显式指到 logs/nginx/，避免 prefix 下缺目录导致启动失败。
  return [
    '-p', toPosix(path.dirname(P.nginxConf)) + '/',
    '-c', toPosix(P.nginxConf),
    '-e', toPosix(path.join(P.nginxLogs, 'error.log')),
  ];
}

async function test() {
  const bin = exe();
  if (!bin) return { ok: false, error: t('err.notInstalled', { name: 'Nginx' }) };
  generateConf();
  const r = await proc.run(bin, [...baseArgs(), '-t'], { cwd: installDir() });
  return { ok: r.code === 0, output: (r.stderr || r.stdout || '').trim() };
}

async function start() {
  const bin = exe();
  if (!bin) throw new Error(t('err.notInstalled', { name: 'Nginx' }));
  regenerate();
  const chk = await test();
  if (!chk.ok) throw new Error(t('err.nginxTestFailed') + chk.output);

  if (proc.status(PROC_ID).running) return { ok: true, already: true };
  const r = proc.start(PROC_ID, bin, baseArgs(), {
    cwd: installDir(),
    logFile: path.join(P.nginxLogs, 'nginx-stdout.log'),
  });
  store.update((cfg) => { cfg.services.nginx = true; });
  return { ok: true, pid: r.pid };
}

/** 优雅停止：先发 -s stop，失败再强杀进程树 */
async function stop() {
  const bin = exe();
  if (bin && proc.status(PROC_ID).running) {
    await proc.run(bin, [...baseArgs(), '-s', 'stop'], { cwd: installDir() });
    await new Promise((r) => setTimeout(r, 800));
  }
  proc.stop(PROC_ID);
  store.update((cfg) => { cfg.services.nginx = false; });
  return { ok: true };
}

async function reload() {
  const bin = exe();
  if (!bin) throw new Error(t('err.notInstalled', { name: 'Nginx' }));
  regenerate();
  const chk = await test();
  if (!chk.ok) throw new Error(t('err.nginxTestFailed') + chk.output);
  if (!proc.status(PROC_ID).running) return start();
  const r = await proc.run(bin, [...baseArgs(), '-s', 'reload'], { cwd: installDir() });
  if (r.code !== 0) throw new Error(t('err.reloadFailed') + (r.stderr || r.stdout));
  return { ok: true };
}

function status() {
  const s = proc.status(PROC_ID);
  return { running: s.running, pid: s.pid || null, startedAt: s.startedAt || null, version: activeVersion(), port: store.get().ports.http };
}

async function restart() {
  await stop();
  return start();
}

/** 读配置文件原文，供面板的配置编辑器使用 */
function readConf() {
  return fs.existsSync(P.nginxConf) ? fs.readFileSync(P.nginxConf, 'utf8') : '';
}

function writeConf(content) {
  ensureDir(path.dirname(P.nginxConf));
  const bak = P.nginxConf + '.bak';
  if (fs.existsSync(P.nginxConf)) { try { fs.copyFileSync(P.nginxConf, bak); } catch { /* 忽略 */ } }
  fs.writeFileSync(P.nginxConf, content, 'utf8');
  return { ok: true, backup: bak };
}

module.exports = {
  activeVersion, generateConf, regenerate, buildSiteConf, writeSiteConf, removeSiteConf,
  writePanelConf, test, start, stop, restart, reload, status, readConf, writeConf,
  isExpired, siteIndex, siteLimits, globalParams,
};
