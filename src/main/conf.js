/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 配置文件在线编辑。集中列出 Nginx / PHP / MySQL / MariaDB / Redis
 * 以及各站点 vhost 的配置文件，供面板读写。写入前自动备份为 .bak。
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { P, listVersions } = require('./paths');
const store = require('./store');
const php = require('./php');
const db = require('./db');
const redis = require('./redis');
const nginx = require('./nginx');
const { t } = require('./i18n');

/** 枚举全部可编辑配置文件 */
function list() {
  const items = [];

  items.push({
    key: 'nginx',
    group: 'Nginx',
    label: t('conf.nginxMain'),
    path: P.nginxConf,
    exists: fs.existsSync(P.nginxConf),
    note: t('conf.noteNginx'),
  });

  for (const v of listVersions('php')) {
    const p = php.iniPath(v);
    items.push({
      key: 'php:' + v,
      group: 'PHP',
      label: t('conf.phpIni', { version: v }),
      path: p,
      exists: fs.existsSync(p),
      note: t('conf.notePhp'),
    });
  }

  for (const key of ['mysql', 'mariadb']) {
    const p = db.iniPath(key);
    items.push({
      key,
      group: t('conf.groupDb'),
      label: `${db.ENGINES[key].label} my.ini`,
      path: p,
      exists: fs.existsSync(p),
      note: t('conf.noteDb'),
    });
  }

  items.push({
    key: 'redis',
    group: 'Redis',
    label: 'redis.conf',
    path: P.redisConf,
    exists: fs.existsSync(P.redisConf),
    note: t('conf.noteRedis'),
  });

  for (const s of store.get().sites) {
    const p = path.join(P.nginxSites, `${s.id}.conf`);
    items.push({
      key: 'site:' + s.id,
      group: t('conf.groupSite'),
      label: `${s.name}（${(s.domains || []).map((d) => d.domain).join('、')}）`,
      path: p,
      exists: fs.existsSync(p),
      note: t('conf.noteSite'),
    });
  }

  return items;
}

function find(key) {
  const item = list().find((i) => i.key === key);
  if (!item) throw new Error(t('err.confNotFound', { key }));
  return item;
}

function read(key) {
  const item = find(key);
  if (!item.exists) return { key, path: item.path, content: '', exists: false };
  return { key, path: item.path, content: fs.readFileSync(item.path, 'utf8'), exists: true };
}

function write(key, content) {
  const item = find(key);
  fs.mkdirSync(path.dirname(item.path), { recursive: true });
  const bak = item.path + '.bak';
  if (fs.existsSync(item.path)) {
    try { fs.copyFileSync(item.path, bak); } catch { /* 备份失败不阻塞保存 */ }
  }
  fs.writeFileSync(item.path, content, 'utf8');
  return { ok: true, path: item.path, backup: fs.existsSync(bak) ? bak : null };
}

/** 还原为最近一次备份 */
function restore(key) {
  const item = find(key);
  const bak = item.path + '.bak';
  if (!fs.existsSync(bak)) throw new Error(t('err.noBackup'));
  fs.copyFileSync(bak, item.path);
  return { ok: true };
}

/** 配置文件变更后需要执行的动作，供面板提示用户 */
function reloadHint(key) {
  if (key === 'nginx' || key.startsWith('site:')) return { action: 'nginx-reload', label: t('hint.reloadNginx') };
  if (key.startsWith('php:')) return { action: 'php-restart', version: key.slice(4), label: t('hint.restartPhp') };
  if (key === 'mysql' || key === 'mariadb') return { action: 'db-restart', engine: key, label: t('hint.restartDb') };
  if (key === 'redis') return { action: 'redis-restart', label: t('hint.restartRedis') };
  return { action: null };
}

module.exports = { list, read, write, restore, reloadHint };
