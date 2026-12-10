/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 站点管理：站点增删改查，以及 Node / Go / Java / Python 站点的独立进程。
 *
 * PHP 站点由 Nginx + php-cgi 进程池承载，不占用独立端口；
 * 其余四类站点是各自独立的常驻进程，监听本机端口，由 Nginx 反向代理。
 */

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { P, BIN, ensureDir, listVersions, versionDir, binPath, toPosix } = require('./paths');
const store = require('./store');
const proc = require('./proc');
const nginx = require('./nginx');
const php = require('./php');
const { t, lang } = require('./i18n');

const APP_TYPES = ['node', 'go', 'java', 'python'];
const ALL_TYPES = ['php', ...APP_TYPES];

const TYPE_LABEL = {
  php: 'PHP', node: 'Node.js', go: 'Go', java: 'Java', python: 'Python',
};

/** 各类型默认启动命令。面板会在此基础上让用户改成实际入口。 */
const DEFAULT_START = {
  node: 'node server.js',
  go: 'go run .',
  java: 'java -jar app.jar',
  python: 'python -m waitress --listen=127.0.0.1:{port} app:app',
};

const DOMAIN_RE = /^(?=.{1,253}$)([a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}$/;

function siteProcId(id) { return 'site-' + id; }
function siteRoot(name) { return path.join(P.sitesData, name); }
function logDir(id) { return path.join(P.siteLogs, id); }

// ------------------------------------------------------------ 查询

function list() {
  const cfg = store.get();
  return cfg.sites.map((s) => ({
    ...s,
    typeLabel: TYPE_LABEL[s.type] || s.type,
    expired: nginx.isExpired(s),
    status: s.type === 'php' ? phpStatus(s) : appStatus(s.id),
  }));
}

function get(id) {
  const s = store.get().sites.find((x) => x.id === id);
  if (!s) throw new Error(t('err.siteNotFound', { id }));
  return s;
}

function phpStatus(site) {
  const own = php.sitePoolStatus(site);
  const pool = own || php.poolStatus(site.phpVersion);
  return { running: pool.running > 0, kind: own ? 'php-cgi-own' : 'php-cgi', pool };
}

function appStatus(id) {
  const s = proc.status(siteProcId(id));
  return { running: s.running, kind: 'process', pid: s.pid || null, startedAt: s.startedAt || null };
}

// ------------------------------------------------------------ 校验

/** 规整域名列表：去空、转小写，保留每个域名自己的证书设置 */
function normalizeDomains(list) {
  const out = [];
  for (const d of list || []) {
    const domain = String((d && d.domain) || '').trim().toLowerCase();
    if (!domain) continue;
    out.push({
      domain,
      ssl: !!d.ssl,
      sslCert: String(d.sslCert || '').trim(),
      sslKey: String(d.sslKey || '').trim(),
    });
  }
  return out;
}

function isDomainName(v) {
  return DOMAIN_RE.test(v) || v === 'localhost' || /^[\d.]+$/.test(v);
}

function validate(payload, editingId = null) {
  const errs = [];
  const type = payload.type;
  if (!ALL_TYPES.includes(type)) errs.push(t('err.badSiteType'));

  const domains = normalizeDomains(payload.domains);
  if (!domains.length) errs.push(t('err.noDomain'));

  const cfg = store.get();
  const seen = new Set();
  for (const d of domains) {
    if (seen.has(d.domain)) errs.push(t('err.domainDup', { domain: d.domain }));
    seen.add(d.domain);

    if (!isDomainName(d.domain)) errs.push(t('err.domainBad', { domain: d.domain }));

    const dup = cfg.sites.find((s) => s.id !== editingId && (s.domains || []).some((x) => x.domain === d.domain));
    if (dup) errs.push(t('err.domainTaken', { domain: d.domain, name: dup.name }));

    if (d.ssl) {
      if (!d.sslCert || !d.sslKey) errs.push(t('err.sslNeedCert', { domain: d.domain }));
      else {
        if (!fs.existsSync(d.sslCert)) errs.push(t('err.certMissing', { file: d.sslCert }));
        if (!fs.existsSync(d.sslKey)) errs.push(t('err.keyMissing', { file: d.sslKey }));
      }
    }
  }

  if (type === 'php') {
    if (!payload.phpVersion) errs.push(t('err.needPhp'));
    else if (!listVersions('php').includes(payload.phpVersion)) errs.push(t('err.notInstalled', { name: `PHP ${payload.phpVersion}` }));
    else if (!php.isUsable(payload.phpVersion)) errs.push(t('err.phpUnusable', { version: payload.phpVersion }));

    const w = Number(payload.phpWorkers || 0);
    if (payload.phpWorkers && (!Number.isInteger(w) || w < 0 || w > php.MAX_WORKERS)) {
      errs.push(t('err.badWorkers', { max: php.MAX_WORKERS }));
    }
  } else if (APP_TYPES.includes(type)) {
    const v = payload.runtimeVersion;
    if (!v) errs.push(t('err.needVersion', { name: TYPE_LABEL[type] }));
    else if (!listVersions(type).includes(v)) errs.push(t('err.notInstalled', { name: `${TYPE_LABEL[type]} ${v}` }));

    const port = Number(payload.port);
    if (!Number.isInteger(port) || port < 1024 || port > 65535) errs.push(t('err.badAppPort'));
    else {
      const taken = cfg.sites.find((s) => s.type !== 'php' && Number(s.port) === port && s.id !== editingId);
      if (taken) errs.push(t('err.portTakenSite', { port, name: taken.name }));
    }
    if (!String(payload.startCommand || '').trim()) errs.push(t('err.needCommand'));
  }

  if (payload.expireAt) {
    const ts = typeof payload.expireAt === 'number' ? payload.expireAt : Date.parse(payload.expireAt);
    if (!Number.isFinite(ts)) errs.push(t('err.badExpire'));
  }

  if (errs.length) throw new Error(errs.join(lang() === 'zh' ? '；' : '; '));
  return { domains };
}

/** 站点级配置：默认首页、到期时间、超时与上传限制、独立进程数 */
function applyExtras(site, payload) {
  if (payload.index !== undefined) site.index = String(payload.index || '').trim();

  if (payload.expireAt !== undefined) {
    const raw = payload.expireAt;
    const ts = raw ? (typeof raw === 'number' ? raw : Date.parse(raw)) : 0;
    site.expireAt = Number.isFinite(ts) && ts > 0 ? ts : 0;
  }

  if (payload.limits !== undefined) {
    const l = payload.limits || {};
    const lim = {};
    if (String(l.maxBody || '').trim()) lim.maxBody = String(l.maxBody).trim();
    for (const k of ['readTimeout', 'sendTimeout', 'connectTimeout']) {
      const n = Number(l[k]);
      if (Number.isFinite(n) && n > 0) lim[k] = Math.round(n);
    }
    site.limits = lim;
  }

  if (site.type === 'php' && payload.phpWorkers !== undefined) {
    site.phpWorkers = Math.max(0, Math.min(php.MAX_WORKERS, Number(payload.phpWorkers) || 0));
  }
}

// ------------------------------------------------------------ 增删改

async function create(payload) {
  const { domains } = validate(payload);
  const id = 'site-' + crypto.randomBytes(6).toString('hex');
  const name = String(payload.name || domains[0].domain).trim() || domains[0].domain;
  const root = payload.root ? path.resolve(payload.root) : siteRoot(name);

  const site = {
    id,
    name,
    type: payload.type,
    domains,
    root,
    rewrite: payload.rewrite || '',
    enabled: payload.enabled !== false,
    createdAt: Date.now(),
  };

  if (payload.type === 'php') {
    site.phpVersion = payload.phpVersion;
  } else {
    site.runtimeVersion = payload.runtimeVersion;
    site.port = Number(payload.port);
    site.startCommand = String(payload.startCommand).trim();
    site.env = payload.env || {};
  }

  applyExtras(site, payload);
  if (site.type === 'php' && site.phpWorkers) site.phpBasePort = php.allocSiteBasePort(site.phpWorkers);

  ensureDir(root);
  ensureDir(logDir(id));

  // PHP 站点放一个探针文件，方便用户确认环境可用
  if (payload.type === 'php' && !fs.existsSync(path.join(root, 'index.php'))) {
    fs.writeFileSync(path.join(root, 'index.php'),
      `<?php\n// dcPanel 站点探针\nphpinfo();\n`, 'utf8');
  }

  store.update((c) => { c.sites.push(site); });
  nginx.writeSiteConf(site);
  if (site.phpWorkers) { try { await php.startSitePool(site); } catch { /* 进程池起不来不影响站点本身 */ } }
  return site;
}

async function update(id, payload) {
  const cfg = store.get();
  const idx = cfg.sites.findIndex((s) => s.id === id);
  if (idx < 0) throw new Error(t('err.siteNotFound', { id }));
  const old = cfg.sites[idx];
  const merged = { ...old, ...payload, type: payload.type || old.type };
  const { domains } = validate(merged, id);

  const site = { ...merged, domains };
  delete site.domain;
  delete site.aliases;
  delete site.ssl;
  delete site.sslCert;
  delete site.sslKey;

  if (site.type !== 'php') {
    site.port = Number(site.port);
    site.startCommand = String(site.startCommand).trim();
    delete site.phpWorkers;
    delete site.phpBasePort;
  } else {
    delete site.port;
    delete site.startCommand;
    delete site.runtimeVersion;
  }

  applyExtras(site, payload);

  // 独立进程池：进程数变了要换一段端口，旧池先停掉
  const oldWorkers = Number(old.phpWorkers) || 0;
  const newWorkers = site.type === 'php' ? (Number(site.phpWorkers) || 0) : 0;
  const poolChanged = oldWorkers !== newWorkers || (newWorkers > 0 && Number(old.phpBasePort) !== Number(site.phpBasePort));
  if (site.type === 'php' && newWorkers) {
    site.phpBasePort = (poolChanged || !old.phpBasePort) ? php.allocSiteBasePort(newWorkers, id) : Number(old.phpBasePort);
  } else {
    delete site.phpBasePort;
  }

  ensureDir(site.root);
  store.update((c) => { c.sites[idx] = site; });

  if (poolChanged) {
    if (oldWorkers) php.stopSitePool(old);
    if (newWorkers) { try { await php.startSitePool(site); } catch { /* 同上 */ } }
  }

  nginx.writeSiteConf(site);
  return site;
}

/** 删除站点。deleteFiles 为 true 时连同站点目录一并删除。 */
function remove(id, { deleteFiles = false } = {}) {
  const cfg = store.get();
  const idx = cfg.sites.findIndex((s) => s.id === id);
  if (idx < 0) throw new Error(t('err.siteNotFound', { id }));
  const site = cfg.sites[idx];

  if (site.type !== 'php') proc.stop(siteProcId(id));
  else php.stopSitePool(site);
  nginx.removeSiteConf(id);
  expiredState.delete(id);

  store.update((c) => { c.sites.splice(idx, 1); });

  if (deleteFiles && site.root && fs.existsSync(site.root)) {
    // 只删站点自己的目录，且必须位于 data/sites 之下，避免误删用户自定义到别处的路径
    const base = path.resolve(P.sitesData);
    const target = path.resolve(site.root);
    if (target.startsWith(base + path.sep)) {
      fs.rmSync(target, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } else {
      throw new Error(t('err.rootNotManaged'));
    }
  }
  return { ok: true };
}

function setEnabled(id, enabled) {
  const site = get(id);
  store.update((c) => {
    const s = c.sites.find((x) => x.id === id);
    if (s) s.enabled = !!enabled;
  });
  if (!enabled) {
    if (site.type !== 'php') proc.stop(siteProcId(id));
    else php.stopSitePool(site);
    nginx.removeSiteConf(id);
  } else {
    nginx.writeSiteConf(get(id));
  }
  return { ok: true };
}

/** 站点到期状态变化后重写 vhost。返回状态发生变化的站点 id，供调用方重载 Nginx */
const expiredState = new Map();

function checkExpiry() {
  const changed = [];
  for (const s of store.get().sites) {
    if (s.enabled === false) continue;
    const now = nginx.isExpired(s);
    const known = expiredState.has(s.id);
    // 面板关闭期间跨过到期时间的话，磁盘上的配置还是旧的，首次见到已到期也要重写
    if (!known ? now : now !== expiredState.get(s.id)) {
      nginx.writeSiteConf(s);
      changed.push(s.id);
    }
    expiredState.set(s.id, now);
  }
  for (const id of [...expiredState.keys()]) {
    if (!store.get().sites.some((s) => s.id === id)) expiredState.delete(id);
  }
  return changed;
}

// ------------------------------------------------------------ 运行时解析

/** 各运行时已安装版本，供面板下拉选择 */
function runtimeVersions(type) {
  return listVersions(type);
}

/**
 * 把用户填写的启动命令解析成 { exe, args }。
 * 首词是运行时代号（node/go/java/python）时替换为所选版本的可执行文件，
 * 这样同一份命令在不同版本间切换时无需改路径。
 */
function resolveCommand(site) {
  const parts = splitArgs(site.startCommand);
  if (!parts.length) throw new Error(t('err.needCommand'));

  const key = site.type;
  const bin = binPath(key, site.runtimeVersion, 'exe');
  if (!bin) throw new Error(t('err.notInstalled', { name: `${TYPE_LABEL[key]} ${site.runtimeVersion}` }));

  const first = parts[0].toLowerCase().replace(/\.(exe|cmd|bat)$/i, '');
  const args = (first === key || first === 'node' || first === 'go' || first === 'java' || first === 'python')
    ? parts.slice(1)
    : parts;

  return { exe: bin, args };
}

/** 支持双引号与单引号的简单分词，不经过 shell，避免命令注入 */
function splitArgs(cmd) {
  const out = [];
  let cur = '';
  let quote = null;
  for (const ch of String(cmd)) {
    if (quote) {
      if (ch === quote) quote = null;
      else cur += ch;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (/\s/.test(ch)) {
      if (cur) { out.push(cur); cur = ''; }
    } else {
      cur += ch;
    }
  }
  if (cur) out.push(cur);
  return out;
}

function runtimeEnv(site) {
  const dir = versionDir(site.type, site.runtimeVersion);
  const env = {
    PORT: String(site.port),
    DCPANEL_SITE: site.id,
    ...(site.env || {}),
  };
  if (site.type === 'java') {
    env.JAVA_HOME = dir;
    env.PATH = path.join(dir, 'bin') + path.delimiter + (process.env.PATH || '');
  } else if (site.type === 'node') {
    env.NODE_ENV = env.NODE_ENV || 'production';
    env.PATH = dir + path.delimiter + (process.env.PATH || '');
  } else if (site.type === 'go') {
    env.GOROOT = dir;
    env.GOPATH = env.GOPATH || path.join(P.data, 'gopath');
    env.GOCACHE = env.GOCACHE || path.join(P.data, 'gocache');
    env.PATH = path.join(dir, 'bin') + path.delimiter + (process.env.PATH || '');
    ensureDir(env.GOPATH);
    ensureDir(env.GOCACHE);
  } else if (site.type === 'python') {
    env.PYTHONUNBUFFERED = '1';
    env.PYTHONHOME = dir;
    env.PATH = path.join(dir, 'Scripts') + path.delimiter + dir + path.delimiter + (process.env.PATH || '');
  }
  return env;
}

// ------------------------------------------------------------ 应用站点启停

async function startApp(id) {
  const site = get(id);
  if (site.type === 'php') throw new Error(t('err.phpSitePool'));
  if (!site.enabled) throw new Error(t('err.siteDisabled'));

  const { exe, args } = resolveCommand(site);
  if (!fs.existsSync(site.root)) throw new Error(t('err.siteRootMissing', { root: site.root }));

  const cmd = args.map((a) => a.replace(/\{port\}/g, String(site.port)));
  const r = proc.start(siteProcId(id), exe, cmd, {
    cwd: site.root,
    env: runtimeEnv(site),
    logFile: path.join(logDir(id), 'app.log'),
  });
  return { ok: true, pid: r.pid, command: `${exe} ${cmd.join(' ')}` };
}

function stopApp(id) {
  const site = get(id);
  if (site.type === 'php') return { ok: true };
  const ok = proc.stop(siteProcId(id));
  return { ok: true, stopped: ok };
}

async function restartApp(id) {
  stopApp(id);
  await new Promise((r) => setTimeout(r, 600));
  return startApp(id);
}

/** 读取应用站点日志尾部 */
function appLogs(id, lines = 200) {
  const file = path.join(logDir(id), 'app.log');
  if (!fs.existsSync(file)) return '';
  const size = fs.statSync(file).size;
  const read = Math.min(size, 256 * 1024);
  const fd = fs.openSync(file, 'r');
  const buf = Buffer.alloc(read);
  fs.readSync(fd, buf, 0, read, size - read);
  fs.closeSync(fd);
  return buf.toString('utf8').split(/\r?\n/).slice(-lines).join('\n');
}

function clearLogs(id) {
  const file = path.join(logDir(id), 'app.log');
  if (fs.existsSync(file)) fs.writeFileSync(file, '', 'utf8');
  return { ok: true };
}

/** 各类型的启动命令模板，供面板新建站点时预填 */
function templates(type, port = 3000) {
  return {
    type,
    label: TYPE_LABEL[type],
    versions: runtimeVersions(type),
    startCommand: (DEFAULT_START[type] || '').replace('{port}', String(port)),
  };
}

/** PHP 站点的独立进程池（未申请独立进程时返回 skipped） */
async function startPool(id) {
  const site = get(id);
  if (site.type !== 'php') throw new Error(t('err.phpSitePool'));
  if (!site.enabled) throw new Error(t('err.siteDisabled'));
  return php.startSitePool(site);
}

function stopPool(id) {
  const site = get(id);
  if (site.type !== 'php') return { ok: true, stopped: [] };
  return php.stopSitePool(site);
}

async function restartPool(id) {
  const site = get(id);
  if (site.type !== 'php') throw new Error(t('err.phpSitePool'));
  return php.restartSitePool(site);
}

module.exports = {
  ALL_TYPES, APP_TYPES, TYPE_LABEL, DEFAULT_START,
  list, get, create, update, remove, setEnabled, checkExpiry,
  startApp, stopApp, restartApp, appStatus, appLogs, clearLogs,
  startPool, stopPool, restartPool,
  runtimeVersions, templates, resolveCommand, siteRoot, logDir,
};
