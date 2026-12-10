/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 数据库管理：MySQL 与 MariaDB 双引擎并存。
 * 默认端口 MySQL 3306、MariaDB 3307，均可在面板中修改。
 *
 * 大文件导入导出走命令行客户端并以流方式读写文件，
 * 不经过 PHP，因此不受 upload_max_filesize / post_max_size 限制；
 * 真正需要放宽的是服务端 max_allowed_packet，已在 my.ini 中一并调大。
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { P, ensureDir, listVersions, versionDir, toPosix } = require('./paths');
const store = require('./store');
const proc = require('./proc');
const { t } = require('./i18n');

const ENGINES = {
  mysql: {
    key: 'mysql',
    label: 'MySQL',
    server: ['bin/mysqld.exe'],
    client: ['bin/mysql.exe'],
    dump: ['bin/mysqldump.exe'],
    admin: ['bin/mysqladmin.exe'],
    init: null,                       // 用 mysqld --initialize-insecure
    dataDir: P.mysqlData,
    authPlugin: 'caching_sha2_password',
  },
  mariadb: {
    key: 'mariadb',
    label: 'MariaDB',
    server: ['bin/mariadbd.exe', 'bin/mysqld.exe'],
    client: ['bin/mariadb.exe', 'bin/mysql.exe'],
    dump: ['bin/mariadb-dump.exe', 'bin/mysqldump.exe'],
    admin: ['bin/mariadb-admin.exe', 'bin/mysqladmin.exe'],
    init: ['bin/mariadb-install-db.exe', 'bin/mysql_install_db.exe'],
    dataDir: P.mariadbData,
    authPlugin: 'mysql_native_password',
  },
};

const SYSTEM_DBS = new Set(['information_schema', 'performance_schema', 'mysql', 'sys']);

// ------------------------------------------------------------ 基础解析

function activeVersion(key) {
  const cfg = store.get();
  const installed = listVersions(key);
  if (cfg.active[key] && installed.includes(cfg.active[key])) return cfg.active[key];
  return installed[0] || null;
}

function installDir(key) { const v = activeVersion(key); return v ? versionDir(key, v) : null; }

/** 在多个候选相对路径中挑第一个存在的 */
function resolveBin(key, kind) {
  const dir = installDir(key);
  if (!dir) return null;
  for (const rel of ENGINES[key][kind] || []) {
    const p = path.join(dir, rel);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function iniPath(key) { return path.join(P.conf, key, 'my.ini'); }
function procId(key) { return 'db-' + key; }
function port(key) { return store.get().ports[key]; }
function rootPassword(key) { return store.get().db[key].rootPassword; }

// ------------------------------------------------------------ 配置生成

function generateIni(key) {
  const dir = installDir(key);
  if (!dir) throw new Error(t('err.notInstalled', { name: ENGINES[key].label }));
  const eng = ENGINES[key];
  ensureDir(path.dirname(iniPath(key)));
  ensureDir(eng.dataDir);
  ensureDir(P.dbLogs);

  const version = activeVersion(key);
  const isMySQL84Plus = key === 'mysql' && /^8\.[4-9]/.test(version) ;

  const body = `[mysqld]
basedir="${toPosix(dir)}"
datadir="${toPosix(eng.dataDir)}"
port=${port(key)}
character-set-server=utf8mb4
collation-server=utf8mb4_general_ci
default-storage-engine=InnoDB
skip-name-resolve
log-error="${toPosix(path.join(P.dbLogs, key + '-error.log'))}"

# 大文件导入导出：单条语句与单次网络包上限
max_allowed_packet=1024M
net_read_timeout=600
net_write_timeout=600
wait_timeout=28800
interactive_timeout=28800

innodb_buffer_pool_size=256M
innodb_file_per_table=1
max_connections=500
${isMySQL84Plus ? '\n# 让 PHP 5.6 / 7.0 这类不支持 caching_sha2_password 的旧客户端也能连接\nmysql_native_password=ON\n' : ''}
[client]
port=${port(key)}
default-character-set=utf8mb4
# 客户端侧同样要放宽，否则单条 INSERT 超过 16MB 时 mysql / mysqldump 会直接报错
max_allowed_packet=1024M

[mysql]
default-character-set=utf8mb4
`;

  const tmp = iniPath(key) + '.tmp';
  fs.writeFileSync(tmp, body, 'utf8');
  fs.renameSync(tmp, iniPath(key));
  return iniPath(key);
}

function readConf(key) {
  const p = iniPath(key);
  return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
}

function writeConf(key, content) {
  ensureDir(path.dirname(iniPath(key)));
  const p = iniPath(key);
  const bak = p + '.bak';
  if (fs.existsSync(p)) { try { fs.copyFileSync(p, bak); } catch { /* 忽略 */ } }
  fs.writeFileSync(p, content, 'utf8');
  return { ok: true, backup: bak };
}

// ------------------------------------------------------------ 初始化

function isInitialized(key) {
  const dir = ENGINES[key].dataDir;
  if (!fs.existsSync(dir)) return false;
  const marker = key === 'mysql' ? path.join(dir, 'mysql') : path.join(dir, 'mysql');
  return fs.existsSync(marker) && fs.readdirSync(dir).length > 1;
}

async function initData(key) {
  if (isInitialized(key)) return { ok: true, already: true };
  const eng = ENGINES[key];
  ensureDir(eng.dataDir);
  generateIni(key);

  if (key === 'mysql') {
    const server = resolveBin(key, 'server');
    if (!server) throw new Error(t('err.notInstalled', { name: 'MySQL' }));
    const r = await proc.run(server, ['--defaults-file=' + iniPath(key), '--initialize-insecure', '--console'], { timeout: 300000 });
    if (r.code !== 0) throw new Error(t('err.mysqlInitFailed') + (r.stderr || r.stdout).slice(-2000));
  } else {
    const initBin = resolveBin(key, 'init');
    if (!initBin) throw new Error(t('err.mariadbInitBin'));
    const r = await proc.run(initBin, [`--datadir=${eng.dataDir}`], { timeout: 300000 });
    if (r.code !== 0) throw new Error(t('err.mariadbInitFailed') + (r.stderr || r.stdout).slice(-2000));
  }

  store.update((cfg) => { cfg.db[key].initialized = true; });
  return { ok: true };
}

// ------------------------------------------------------------ 启停

async function start(key) {
  const server = resolveBin(key, 'server');
  if (!server) throw new Error(t('err.notInstalled', { name: ENGINES[key].label }));
  await initData(key);
  generateIni(key);

  if (proc.status(procId(key)).running) return { ok: true, already: true };

  const opts = { cwd: installDir(key), logFile: path.join(P.dbLogs, key + '-stdout.log') };
  const base = ['--defaults-file=' + iniPath(key)];
  let r = proc.start(procId(key), server, base, opts);

  // 面板保存的密码连不上（多为首次初始化）时，带 --init-file 重新配好 root 再启动
  if (!(await waitReady(key, rootPassword(key), 45))) {
    proc.stop(procId(key));
    await sleep(2000);
    r = proc.start(procId(key), server, [...base, '--init-file=' + writeInitSql(key)], opts);
    if (!(await waitReady(key, rootPassword(key), 60))) {
      throw new Error(t('err.dbStartFailed', { name: ENGINES[key].label, key }));
    }
  }

  store.update((cfg) => { cfg.services[key] = true; });
  return { ok: true, pid: r.pid };
}

async function stop(key) {
  const admin = resolveBin(key, 'admin');
  if (admin && proc.status(procId(key)).running) {
    await proc.run(admin, ['--defaults-file=' + iniPath(key), '-u', 'root', 'shutdown'], {
      env: { MYSQL_PWD: rootPassword(key) },
      timeout: 30000,
    });
    await new Promise((r) => setTimeout(r, 1200));
  }
  proc.stop(procId(key));
  store.update((cfg) => { cfg.services[key] = false; });
  return { ok: true };
}

async function restart(key) {
  await stop(key);
  return start(key);
}

function status(key) {
  const s = proc.status(procId(key));
  return {
    key,
    label: ENGINES[key].label,
    running: s.running,
    pid: s.pid || null,
    startedAt: s.startedAt || null,
    version: activeVersion(key),
    port: port(key),
    initialized: isInitialized(key),
  };
}

function allStatus() {
  return ['mysql', 'mariadb'].map(status);
}

// ------------------------------------------------------------ SQL 执行

function clientArgs(key, extra = []) {
  return ['--defaults-file=' + iniPath(key), '-u', 'root', '--batch', '--skip-column-names', ...extra];
}

function clientEnv(key) {
  return { MYSQL_PWD: rootPassword(key) };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 试连一次，区分「还没起来」与「账号密码不对」 */
async function tryConnect(key, pwd) {
  const client = resolveBin(key, 'client');
  if (!client) return { ok: false, auth: false };
  const r = await proc.run(client, [...clientArgs(key), '-e', 'SELECT 1;'], {
    env: { MYSQL_PWD: pwd }, cwd: installDir(key), timeout: 20000,
  });
  const msg = r.stderr || r.stdout || '';
  return { ok: r.code === 0, auth: /1045|1130|Access denied|not allowed to connect/i.test(msg) };
}

async function waitReady(key, pwd, tries = 60) {
  let authFails = 0;
  for (let i = 0; i < tries; i++) {
    const r = await tryConnect(key, pwd);
    if (r.ok) return true;
    // 服务端已经起来了，只是账号或密码不对，继续等没有意义
    if (r.auth && ++authFails >= 2) return false;
    if (i > 3 && !proc.status(procId(key)).running) return false;
    await sleep(1000);
  }
  return false;
}

/**
 * 初始化出来的 root 只有 localhost 账号且没有密码，
 * 而 my.ini 里开了 skip-name-resolve，客户端实际以 127.0.0.1 连接，会被拒绝。
 * 这里用 --init-file 一次性补齐回环地址账号并写入面板配置的密码。
 */
function writeInitSql(key) {
  const escaped = String(rootPassword(key)).replace(/'/g, "''");
  const lines = [];
  for (const host of ['localhost', '127.0.0.1', '::1']) {
    const identify = key === 'mysql'
      ? `IDENTIFIED WITH ${ENGINES[key].authPlugin} BY '${escaped}'`
      : `IDENTIFIED BY '${escaped}'`;
    lines.push(`CREATE USER IF NOT EXISTS 'root'@'${host}' ${identify};`);
    lines.push(`ALTER USER 'root'@'${host}' ${identify};`);
    lines.push(`GRANT ALL PRIVILEGES ON *.* TO 'root'@'${host}' WITH GRANT OPTION;`);
  }
  lines.push('FLUSH PRIVILEGES;');
  const file = path.join(path.dirname(iniPath(key)), 'init-root.sql');
  fs.writeFileSync(file, lines.join('\n') + '\n', 'utf8');
  return file;
}

/** 执行一条 SQL 并返回输出行 */
async function query(key, sql, db) {
  const client = resolveBin(key, 'client');
  if (!client) throw new Error(t('err.notInstalled', { name: ENGINES[key].label }));
  const args = clientArgs(key, db ? [db] : []);
  args.push('-e', sql);
  const r = await proc.run(client, args, { env: clientEnv(key), cwd: installDir(key), timeout: 300000 });
  if (r.code !== 0) throw new Error((r.stderr || r.stdout).trim());
  return (r.stdout || '').split(/\r?\n/).filter((l) => l.length > 0);
}

function esc(name) {
  return '`' + String(name).replace(/`/g, '``') + '`';
}

// ------------------------------------------------------------ 库与用户

async function listDatabases(key) {
  const rows = await query(key, 'SHOW DATABASES;');
  const names = rows.filter((n) => !SYSTEM_DBS.has(n));
  const out = [];
  for (const name of names) {
    let size = 0;
    let tables = 0;
    try {
      const r = await query(key, `SELECT COUNT(*), IFNULL(SUM(data_length+index_length),0) FROM information_schema.tables WHERE table_schema='${name.replace(/'/g, "''")}';`);
      const [c, s] = (r[0] || '0\t0').split('\t');
      tables = parseInt(c, 10) || 0;
      size = parseInt(s, 10) || 0;
    } catch { /* 统计失败不影响列表 */ }
    out.push({ name, tables, size, engine: ENGINES[key].label });
  }
  return out;
}

async function createDatabase(key, name, charset = 'utf8mb4', collation = 'utf8mb4_general_ci') {
  if (!/^[A-Za-z0-9_$]{1,64}$/.test(name)) throw new Error(t('err.badDbName'));
  await query(key, `CREATE DATABASE ${esc(name)} DEFAULT CHARACTER SET ${charset} COLLATE ${collation};`);
  return { ok: true };
}

async function dropDatabase(key, name) {
  if (SYSTEM_DBS.has(name)) throw new Error(t('err.systemDb'));
  await query(key, `DROP DATABASE ${esc(name)};`);
  return { ok: true };
}

async function listUsers(key) {
  const rows = await query(key, "SELECT user, host FROM mysql.user WHERE user NOT IN ('mysql.sys','mysql.session','mysql.infoschema','system') ORDER BY user;");
  return rows.map((l) => { const [user, host] = l.split('\t'); return { user, host }; });
}

async function createUser(key, user, password, host = '%', db = null) {
  if (!/^[A-Za-z0-9_]{1,32}$/.test(user)) throw new Error(t('err.badUserName'));
  const plugin = ENGINES[key].authPlugin;
  const identify = key === 'mysql' ? ` IDENTIFIED WITH ${plugin} BY '${String(password).replace(/'/g, "''")}'` : ` IDENTIFIED BY '${String(password).replace(/'/g, "''")}'`;
  await query(key, `CREATE USER '${user}'@'${host}'${identify};`);
  if (db) await query(key, `GRANT ALL PRIVILEGES ON ${esc(db)}.* TO '${user}'@'${host}';`);
  await query(key, 'FLUSH PRIVILEGES;');
  return { ok: true };
}

async function dropUser(key, user, host = '%') {
  if (user === 'root') throw new Error(t('err.rootDelete'));
  await query(key, `DROP USER '${user}'@'${host}';`);
  return { ok: true };
}

async function grant(key, user, host, db) {
  await query(key, `GRANT ALL PRIVILEGES ON ${esc(db)}.* TO '${user}'@'${host}';`);
  await query(key, 'FLUSH PRIVILEGES;');
  return { ok: true };
}

async function setRootPassword(key, password) {
  const plugin = ENGINES[key].authPlugin;
  const stmt = key === 'mysql'
    ? `ALTER USER 'root'@'localhost' IDENTIFIED WITH ${plugin} BY '${String(password).replace(/'/g, "''")}';`
    : `ALTER USER 'root'@'localhost' IDENTIFIED BY '${String(password).replace(/'/g, "''")}';`;
  await query(key, stmt);
  await query(key, 'FLUSH PRIVILEGES;');
  store.update((cfg) => { cfg.db[key].rootPassword = password; });
  return { ok: true };
}

// ------------------------------------------------------------ 导入导出

/**
 * 导出数据库到 SQL 文件。
 * --single-transaction 保证 InnoDB 一致性且不锁表；--quick 逐行流式写出，内存占用恒定。
 */
async function exportDatabase(key, db, file, opts = {}) {
  const dump = resolveBin(key, 'dump');
  if (!dump) throw new Error(t('err.notInstalled', { name: ENGINES[key].label }));
  const args = ['--defaults-file=' + iniPath(key), '-u', 'root', '--single-transaction', '--quick', '--routines', '--triggers', '--events', '--hex-blob'];
  if (opts.dropTable) args.push('--add-drop-table');
  if (opts.completeInsert) args.push('--complete-insert');
  if (opts.noData) args.push('--no-data');
  args.push('--databases', db);
  const r = await proc.runToFile(dump, args, file, { env: clientEnv(key), cwd: installDir(key) });
  if (r.code !== 0) throw new Error(t('err.exportFailed') + r.stderr.slice(-2000));
  return { ok: true, file, bytes: r.bytes };
}

async function exportAll(key, file) {
  const dump = resolveBin(key, 'dump');
  if (!dump) throw new Error(t('err.notInstalled', { name: ENGINES[key].label }));
  const args = ['--defaults-file=' + iniPath(key), '-u', 'root', '--single-transaction', '--quick', '--routines', '--triggers', '--events', '--hex-blob', '--all-databases'];
  const r = await proc.runToFile(dump, args, file, { env: clientEnv(key), cwd: installDir(key) });
  if (r.code !== 0) throw new Error(t('err.exportFailed') + r.stderr.slice(-2000));
  return { ok: true, file, bytes: r.bytes };
}

/**
 * 导入 SQL 文件到指定库。
 * 以流方式把文件送入客户端 stdin，不整体读入内存，
 * 因此 10GB 的 dump 也只会占用恒定内存。.gz 文件会边解压边送入。
 */
async function importSql(key, db, file) {
  const client = resolveBin(key, 'client');
  if (!client) throw new Error(t('err.notInstalled', { name: ENGINES[key].label }));
  if (!fs.existsSync(file)) throw new Error(t('err.fileNotFound', { file }));
  const stat = fs.statSync(file);
  const gzip = isGzip(file);
  const args = ['--defaults-file=' + iniPath(key), '-u', 'root', '--batch'];
  if (db) args.push(db);
  const r = await proc.runWithFileStdin(client, args, file, {
    env: clientEnv(key),
    cwd: installDir(key),
    gzip,
  });
  if (r.code !== 0) throw new Error(t('err.importFailed') + r.stderr.slice(-3000));
  return { ok: true, bytes: stat.size, gzip };
}

/** 按文件头判断是否为 gzip，避免只看扩展名被改错的文件骗过 */
function isGzip(file) {
  let fd;
  try {
    fd = fs.openSync(file, 'r');
    const head = Buffer.alloc(2);
    fs.readSync(fd, head, 0, 2, 0);
    return head[0] === 0x1f && head[1] === 0x8b;
  } catch {
    return false;
  } finally {
    if (fd !== undefined) { try { fs.closeSync(fd); } catch { /* 忽略 */ } }
  }
}

/** phpMyAdmin 里登记的服务器：MySQL 与 MariaDB 各一条，下标从 1 开始 */
function pmaServers() {
  return ['mysql', 'mariadb']
    .map((key) => {
      const v = activeVersion(key);
      return v ? { key, label: ENGINES[key].label, version: v, port: port(key) } : null;
    })
    .filter(Boolean)
    .map((s, i) => ({ ...s, index: i + 1 }));
}

/** 生成 phpMyAdmin 的 config.inc.php，同时登记 MySQL 与 MariaDB 两个服务器 */
function writePhpMyAdminConfig() {
  const pma = path.join(P.tools, 'phpmyadmin');
  if (!fs.existsSync(pma)) return { ok: false, error: t('err.pmaMissing') };
  const cfg = store.get();
  if (!cfg.phpmyadmin.blowfish) store.update((c) => { c.phpmyadmin.blowfish = store.randomSecret(32); });
  const secret = store.get().phpmyadmin.blowfish;

  // phpMyAdmin 5.2 要求服务器下标从 1 开始且连续，用 0 或跳号会直接报「无效的服务器索引」
  const servers = pmaServers().map((s) => `$cfg['Servers'][${s.index}] = [
    'host' => '127.0.0.1',
    'port' => ${s.port},
    'auth_type' => 'cookie',
    'user' => 'root',
    'AllowNoPassword' => true,
    'verbose' => '${s.label} ${s.version} (端口 ${s.port})',
];`).join('\n\n');

  const body = `<?php
/**
 * dcPanel 自动生成的 phpMyAdmin 配置
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 */
declare(strict_types=1);

$cfg['blowfish_secret'] = '${secret}';
$cfg['DefaultLang'] = 'zh_CN';
$cfg['DefaultCharset'] = 'utf8mb4';
$cfg['Lang'] = 'zh_CN';
$cfg['ServerDefault'] = 1;
$cfg['UploadDir'] = '';
$cfg['SaveDir'] = '';
$cfg['MaxRows'] = 50;
$cfg['ShowStats'] = false;
$cfg['CheckConfigurationPermissions'] = false;
// 大文件导入：走 CLI 客户端不受此限制，这里放宽仅为 phpMyAdmin 自带的网页上传
$cfg['UploadMaxFilesize'] = '1024M';
$cfg['ExecTimeLimit'] = 0;

${servers}
`;
  fs.writeFileSync(path.join(pma, 'config.inc.php'), body, 'utf8');
  return { ok: true };
}

module.exports = {
  ENGINES, activeVersion, installDir, resolveBin, iniPath, generateIni, readConf, writeConf,
  initData, isInitialized, start, stop, restart, status, allStatus,
  query, listDatabases, createDatabase, dropDatabase, listUsers, createUser, dropUser, grant,
  setRootPassword, exportDatabase, exportAll, importSql, writePhpMyAdminConfig, pmaServers,
};
