/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 目录布局解析。dcPanel 是绿色目录结构：
 * 面板主程序与 runtime/ 位于同一根目录下，解压即用。
 */

'use strict';

const fs = require('fs');
const path = require('path');

function resolveRoot() {
  // 允许通过环境变量覆盖，便于构建脚本与测试复用本模块
  if (process.env.DCPANEL_ROOT) return path.resolve(process.env.DCPANEL_ROOT);
  try {
    const { app } = require('electron');
    if (app && app.isPackaged) return path.dirname(app.getPath('exe'));
  } catch { /* 非 Electron 环境 */ }
  return path.resolve(__dirname, '..', '..');
}

const ROOT = resolveRoot();

const P = {
  root: ROOT,
  runtime: path.join(ROOT, 'runtime'),
  conf: path.join(ROOT, 'conf'),
  data: path.join(ROOT, 'data'),
  logs: path.join(ROOT, 'logs'),
  configFile: path.join(ROOT, 'dcPanel.json'),

  // 组件根目录
  php: path.join(ROOT, 'runtime', 'php'),
  nginx: path.join(ROOT, 'runtime', 'nginx'),
  mysql: path.join(ROOT, 'runtime', 'mysql'),
  mariadb: path.join(ROOT, 'runtime', 'mariadb'),
  redis: path.join(ROOT, 'runtime', 'redis'),
  node: path.join(ROOT, 'runtime', 'node'),
  go: path.join(ROOT, 'runtime', 'go'),
  java: path.join(ROOT, 'runtime', 'java'),
  python: path.join(ROOT, 'runtime', 'python'),
  tools: path.join(ROOT, 'runtime', 'tools'),
  vcredist: path.join(ROOT, 'runtime', 'vcredist'),

  // 配置
  nginxConf: path.join(ROOT, 'conf', 'nginx', 'nginx.conf'),
  nginxSites: path.join(ROOT, 'conf', 'nginx', 'sites'),
  acmeChallenge: path.join(ROOT, 'conf', 'nginx', 'acme-challenge'),
  redisConf: path.join(ROOT, 'conf', 'redis', 'redis.conf'),
  ssl: path.join(ROOT, 'conf', 'ssl'),
  acmeDir: path.join(ROOT, 'conf', 'ssl', 'acme'),

  // 数据
  mysqlData: path.join(ROOT, 'data', 'mysql'),
  mariadbData: path.join(ROOT, 'data', 'mariadb'),
  redisData: path.join(ROOT, 'data', 'redis'),
  sitesData: path.join(ROOT, 'data', 'sites'),

  // 日志
  nginxLogs: path.join(ROOT, 'logs', 'nginx'),
  phpLogs: path.join(ROOT, 'logs', 'php'),
  dbLogs: path.join(ROOT, 'logs', 'db'),
  redisLogs: path.join(ROOT, 'logs', 'redis'),
  siteLogs: path.join(ROOT, 'logs', 'sites'),
};

/** 组件可执行文件在各版本目录中的相对路径 */
const BIN = {
  php: { cgi: 'php-cgi.exe', cli: 'php.exe', ini: 'php.ini' },
  nginx: { exe: 'nginx.exe' },
  mysql: { server: 'bin/mysqld.exe', client: 'bin/mysql.exe', dump: 'bin/mysqldump.exe', init: 'bin/mysql_install_db.exe' },
  mariadb: { server: 'bin/mariadbd.exe', client: 'bin/mariadb.exe', dump: 'bin/mariadb-dump.exe', init: 'bin/mariadb-install-db.exe' },
  redis: { server: 'redis-server.exe', client: 'redis-cli.exe' },
  node: { exe: 'node.exe', npm: 'npm.cmd' },
  go: { exe: 'bin/go.exe' },
  java: { exe: 'bin/java.exe', javac: 'bin/javac.exe' },
  python: { exe: 'python.exe', pip: 'Scripts/pip.exe' },
};

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/** 首次启动时创建全部目录骨架 */
function ensureLayout() {
  for (const dir of [
    P.conf, P.data, P.logs, P.runtime,
    P.nginxSites, P.acmeChallenge, P.acmeDir, P.phpLogs, P.dbLogs, P.redisLogs, P.siteLogs, P.nginxLogs, P.ssl,
    P.mysqlData, P.mariadbData, P.redisData, P.sitesData,
  ]) ensureDir(dir);
  return P;
}

/** 列出某类组件下已安装的版本目录名，按版本号升序 */
function listVersions(type) {
  const base = P[type];
  if (!base || !fs.existsSync(base)) return [];
  return fs.readdirSync(base, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .filter((name) => fs.existsSync(path.join(base, name, '.dcpanel-ok')) || fs.existsSync(path.join(base, name)))
    .sort(compareVersions);
}

/** 语义化版本比较：8.10 > 8.9，1.27.4 > 1.9.0 */
function compareVersions(a, b) {
  const pa = String(a).split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b).split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d !== 0) return d;
  }
  return 0;
}

/** 某版本组件的根目录 */
function versionDir(type, version) {
  return path.join(P[type], version);
}

/** 某版本组件的可执行文件绝对路径；不存在返回 null */
function binPath(type, version, key) {
  const rel = (BIN[type] || {})[key];
  if (!rel) return null;
  const p = path.join(P[type], version, rel);
  return fs.existsSync(p) ? p : null;
}

/** 路径统一用正斜杠，供 nginx / ini 等配置文件使用 */
function toPosix(p) {
  return p.replace(/\\/g, '/');
}

module.exports = { P, BIN, ensureDir, ensureLayout, listVersions, compareVersions, versionDir, binPath, toPosix };
