/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 面板配置持久化（dcPanel.json）。全部状态都在本地，不联网、无账号体系。
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { P, ensureDir } = require('./paths');

/** 出厂默认配置。端口全部可在面板「设置」中修改。 */
function defaults() {
  return {
    version: '1.0.0',
    firstRun: true,

    // 界面语言：zh / en，留空表示按系统语言自动选择
    lang: '',

    ports: {
      panel: 8888,      // 面板内置 Web 服务（phpMyAdmin 等）
      http: 80,
      https: 443,
      mysql: 3306,
      mariadb: 3307,
      redis: 6379,
    },

    // 当前启用的组件版本
    active: {
      nginx: '',
      mysql: '',
      mariadb: '',
      redis: '',
    },

    // 全局服务开关（仅记录意图，实际状态以进程为准）
    services: {
      nginx: false,
      mysql: false,
      mariadb: false,
      redis: false,
    },

    // 数据库凭据
    db: {
      mysql: { rootPassword: 'root', initialized: false },
      mariadb: { rootPassword: 'root', initialized: false },
    },

    // PHP 进程池：每个版本一组 php-cgi 实例
    php: {
      default: '',
      pools: {},       // { "8.3.37": { basePort: 9830, workers: 5, extensions: [...], params: {...}, enabled: true } }
    },

    // Nginx 全局参数，可在面板「设置」中调整
    nginx: {
      workers: 2,
      connections: 1024,
      maxBody: '1024m',
      keepalive: 65,
      fastcgiReadTimeout: 600,
      proxyReadTimeout: 600,
      proxySendTimeout: 600,
      proxyConnectTimeout: 60,
    },

    // 站点
    sites: [],

    // 数据库列表（面板侧记录，真实数据在 MySQL/MariaDB 中）
    databases: [],

    // phpMyAdmin
    phpmyadmin: {
      phpVersion: '',
      blowfish: '',
    },

    // SSL 证书（ACME 签发或用户自备）
    certs: [],

    acme: {
      directory: 'https://acme-v02.api.letsencrypt.org/directory',
      email: '',
      autoRenew: true,
      dns: { provider: '', credentials: {} },
    },
  };
}

let cache = null;

/**
 * 站点从「主域名 + 别名 + 站点级证书」迁移为「域名列表，每个域名可带自己的证书」。
 * 旧配置里的主域名保留证书设置，别名一律按无证书处理。
 */
function migrateSites(cfg) {
  for (const s of cfg.sites || []) {
    if (Array.isArray(s.domains)) continue;
    const domains = [];
    if (s.domain) {
      domains.push({ domain: s.domain, ssl: !!s.ssl, sslCert: s.sslCert || '', sslKey: s.sslKey || '' });
    }
    for (const a of s.aliases || []) domains.push({ domain: a, ssl: false, sslCert: '', sslKey: '' });
    s.domains = domains;
    delete s.domain;
    delete s.aliases;
    delete s.ssl;
    delete s.sslCert;
    delete s.sslKey;
  }
  return cfg;
}

/** Nginx 参数早先散落在顶层，收到 cfg.nginx 下统一管理 */
function migrateNginx(cfg) {
  const legacy = { workers: cfg.nginxWorkers, connections: cfg.nginxConnections, maxBody: cfg.nginxMaxBody };
  for (const [k, v] of Object.entries(legacy)) {
    if (v !== undefined && v !== null && v !== '') cfg.nginx[k] = v;
  }
  delete cfg.nginxWorkers;
  delete cfg.nginxConnections;
  delete cfg.nginxMaxBody;
  return cfg;
}

function load() {
  if (cache) return cache;
  ensureDir(path.dirname(P.configFile));
  if (!fs.existsSync(P.configFile)) {
    cache = defaults();
    save(cache);
    return cache;
  }
  try {
    const raw = JSON.parse(fs.readFileSync(P.configFile, 'utf8'));
    cache = migrateNginx(migrateSites(deepMerge(defaults(), raw)));
  } catch (e) {
    // 配置损坏时保留现场再回退到默认值，避免直接覆盖用户数据
    const bak = P.configFile + '.corrupt-' + Date.now();
    try { fs.copyFileSync(P.configFile, bak); } catch { /* 备份失败不阻塞启动 */ }
    cache = defaults();
    save(cache);
  }
  return cache;
}

function get() {
  return load();
}

function save(cfg = cache) {
  ensureDir(path.dirname(P.configFile));
  const tmp = P.configFile + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(cfg, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, P.configFile);
  cache = cfg;
  return cfg;
}

/** 修改配置的便捷入口 */
function update(mutator) {
  const cfg = load();
  mutator(cfg);
  return save(cfg);
}

/** 生成随机密钥，用于 phpMyAdmin 的 blowfish_secret 等 */
function randomSecret(len = 32) {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  const bytes = require('crypto').randomBytes(len);
  let out = '';
  for (let i = 0; i < len; i++) out += chars[bytes[i] % chars.length];
  return out;
}

function deepMerge(base, override) {
  if (override === null || typeof override !== 'object' || Array.isArray(override)) {
    return override === undefined ? base : override;
  }
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const [k, v] of Object.entries(override)) {
    out[k] = (k in base) ? deepMerge(base[k], v) : v;
  }
  return out;
}

module.exports = { defaults, load, get, save, update, randomSecret };
