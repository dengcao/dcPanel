/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * PHP 管理：多版本并存、php.ini 生成与扩展开关、php-cgi 进程池。
 *
 * Windows 上没有 php-fpm，只能用 php-cgi.exe，而单个 php-cgi 进程
 * 一次只能处理一个请求。因此每个 PHP 版本起一组进程，
 * 各自绑定 basePort..basePort+workers-1，由 Nginx upstream 做负载均衡。
 * 站点也可以申请一组独立进程，避免和同版本的其他站点抢进程。
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { P, ensureDir, listVersions, versionDir, binPath, toPosix } = require('./paths');
const store = require('./store');
const proc = require('./proc');
const { t } = require('./i18n');

const POOL_PREFIX = 'php-pool-';
const SITE_POOL_PREFIX = 'php-site-';
const DEFAULT_WORKERS = 5;
const MAX_WORKERS = 32;

/** 默认进程池起始端口：9000 + 主版本*100 + 次版本*10，天然避免版本间冲突 */
function defaultBasePort(version) {
  const [maj, min] = String(version).split('.').map((n) => parseInt(n, 10) || 0);
  return 9000 + maj * 100 + min * 10;
}

function poolId(version) { return POOL_PREFIX + version; }

/** upstream 名称，Nginx 标识符不能含点 */
function upstreamName(version) { return 'php_' + String(version).replace(/\./g, '_'); }

function phpDir(version) { return versionDir('php', version); }

/** 逐段比较版本号，返回负数 / 0 / 正数 */
function cmpVersion(a, b) {
  const pa = String(a).split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}

// ------------------------------------------------------------ 可用性探测

/** version -> { ok, error }。缺 VC 运行库时 php-cgi 会在加载阶段直接退出 */
const probeCache = new Map();

/** 实际跑一下 php-cgi -v，确认这个版本在本机真的起得来 */
async function probe(version) {
  const cgi = binPath('php', version, 'cgi');
  if (!cgi) {
    const r = { ok: false, error: t('err.phpNoCgi', { version }) };
    probeCache.set(version, r);
    return r;
  }
  const res = await proc.run(cgi, ['-v'], { cwd: phpDir(version), timeout: 20000 });
  const out = `${res.stdout || ''}\n${res.stderr || ''}`.trim();
  const ok = res.code === 0 && /PHP\s+\d+\./i.test(out);
  const r = {
    ok,
    error: ok ? null : (out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, 3).join(' ') || t('err.phpProbeFailed', { version })),
  };
  probeCache.set(version, r);
  return r;
}

async function probeAll() {
  const list = versions();
  await Promise.all(list.map((v) => probe(v.version).catch(() => {})));
  return list.map((v) => ({ version: v.version, ...(probeCache.get(v.version) || { ok: null, error: null }) }));
}

function probeResult(version) { return probeCache.get(version) || null; }

/** 未探测过的版本先当作可用，避免面板刚启动时把所有版本都判死 */
function isUsable(version) {
  const r = probeCache.get(version);
  return r ? r.ok : true;
}

/**
 * phpMyAdmin 使用的 PHP 版本。phpMyAdmin 5.2 要求 PHP >= 7.2，
 * 面板未指定、指定版本未安装、版本过低或在本机跑不起来时，退回满足要求的最高版本。
 */
function pmaVersion() {
  const cfg = store.get();
  const usable = versions().filter((v) => v.hasCgi && isUsable(v.version)).map((v) => v.version);
  const ok = (v) => usable.includes(v) && cmpVersion(v, '7.2') >= 0;
  const want = cfg.phpmyadmin.phpVersion || cfg.php.default;
  if (ok(want)) return want;
  const candidates = usable.filter(ok).sort(cmpVersion);
  return candidates.length ? candidates[candidates.length - 1] : null;
}

/** 已安装的 PHP 版本列表 */
function versions() {
  return listVersions('php').map((v) => {
    const probe = probeCache.get(v);
    return {
      version: v,
      dir: phpDir(v),
      hasCgi: !!binPath('php', v, 'cgi'),
      hasCli: !!binPath('php', v, 'cli'),
      iniExists: fs.existsSync(path.join(phpDir(v), 'php.ini')),
      usable: probe ? probe.ok : null,
      probeError: probe ? probe.error : null,
    };
  });
}

async function info(version) {
  const exe = binPath('php', version, 'cli');
  if (!exe) return { ok: false, error: t('err.phpVerMissing') };
  const r = await proc.run(exe, ['-v']);
  const r2 = await proc.run(exe, ['-r', 'echo PHP_VERSION."|".PHP_INT_SIZE."|".(extension_loaded("openssl")?"ssl":"nossl");']);
  const [ver, intSize, ssl] = (r2.stdout || '').trim().split('|');
  return {
    ok: r.code === 0,
    version: ver || version,
    raw: (r.stdout || '').trim(),
    bits: intSize === '8' ? 64 : 32,
    openssl: ssl === 'ssl',
  };
}

// ------------------------------------------------------------ php.ini

function iniPath(version) {
  return path.join(phpDir(version), 'php.ini');
}

/** 读取 ini 原文，供面板的配置文件编辑器使用 */
function readIni(version) {
  const p = iniPath(version);
  return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
}

function writeIni(version, content) {
  const p = iniPath(version);
  const bak = p + '.bak';
  if (fs.existsSync(p)) { try { fs.copyFileSync(p, bak); } catch { /* 备份失败不阻塞保存 */ } }
  fs.writeFileSync(p, content, 'utf8');
  return { ok: true, backup: fs.existsSync(bak) ? bak : null };
}

/**
 * 在 ini 文本中应用若干键值：命中则替换（无论原本是否被注释），否则追加到末尾。
 */
function applyIni(text, overrides) {
  const lines = text.split(/\r?\n/);
  const pending = new Map(Object.entries(overrides));

  const out = lines.map((line) => {
    const m = line.match(/^\s*;?\s*([A-Za-z_][A-Za-z0-9_.]*)\s*=/);
    if (!m) return line;
    const key = m[1];
    if (!pending.has(key)) return line;
    const val = pending.get(key);
    pending.delete(key);
    return val === null ? `;${key} =` : `${key} = ${val}`;
  });

  if (pending.size) {
    if (out.length && out[out.length - 1].trim() !== '') out.push('');
    out.push('; ---- dcPanel 自动追加 ----');
    for (const [k, v] of pending) out.push(v === null ? `;${k} =` : `${k} = ${v}`);
  }
  return out.join('\r\n');
}

/** 列出某版本 ext 目录下的扩展 */
function listExtensions(version) {
  const extDir = path.join(phpDir(version), 'ext');
  if (!fs.existsSync(extDir)) return [];
  const enabled = new Set(getPool(version).extensions || []);
  return fs.readdirSync(extDir)
    .filter((f) => f.toLowerCase().endsWith('.dll'))
    .map((f) => ({ file: f, name: f.replace(/^php_/, '').replace(/\.dll$/i, ''), enabled: enabled.has(f) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** 保存某版本的扩展启用列表并重写 php.ini */
function setExtensions(version, files) {
  store.update((cfg) => {
    if (!cfg.php.pools[version]) cfg.php.pools[version] = { basePort: defaultBasePort(version), workers: DEFAULT_WORKERS };
    cfg.php.pools[version].extensions = files;
  });
  ensureIni(version);
  return { ok: true };
}

function getPool(version) {
  const cfg = store.get();
  return cfg.php.pools[version] || { basePort: defaultBasePort(version), workers: DEFAULT_WORKERS, extensions: null };
}

/** 面板开放调节的 ini 项。upload/post/memory 三项要联动，否则大文件上传会被截断 */
const INI_PARAMS = [
  { key: 'memory_limit', def: '512M' },
  { key: 'upload_max_filesize', def: '1024M' },
  { key: 'post_max_size', def: '1024M' },
  { key: 'max_execution_time', def: '300' },
  { key: 'max_input_time', def: '300' },
  { key: 'max_file_uploads', def: '20' },
  { key: 'default_socket_timeout', def: '60' },
  { key: 'session.gc_maxlifetime', def: '1440' },
  { key: 'date.timezone', def: 'Asia/Shanghai' },
  { key: 'display_errors', def: 'Off' },
  { key: 'opcache.enable', def: '1' },
  { key: 'opcache.memory_consumption', def: '128' },
  { key: 'opcache.max_accelerated_files', def: '10000' },
  { key: 'opcache.revalidate_freq', def: '2' },
];

/** 写进 ini 时需要加引号的项 */
const QUOTED_PARAMS = new Set(['date.timezone']);

/** 某版本当前的可调参数（用户改过的优先） */
function params(version) {
  const saved = getPool(version).params || {};
  const out = {};
  for (const p of INI_PARAMS) out[p.key] = saved[p.key] !== undefined ? saved[p.key] : p.def;
  return out;
}

/** 保存参数并立刻写进该版本的 php.ini */
function setParams(version, patch) {
  const next = params(version);
  for (const [k, v] of Object.entries(patch || {})) {
    if (!INI_PARAMS.some((p) => p.key === k)) continue;
    const val = String(v === undefined || v === null ? '' : v).trim();
    if (val) next[k] = val;
  }
  store.update((cfg) => {
    if (!cfg.php.pools[version]) cfg.php.pools[version] = { basePort: defaultBasePort(version), workers: DEFAULT_WORKERS };
    cfg.php.pools[version].params = next;
  });
  const p = ensureIni(version);
  const text = fs.readFileSync(p, 'utf8');
  fs.writeFileSync(p, applyIni(text, paramOverrides(next)), 'utf8');
  return { ok: true, needRestart: true, params: next };
}

function paramOverrides(values) {
  const out = {};
  for (const [k, v] of Object.entries(values)) out[k] = QUOTED_PARAMS.has(k) ? `"${v}"` : v;
  return out;
}

/** dcPanel 管理的 ini 键：路径类由面板计算，其余取用户设置 */
function defaultIniOverrides(version) {
  const dir = phpDir(version);
  const logDir = path.join(P.phpLogs, version);
  ensureDir(logDir);
  ensureDir(path.join(P.data, 'tmp', version));

  const [maj, min] = String(version).split('.').map((n) => parseInt(n, 10) || 0);
  // opcache 自 5.5 起才随 PHP 发布；E_DEPRECATED 是 5.3 才有的常量。旧版本写进去会变成无效指令
  const hasOpcache = maj > 5 || (maj === 5 && min >= 5);
  const errorReporting = maj > 5 || (maj === 5 && min >= 3) ? 'E_ALL & ~E_DEPRECATED & ~E_STRICT' : 'E_ALL & ~E_STRICT';

  const values = params(version);
  if (!hasOpcache) {
    for (const k of Object.keys(values)) if (k.startsWith('opcache.')) delete values[k];
  }

  return {
    extension_dir: `"${toPosix(path.join(dir, 'ext'))}"`,
    'session.save_path': `"${toPosix(path.join(P.data, 'tmp', version))}"`,
    'error_log': `"${toPosix(path.join(logDir, 'php_error.log'))}"`,
    'error_reporting': errorReporting,
    'log_errors': 'On',
    'cgi.fix_pathinfo': '1',
    ...paramOverrides(values),
  };
}

/**
 * 面板目录被移动或 data/tmp 被清理后，ini 里的绝对路径会失效。
 * 只修复指向不存在位置的路径键，用户改过且仍然有效的值保持不动。
 */
function stalePathOverrides(text, overrides) {
  const fix = {};
  for (const key of ['extension_dir', 'session.save_path', 'error_log']) {
    const m = text.match(new RegExp('^\\s*;?\\s*' + key.replace(/\./g, '\\.') + '\\s*=\\s*(.*)$', 'im'));
    const cur = m ? m[1].trim().replace(/^"(.*)"$/, '$1') : '';
    const want = String(overrides[key]).replace(/^"(.*)"$/, '$1');
    if (cur === want) continue;
    const probe = key === 'error_log' ? path.dirname(cur) : cur;
    if (!cur || !fs.existsSync(probe)) fix[key] = overrides[key];
  }
  return fix;
}

/**
 * 生成 php.ini。首次以官方 php.ini-production 为模板；
 * 之后保留用户手工改动的部分，只刷新 dcPanel 管理的键。
 */
function ensureIni(version) {
  const dir = phpDir(version);
  if (!fs.existsSync(dir)) throw new Error(t('err.notInstalled', { name: `PHP ${version}` }));
  const p = iniPath(version);
  const overrides = defaultIniOverrides(version);

  if (fs.existsSync(p)) {
    const text = fs.readFileSync(p, 'utf8');
    const fix = stalePathOverrides(text, overrides);
    if (Object.keys(fix).length) fs.writeFileSync(p, applyIni(text, fix), 'utf8');
    return p;
  }

  // 5.3 起叫 production / development，更早的版本只有 recommended / dist
  const tpl = ['php.ini-production', 'php.ini-development', 'php.ini-recommended', 'php.ini-dist']
    .map((f) => path.join(dir, f))
    .find((f) => fs.existsSync(f));
  if (!tpl) throw new Error(t('err.iniTemplateMissing', { version }));
  let text = fs.readFileSync(tpl, 'utf8');

  text = applyIni(text, overrides);

  // 启用扩展：默认打开一批常用扩展，其余由用户在面板里勾选
  const pool = getPool(version);
  const wanted = pool.extensions || defaultExtensions(version);
  const extDir = path.join(dir, 'ext');
  const lines = ['', '; ---- dcPanel 扩展配置 ----'];
  for (const f of wanted) {
    if (fs.existsSync(path.join(extDir, f))) lines.push(`extension=${f}`);
  }
  text += '\r\n' + lines.join('\r\n') + '\r\n';

  fs.writeFileSync(p, text, 'utf8');
  return p;
}

/** 为全部已安装版本生成 php.ini。单个版本失败不影响其它版本 */
function ensureAllIni() {
  const done = [];
  const failed = [];
  for (const v of versions()) {
    try { done.push({ version: v.version, ini: ensureIni(v.version) }); } catch (e) { failed.push({ version: v.version, error: e.message }); }
  }
  return { ok: failed.length === 0, done, failed };
}

/** 各版本默认启用的扩展。不同大版本扩展文件名有差异，逐一按存在性过滤。 */
function defaultExtensions(version) {
  const common = [
    'php_curl.dll', 'php_fileinfo.dll', 'php_gd2.dll', 'php_intl.dll',
    'php_mbstring.dll', 'php_openssl.dll', 'php_pdo_mysql.dll', 'php_mysqli.dll',
    'php_sodium.dll', 'php_zip.dll', 'php_exif.dll', 'php_soap.dll',
    'php_ldap.dll', 'php_bcmath.dll', 'php_gettext.dll',
  ];
  const major = parseInt(String(version).split('.')[0], 10) || 0;
  const extra = [];
  if (major >= 7) extra.push('php_pdo_sqlite.dll', 'php_sqlite3.dll');
  if (major >= 8) extra.push('php_pgsql.dll');
  const ext = path.join(phpDir(version), 'ext');
  if (!fs.existsSync(ext)) return [];
  return [...common, ...extra].filter((f) => fs.existsSync(path.join(ext, f)));
}

// ------------------------------------------------------------ 版本进程池

function poolPorts(version) {
  const pool = getPool(version);
  const n = Math.max(1, Math.min(MAX_WORKERS, pool.workers || DEFAULT_WORKERS));
  return Array.from({ length: n }, (_, i) => (pool.basePort || defaultBasePort(version)) + i);
}

/** 起一组 php-cgi 进程，id 前缀区分版本池与站点池 */
async function spawnWorkers(prefix, version, ports) {
  const cgi = binPath('php', version, 'cgi');
  if (!cgi) throw new Error(t('err.phpNoCgi', { version }));
  ensureIni(version);
  const ini = iniPath(version);
  const started = [];
  const errors = [];

  for (const port of ports) {
    const id = `${prefix}${port}`;
    const cur = proc.status(id);
    if (cur.running) { started.push({ id, port, pid: cur.pid }); continue; }
    try {
      const r = proc.start(id, cgi, ['-b', `127.0.0.1:${port}`, '-c', ini], {
        cwd: phpDir(version),
        logFile: path.join(P.phpLogs, version, `php-cgi-${port}.log`),
      });
      started.push({ id, port, pid: r.pid });
    } catch (e) {
      errors.push({ port, error: e.message });
    }
  }
  return { started, errors };
}

async function startPool(version) {
  const { started, errors } = await spawnWorkers(poolId(version) + '-', version, poolPorts(version));
  store.update((cfg) => { cfg.php.pools[version] = { ...getPool(version), enabled: started.length > 0 }; });
  return { ok: errors.length === 0, started, errors };
}

function stopPool(version) {
  const stopped = [];
  for (const port of poolPorts(version)) {
    const id = `${poolId(version)}-${port}`;
    if (proc.stop(id)) stopped.push(id);
  }
  store.update((cfg) => { if (cfg.php.pools[version]) cfg.php.pools[version].enabled = false; });
  return { ok: true, stopped };
}

async function restartPool(version) {
  stopPool(version);
  await new Promise((r) => setTimeout(r, 800));
  return startPool(version);
}

function workerStatus(prefix, ports) {
  const workers = ports.map((port) => {
    const s = proc.status(`${prefix}${port}`);
    return { port, running: s.running, pid: s.pid || null };
  });
  return { workers, running: workers.filter((w) => w.running).length };
}

function poolStatus(version) {
  const ports = poolPorts(version);
  const { workers, running } = workerStatus(poolId(version) + '-', ports);
  return {
    version,
    basePort: ports[0],
    workers,
    running,
    total: workers.length,
    active: running > 0,
    upstream: upstreamName(version),
  };
}

function allPools() {
  return versions().map((v) => poolStatus(v.version));
}

function stopAllPools() {
  const r = versions().map((v) => stopPool(v.version));
  for (const s of store.get().sites) stopSitePool(s);
  return r;
}

/** 修改进程池端口或进程数。端口变化后需要重启该版本的进程池。 */
function updatePool(version, { basePort, workers }) {
  const cur = getPool(version);
  const next = {
    ...cur,
    basePort: basePort === undefined ? cur.basePort : Number(basePort),
    workers: workers === undefined ? cur.workers : Math.max(1, Math.min(MAX_WORKERS, Number(workers))),
  };
  store.update((cfg) => { cfg.php.pools[version] = next; });
  return { ok: true, pool: next, needRestart: next.basePort !== cur.basePort || next.workers !== cur.workers };
}

// ------------------------------------------------------------ 站点独立进程池

/** 站点申请了独立进程数时才返回池信息，否则返回 null（走版本公共池） */
function sitePool(site) {
  const workers = Math.max(0, Math.min(MAX_WORKERS, Number(site.phpWorkers) || 0));
  if (!workers || site.type !== 'php') return null;
  return {
    id: site.id,
    name: site.name,
    version: site.phpVersion,
    basePort: Number(site.phpBasePort) || 0,
    workers,
    upstream: 'php_site_' + String(site.id).replace(/[^a-zA-Z0-9]/g, '_'),
  };
}

/** 已被版本池与站点池占用的端口 */
function usedPorts() {
  const cfg = store.get();
  const used = new Set();
  for (const v of listVersions('php')) {
    for (const p of poolPorts(v)) used.add(p);
  }
  for (const s of cfg.sites) {
    const pool = sitePool(s);
    if (!pool) continue;
    for (let i = 0; i < pool.workers; i++) used.add(pool.basePort + i);
  }
  return used;
}

/** 给站点分配一段连续且未被占用的端口 */
function allocSiteBasePort(workers, skipId = null) {
  const used = usedPorts();
  const skip = skipId ? store.get().sites.find((s) => s.id === skipId) : null;
  const skipPool = skip ? sitePool(skip) : null;
  if (skipPool) for (let i = 0; i < skipPool.workers; i++) used.delete(skipPool.basePort + i);
  for (let base = 9500; base + workers < 20000; base++) {
    let free = true;
    for (let i = 0; i < workers; i++) if (used.has(base + i)) { free = false; break; }
    if (free) return base;
  }
  return 9500;
}

function sitePoolPorts(site) {
  const pool = sitePool(site);
  if (!pool) return [];
  return Array.from({ length: pool.workers }, (_, i) => pool.basePort + i);
}

async function startSitePool(site) {
  const pool = sitePool(site);
  if (!pool) return { ok: true, skipped: true };
  const { started, errors } = await spawnWorkers(`${SITE_POOL_PREFIX}${site.id}-`, pool.version, sitePoolPorts(site));
  return { ok: errors.length === 0, started, errors };
}

function stopSitePool(site) {
  const pool = sitePool(site);
  if (!pool) return { ok: true, stopped: [] };
  const stopped = [];
  for (const port of sitePoolPorts(site)) {
    if (proc.stop(`${SITE_POOL_PREFIX}${site.id}-${port}`)) stopped.push(port);
  }
  return { ok: true, stopped };
}

async function restartSitePool(site) {
  stopSitePool(site);
  await new Promise((r) => setTimeout(r, 600));
  return startSitePool(site);
}

function sitePoolStatus(site) {
  const pool = sitePool(site);
  if (!pool) return null;
  const ports = sitePoolPorts(site);
  const { workers, running } = workerStatus(`${SITE_POOL_PREFIX}${site.id}-`, ports);
  return {
    version: pool.version,
    site: { id: pool.id, name: pool.name },
    basePort: ports[0],
    workers,
    running,
    total: workers.length,
    active: running > 0,
    upstream: pool.upstream,
  };
}

/** 所有站点独立池的状态 */
function sitePools() {
  return store.get().sites.map((s) => sitePoolStatus(s)).filter(Boolean);
}

function stopAllSitePools() {
  return store.get().sites.map((s) => stopSitePool(s)).filter((r) => r.stopped.length);
}

module.exports = {
  versions, info, readIni, writeIni, ensureIni, ensureAllIni, listExtensions, setExtensions,
  defaultBasePort, upstreamName, poolPorts, startPool, stopPool, restartPool, poolStatus, allPools,
  stopAllPools, updatePool, getPool, iniPath, applyIni, cmpVersion, pmaVersion,
  probe, probeAll, probeResult, isUsable,
  INI_PARAMS, params, setParams,
  sitePool, sitePoolPorts, sitePoolStatus, sitePools, startSitePool, stopSitePool, restartSitePool,
  stopAllSitePools, allocSiteBasePort, DEFAULT_WORKERS, MAX_WORKERS,
};
