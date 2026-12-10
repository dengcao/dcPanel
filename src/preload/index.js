/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 预加载脚本。渲染进程通过 window.dcpanel 访问主进程能力，
 * 开启 contextIsolation，不向页面暴露 Node API。
 */

'use strict';

const { contextBridge, ipcRenderer } = require('electron');

/** 统一调用：返回 { ok, data } 或 { ok:false, error }，界面层不必自己 try/catch */
function call(channel, ...args) {
  return ipcRenderer.invoke(channel, ...args);
}

contextBridge.exposeInMainWorld('dcpanel', {
  app: {
    info: () => call('app:info'),
    lang: () => call('app:lang'),
    openPath: (p) => call('app:openPath', p),
    openExternal: (url) => call('app:openExternal', url),
    pickFile: (opts) => call('app:pickFile', opts),
    pickDir: (opts) => call('app:pickDir', opts),
    onAbout: (fn) => ipcRenderer.on('app:about', fn),
    onNotice: (fn) => ipcRenderer.on('app:notice', (_e, payload) => fn(payload)),
  },

  settings: {
    get: () => call('settings:get'),
    update: (patch) => call('settings:update', patch),
    setPort: (key, port) => call('settings:setPort', { key, port }),
  },

  env: {
    list: () => call('env:list'),
    setActive: (type, version) => call('env:setActive', { type, version }),
  },

  php: {
    list: () => call('php:list'),
    info: (version) => call('php:info', version),
    extensions: (version) => call('php:extensions', version),
    setExtensions: (version, files) => call('php:setExtensions', { version, files }),
    readIni: (version) => call('php:readIni', version),
    writeIni: (version, content) => call('php:writeIni', { version, content }),
    startPool: (version) => call('php:startPool', version),
    stopPool: (version) => call('php:stopPool', version),
    restartPool: (version) => call('php:restartPool', version),
    poolStatus: (version) => call('php:poolStatus', version),
    pmaVersion: () => call('php:pmaVersion'),
    updatePool: (version, basePort, workers) => call('php:updatePool', { version, basePort, workers }),
    params: (version) => call('php:params', version),
    setParams: (version, patch) => call('php:setParams', { version, patch }),
    probe: () => call('php:probe'),
    ensureIni: () => call('php:ensureIni'),
  },

  nginx: {
    status: () => call('nginx:status'),
    start: () => call('nginx:start'),
    stop: () => call('nginx:stop'),
    restart: () => call('nginx:restart'),
    reload: () => call('nginx:reload'),
    test: () => call('nginx:test'),
  },

  db: {
    status: () => call('db:status'),
    start: (key) => call('db:start', key),
    stop: (key) => call('db:stop', key),
    restart: (key) => call('db:restart', key),
    init: (key) => call('db:init', key),
    listDatabases: (key) => call('db:listDatabases', key),
    create: (key, name, charset, collation) => call('db:create', { key, name, charset, collation }),
    drop: (key, name) => call('db:drop', { key, name }),
    listUsers: (key) => call('db:listUsers', key),
    createUser: (key, user, password, host, db) => call('db:createUser', { key, user, password, host, db }),
    dropUser: (key, user, host) => call('db:dropUser', { key, user, host }),
    grant: (key, user, host, db) => call('db:grant', { key, user, host, db }),
    setRootPassword: (key, password) => call('db:setRootPassword', { key, password }),
    importSql: (key, db) => call('db:import', { key, db }),
    exportSql: (key, db, all) => call('db:export', { key, db, all }),
    phpmyadminConfig: () => call('db:phpmyadminConfig'),
    pmaServers: () => call('db:pmaServers'),
  },

  redis: {
    status: () => call('redis:status'),
    start: () => call('redis:start'),
    stop: () => call('redis:stop'),
    restart: () => call('redis:restart'),
  },

  sites: {
    list: () => call('sites:list'),
    get: (id) => call('sites:get', id),
    create: (payload) => call('sites:create', payload),
    update: (id, payload) => call('sites:update', { id, payload }),
    remove: (id, deleteFiles) => call('sites:remove', { id, deleteFiles }),
    setEnabled: (id, enabled) => call('sites:setEnabled', { id, enabled }),
    start: (id) => call('sites:start', id),
    stop: (id) => call('sites:stop', id),
    restart: (id) => call('sites:restart', id),
    startPool: (id) => call('sites:startPool', id),
    stopPool: (id) => call('sites:stopPool', id),
    restartPool: (id) => call('sites:restartPool', id),
    logs: (id, lines) => call('sites:logs', { id, lines }),
    clearLogs: (id) => call('sites:clearLogs', id),
    templates: (type, port) => call('sites:templates', { type, port }),
  },

  ssl: {
    selfSigned: (domain) => call('ssl:selfSigned', domain),
  },

  certs: {
    list: () => call('certs:list'),
    addManual: (payload) => call('certs:addManual', payload),
    selfSigned: (domain) => call('certs:selfSigned', domain),
    remove: (id) => call('certs:remove', id),
    apply: (payload) => call('certs:apply', payload),
    issue: (payload) => call('certs:issue', payload),
    verifyManual: (id) => call('certs:verifyManual', id),
    renew: (id) => call('certs:renew', id),
    settings: () => call('certs:settings'),
    saveSettings: (patch) => call('certs:saveSettings', patch),
  },

  conf: {
    list: () => call('conf:list'),
    read: (key) => call('conf:read', key),
    write: (key, content) => call('conf:write', { key, content }),
    restore: (key) => call('conf:restore', key),
    hint: (key) => call('conf:hint', key),
  },

  services: {
    overview: () => call('services:overview'),
    stopAll: () => call('services:stopAll'),
    startAll: () => call('services:startAll'),
    restartAll: () => call('services:restartAll'),
  },

  deps: {
    check: (force) => call('deps:check', force),
    install: (items) => call('deps:install', items),
    fix: () => call('deps:fix'),
  },

  logs: {
    tail: (file, lines) => call('logs:tail', { file, lines }),
    clear: (file) => call('logs:clear', file),
  },
});
