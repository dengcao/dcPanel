/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * IPC 注册。渲染进程只通过这里暴露的通道操作环境，
 * 不直接接触文件系统或子进程。
 */

'use strict';

const { ipcMain, dialog, app, shell, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const { P, listVersions } = require('./paths');
const store = require('./store');
const proc = require('./proc');
const php = require('./php');
const nginx = require('./nginx');
const db = require('./db');
const redis = require('./redis');
const sites = require('./sites');
const conf = require('./conf');
const ssl = require('./ssl');
const certs = require('./certs');
const deps = require('./deps');
const i18n = require('./i18n');
const { t } = i18n;

/** 统一包装：把异常转成 { ok:false, error }，避免渲染进程收到未处理拒绝 */
function handle(channel, fn) {
  ipcMain.handle(channel, async (event, ...args) => {
    try {
      const data = await fn(event, ...args);
      return { ok: true, data };
    } catch (e) {
      return { ok: false, error: e.message || String(e) };
    }
  });
}

function register() {
  // ---------------------------------------------------------- 应用信息
  handle('app:info', async () => ({
    name: 'dcPanel',
    version: app.getVersion(),
    root: P.root,
    electron: process.versions.electron,
    node: process.versions.node,
    homepage: 'http://d.5300.cn/dcPanel',
    repositories: ['https://github.com/dengcao/dcPanel', 'https://gitee.com/dengzhenhua/dcPanel'],
    paths: { conf: P.conf, data: P.data, logs: P.logs, runtime: P.runtime },
  }));

  handle('app:openPath', async (_e, p) => { await shell.openPath(p); return true; });

  /** 当前界面语言：lang 为用户设置（可为空），resolved 为实际生效的语言 */
  handle('app:lang', async () => ({ lang: store.get().lang || '', resolved: i18n.lang() }));

  /** 外部链接交给系统浏览器打开，面板内不做导航 */
  handle('app:openExternal', async (_e, url) => {
    if (!/^https?:\/\//i.test(String(url || ''))) throw new Error(t('err.onlyHttp'));
    await shell.openExternal(url);
    return true;
  });

  /** 弹出系统文件选择框，供证书等路径类输入框使用 */
  handle('app:pickFile', async (event, { title, defaultPath, filters } = {}) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const r = await dialog.showOpenDialog(win, {
      title: title || t('dlg.pickFile'),
      // 输入框里手填的路径可能并不存在，交给对话框会直接报错
      defaultPath: defaultPath && fs.existsSync(defaultPath) ? defaultPath : undefined,
      filters: filters && filters.length ? filters : [{ name: t('dlg.allFiles'), extensions: ['*'] }],
      properties: ['openFile'],
    });
    if (r.canceled || !r.filePaths.length) return { canceled: true };
    return { canceled: false, path: r.filePaths[0] };
  });

  /** 弹出系统目录选择框，供站点目录等输入框使用；未指定起始目录时落在 data/sites */
  handle('app:pickDir', async (event, { title, defaultPath } = {}) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const start = defaultPath && fs.existsSync(defaultPath) ? defaultPath : P.sitesData;
    const r = await dialog.showOpenDialog(win, {
      title: title || t('dlg.pickDir'),
      defaultPath: fs.existsSync(start) ? start : undefined,
      properties: ['openDirectory', 'createDirectory'],
    });
    if (r.canceled || !r.filePaths.length) return { canceled: true };
    return { canceled: false, path: r.filePaths[0] };
  });

  // ---------------------------------------------------------- 设置
  handle('settings:get', async () => store.get());
  handle('settings:update', async (_e, patch) => {
    let langChanged = false;
    store.update((cfg) => {
      for (const [k, v] of Object.entries(patch || {})) {
        if (k === 'ports' || k === 'active' || k === 'services' || k === 'db') {
          Object.assign(cfg[k], v);
        } else {
          if (k === 'lang' && cfg.lang !== v) langChanged = true;
          cfg[k] = v;
        }
      }
    });
    // 语言变了要重建原生菜单与托盘，否则菜单仍是旧语言
    if (langChanged) { i18n.reset(); app.emit('dcpanel:lang'); }
    return store.get();
  });

  handle('settings:setPort', async (_e, { key, port }) => {
    const p = Number(port);
    if (!Number.isInteger(p) || p < 1 || p > 65535) throw new Error(t('err.badPort'));
    const cur = store.get().ports[key];
    if (cur === p) return { ok: true, unchanged: true };

    const taken = Object.entries(store.get().ports).find(([k, v]) => k !== key && v === p);
    if (taken) throw new Error(t('err.portTaken', { port: p, name: t('port.' + taken[0]) }));

    store.update((cfg) => { cfg.ports[key] = p; });
    const hint = {
      nginx: 'hint.portNginx',
      mysql: 'hint.portMysql',
      mariadb: 'hint.portMariadb',
      redis: 'hint.portRedis',
      panel: 'hint.portNginx',
    }[key] || 'hint.portGeneric';
    return { ok: true, port: p, hint: t(hint) };
  });

  // ---------------------------------------------------------- 环境总览
  handle('env:list', async () => ({
    php: php.versions().map((v) => ({ ...v, pool: php.poolStatus(v.version) })),
    nginx: listVersions('nginx'),
    mysql: listVersions('mysql'),
    mariadb: listVersions('mariadb'),
    redis: listVersions('redis'),
    node: listVersions('node'),
    go: listVersions('go'),
    java: listVersions('java'),
    python: listVersions('python'),
  }));

  handle('env:setActive', async (_e, { type, version }) => {
    if (!listVersions(type).includes(version)) throw new Error(t('err.notInstalled', { name: `${type} ${version}` }));
    store.update((cfg) => { cfg.active[type] = version; });
    return store.get().active;
  });

  // ---------------------------------------------------------- PHP
  handle('php:list', async () => php.versions().map((v) => ({ ...v, pool: php.poolStatus(v.version) })));
  handle('php:info', async (_e, version) => php.info(version));
  handle('php:extensions', async (_e, version) => php.listExtensions(version));
  handle('php:setExtensions', async (_e, { version, files }) => php.setExtensions(version, files));
  handle('php:readIni', async (_e, version) => php.readIni(version));
  handle('php:writeIni', async (_e, { version, content }) => php.writeIni(version, content));
  handle('php:startPool', async (_e, version) => php.startPool(version));
  handle('php:stopPool', async (_e, version) => php.stopPool(version));
  handle('php:restartPool', async (_e, version) => php.restartPool(version));
  handle('php:poolStatus', async (_e, version) => php.poolStatus(version));
  handle('php:pmaVersion', async () => php.pmaVersion());
  handle('php:updatePool', async (_e, { version, basePort, workers }) => php.updatePool(version, { basePort, workers }));
  handle('php:params', async (_e, version) => ({ params: php.params(version), defs: php.INI_PARAMS, maxWorkers: php.MAX_WORKERS }));
  handle('php:setParams', async (_e, { version, patch }) => php.setParams(version, patch));
  handle('php:probe', async () => php.probeAll());
  handle('php:ensureIni', async () => php.ensureAllIni());

  // ---------------------------------------------------------- Nginx
  handle('nginx:status', async () => nginx.status());
  handle('nginx:start', async () => nginx.start());
  handle('nginx:stop', async () => nginx.stop());
  handle('nginx:restart', async () => nginx.restart());
  handle('nginx:reload', async () => nginx.reload());
  handle('nginx:test', async () => nginx.test());

  // ---------------------------------------------------------- 数据库
  handle('db:status', async () => db.allStatus());
  handle('db:start', async (_e, key) => db.start(key));
  handle('db:stop', async (_e, key) => db.stop(key));
  handle('db:restart', async (_e, key) => db.restart(key));
  handle('db:init', async (_e, key) => db.initData(key));
  handle('db:listDatabases', async (_e, key) => db.listDatabases(key));
  handle('db:create', async (_e, { key, name, charset, collation }) => db.createDatabase(key, name, charset, collation));
  handle('db:drop', async (_e, { key, name }) => db.dropDatabase(key, name));
  handle('db:listUsers', async (_e, key) => db.listUsers(key));
  handle('db:createUser', async (_e, { key, user, password, host, db: dbName }) => db.createUser(key, user, password, host, dbName));
  handle('db:dropUser', async (_e, { key, user, host }) => db.dropUser(key, user, host));
  handle('db:grant', async (_e, { key, user, host, db: dbName }) => db.grant(key, user, host, dbName));
  handle('db:setRootPassword', async (_e, { key, password }) => db.setRootPassword(key, password));

  /** 导入：弹出文件选择框后以流方式送入客户端 */
  handle('db:import', async (event, { key, db: dbName }) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const r = await dialog.showOpenDialog(win, {
      title: t('dlg.pickSql'),
      filters: [{ name: t('dlg.sqlFiles'), extensions: ['sql', 'gz', 'txt'] }, { name: t('dlg.allFiles'), extensions: ['*'] }],
      properties: ['openFile'],
    });
    if (r.canceled || !r.filePaths.length) return { canceled: true };
    const file = r.filePaths[0];
    const res = await db.importSql(key, dbName, file);
    return { ...res, file, name: path.basename(file) };
  });

  /** 导出：弹出保存框后由 mysqldump 直接写文件 */
  handle('db:export', async (event, { key, db: dbName, all = false }) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const defName = all ? `${key}-all-databases.sql` : `${dbName}.sql`;
    const r = await dialog.showSaveDialog(win, {
      title: t('dlg.exportSql'),
      defaultPath: defName,
      filters: [{ name: t('dlg.sqlFiles'), extensions: ['sql'] }],
    });
    if (r.canceled || !r.filePath) return { canceled: true };
    const res = all ? await db.exportAll(key, r.filePath) : await db.exportDatabase(key, dbName, r.filePath);
    return { ...res, name: path.basename(r.filePath) };
  });

  handle('db:phpmyadminConfig', async () => db.writePhpMyAdminConfig());
  handle('db:pmaServers', async () => db.pmaServers());

  // ---------------------------------------------------------- Redis
  handle('redis:status', async () => redis.status());
  handle('redis:start', async () => redis.start());
  handle('redis:stop', async () => redis.stop());
  handle('redis:restart', async () => redis.restart());

  // ---------------------------------------------------------- 站点
  handle('sites:list', async () => sites.list());
  handle('sites:get', async (_e, id) => sites.get(id));
  handle('sites:create', async (_e, payload) => {
    const s = await sites.create(payload);
    try { await nginx.reload(); } catch { /* Nginx 未启动时忽略，配置已写入 */ }
    return s;
  });
  handle('sites:update', async (_e, { id, payload }) => {
    const s = await sites.update(id, payload);
    try { await nginx.reload(); } catch { /* 同上 */ }
    return s;
  });
  handle('sites:remove', async (_e, { id, deleteFiles }) => {
    const r = sites.remove(id, { deleteFiles });
    try { await nginx.reload(); } catch { /* 同上 */ }
    return r;
  });
  handle('sites:setEnabled', async (_e, { id, enabled }) => {
    const r = sites.setEnabled(id, enabled);
    try { await nginx.reload(); } catch { /* 同上 */ }
    return r;
  });
  handle('sites:start', async (_e, id) => sites.startApp(id));
  handle('sites:stop', async (_e, id) => sites.stopApp(id));
  handle('sites:restart', async (_e, id) => sites.restartApp(id));
  handle('sites:startPool', async (_e, id) => sites.startPool(id));
  handle('sites:stopPool', async (_e, id) => sites.stopPool(id));
  handle('sites:restartPool', async (_e, id) => sites.restartPool(id));
  handle('sites:logs', async (_e, { id, lines }) => sites.appLogs(id, lines));
  handle('sites:clearLogs', async (_e, id) => sites.clearLogs(id));
  handle('sites:templates', async (_e, { type, port }) => sites.templates(type, port));

  // ---------------------------------------------------------- 证书
  handle('ssl:selfSigned', async (_e, domain) => ssl.generate(domain));
  handle('certs:list', async () => certs.list());
  handle('certs:addManual', async (_e, payload) => certs.addManual(payload));
  handle('certs:selfSigned', async (_e, domain) => certs.selfSigned(domain));
  handle('certs:remove', async (_e, id) => certs.remove(id));
  handle('certs:apply', async (_e, payload) => certs.apply(payload));
  handle('certs:issue', async (_e, payload) => certs.issue(payload));
  handle('certs:verifyManual', async (_e, id) => certs.verifyManual(id));
  handle('certs:renew', async (_e, id) => certs.renew(id));
  handle('certs:settings', async () => certs.settings());
  handle('certs:saveSettings', async (_e, patch) => certs.saveSettings(patch));

  // ---------------------------------------------------------- 配置文件
  handle('conf:list', async () => conf.list());
  handle('conf:read', async (_e, key) => conf.read(key));
  handle('conf:write', async (_e, { key, content }) => conf.write(key, content));
  handle('conf:restore', async (_e, key) => conf.restore(key));
  handle('conf:hint', async (_e, key) => conf.reloadHint(key));

  // ---------------------------------------------------------- 服务总览
  handle('services:overview', async () => ({
    nginx: nginx.status(),
    mysql: db.status('mysql'),
    mariadb: db.status('mariadb'),
    redis: redis.status(),
    phpPools: php.allPools(),
    sitePools: php.sitePools(),
    appSites: store.get().sites.filter((s) => s.type !== 'php').map((s) => ({ id: s.id, name: s.name, type: s.type, ...sites.appStatus(s.id) })),
    processes: proc.list(),
  }));

  /** 逐项执行并记录结果，单个服务失败不影响后面的服务 */
  async function each(label, fn, out) {
    try {
      const data = await fn();
      out.push({ name: label, ok: true, data });
    } catch (e) {
      out.push({ name: label, ok: false, error: e.message || String(e) });
    }
  }

  /** 停掉全部服务，返回各组件的停止情况 */
  async function stopEverything() {
    const r = { php: php.stopAllPools(), sites: 0, nginx: false, mysql: false, mariadb: false, redis: false };
    for (const s of store.get().sites) if (s.type !== 'php' && sites.stopApp(s.id).stopped) r.sites++;
    r.nginx = await nginx.stop();
    r.mysql = await db.stop('mysql');
    r.mariadb = await db.stop('mariadb');
    r.redis = await redis.stop();
    return r;
  }

  /** PHP 版本池只起真正用得到的：启用中的 PHP 站点、phpMyAdmin、之前手动开过的池 */
  function neededPhpVersions() {
    const cfg = store.get();
    const want = new Set();
    for (const s of cfg.sites) {
      if (s.enabled !== false && s.type === 'php' && s.phpVersion && !s.phpWorkers) want.add(s.phpVersion);
    }
    const pma = php.pmaVersion();
    if (pma) want.add(pma);
    for (const [v, pool] of Object.entries(cfg.php.pools || {})) if (pool && pool.enabled) want.add(v);
    return [...want].filter((v) => listVersions('php').includes(v));
  }

  /** 全部启动：数据库 → Redis → PHP 进程池 → 站点进程 → Nginx */
  async function startEverything() {
    const out = [];
    for (const key of ['mysql', 'mariadb']) {
      if (listVersions(key).length) await each(key, () => db.start(key), out);
    }
    if (listVersions('redis').length) await each('redis', () => redis.start(), out);

    for (const v of neededPhpVersions()) await each(`php ${v}`, () => php.startPool(v), out);

    for (const s of store.get().sites) {
      if (s.enabled === false) continue;
      if (s.type === 'php') {
        if (s.phpWorkers) await each(s.name, () => sites.startPool(s.id), out);
      } else {
        await each(s.name, () => sites.startApp(s.id), out);
      }
    }

    if (listVersions('nginx').length) await each('nginx', () => nginx.start(), out);
    return out;
  }

  handle('services:stopAll', async () => stopEverything());
  handle('services:startAll', async () => startEverything());
  handle('services:restartAll', async () => {
    await stopEverything();
    await new Promise((r) => setTimeout(r, 800));
    return startEverything();
  });

  // ---------------------------------------------------------- 依赖检测
  handle('deps:check', async (_e, force) => deps.check({ force: !!force }));
  handle('deps:install', async (_e, items) => {
    const results = await deps.install(items);
    return { results, status: await deps.check({ force: true }) };
  });
  handle('deps:fix', async () => deps.autoFix());

  // ---------------------------------------------------------- 日志
  handle('logs:tail', async (_e, { file, lines = 200 }) => {
    if (!fs.existsSync(file)) return '';
    const size = fs.statSync(file).size;
    const read = Math.min(size, 256 * 1024);
    const fd = fs.openSync(file, 'r');
    const buf = Buffer.alloc(read);
    fs.readSync(fd, buf, 0, read, size - read);
    fs.closeSync(fd);
    return buf.toString('utf8').split(/\r?\n/).slice(-lines).join('\n');
  });

  /** 清空日志：只允许操作面板自己的日志目录，避免被当成任意文件截断接口 */
  handle('logs:clear', async (_e, file) => {
    const target = path.resolve(String(file || ''));
    const base = path.resolve(P.logs);
    if (!target.startsWith(base + path.sep)) throw new Error(t('err.logNotManaged'));
    if (!fs.existsSync(target)) return { ok: true, cleared: false };
    try { fs.truncateSync(target, 0); } catch { fs.writeFileSync(target, '', 'utf8'); }
    return { ok: true, cleared: true };
  });
}

module.exports = { register };
