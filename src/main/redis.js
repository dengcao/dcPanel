/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * Redis 管理：配置生成、启停与状态。
 *
 * Redis 官方不提供 Windows 构建，dcPanel 使用社区维护的 Windows 移植版。
 * 默认仅监听回环地址，避免无密码实例暴露到局域网。
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { P, ensureDir, listVersions, binPath, toPosix } = require('./paths');
const store = require('./store');
const proc = require('./proc');
const { t } = require('./i18n');

const PROC_ID = 'redis';

function activeVersion() {
  const cfg = store.get();
  const installed = listVersions('redis');
  if (cfg.active.redis && installed.includes(cfg.active.redis)) return cfg.active.redis;
  return installed[0] || null;
}

function generateConf() {
  const cfg = store.get();
  ensureDir(path.dirname(P.redisConf));
  ensureDir(P.redisData);
  ensureDir(P.redisLogs);

  const body = `# dcPanel 自动生成的 Redis 配置
# @version v1.0.0  @官网 http://d.5300.cn/dcPanel

port ${cfg.ports.redis}
bind 127.0.0.1
protected-mode yes

dir "${toPosix(P.redisData)}"
dbfilename dump.rdb

# 持久化：900 秒内 1 次写入即落盘
save 900 1
save 300 10
save 60 10000
appendonly no

maxmemory ${cfg.redisMaxMemory || '256mb'}
maxmemory-policy allkeys-lru

logfile "${toPosix(path.join(P.redisLogs, 'redis.log'))}"
loglevel notice
${cfg.redisPassword ? `requirepass ${cfg.redisPassword}\n` : ''}`;

  const tmp = P.redisConf + '.tmp';
  fs.writeFileSync(tmp, body, 'utf8');
  fs.renameSync(tmp, P.redisConf);
  return P.redisConf;
}

function readConf() {
  return fs.existsSync(P.redisConf) ? fs.readFileSync(P.redisConf, 'utf8') : '';
}

function writeConf(content) {
  ensureDir(path.dirname(P.redisConf));
  const bak = P.redisConf + '.bak';
  if (fs.existsSync(P.redisConf)) { try { fs.copyFileSync(P.redisConf, bak); } catch { /* 忽略 */ } }
  fs.writeFileSync(P.redisConf, content, 'utf8');
  return { ok: true, backup: bak };
}

async function start() {
  const v = activeVersion();
  const bin = v ? binPath('redis', v, 'server') : null;
  if (!bin) throw new Error(t('err.notInstalled', { name: 'Redis' }));
  generateConf();
  if (proc.status(PROC_ID).running) return { ok: true, already: true };
  // Windows 版 Redis 会把配置路径按「可执行文件目录 + 参数」解析，
  // 传绝对路径（尤其含反斜杠）会直接 Fatal error 退出，必须给相对面板根目录的路径
  const r = proc.start(PROC_ID, bin, [toPosix(path.relative(P.root, P.redisConf))], {
    cwd: P.root,
    logFile: path.join(P.redisLogs, 'redis-stdout.log'),
  });
  // 配置或端口有问题时 Redis 会立刻退出，这里确认真的起来了再报成功
  for (let i = 0; i < 20 && !proc.status(PROC_ID).running; i++) await new Promise((res) => setTimeout(res, 150));
  if (!proc.status(PROC_ID).running) {
    proc.stop(PROC_ID);
    throw new Error(t('err.redisStartFailed') + tailLog(path.join(P.redisLogs, 'redis.log')));
  }
  store.update((cfg) => { cfg.services.redis = true; });
  return { ok: true, pid: r.pid };
}

/** 取日志尾部，失败原因基本都在最后几行 */
function tailLog(file) {
  if (!fs.existsSync(file)) return '';
  const text = fs.readFileSync(file, 'utf8');
  return text.split(/\r?\n/).filter(Boolean).slice(-5).join('\n');
}

async function stop() {
  const v = activeVersion();
  const cli = v ? binPath('redis', v, 'client') : null;
  const cfg = store.get();
  if (cli && proc.status(PROC_ID).running) {
    const args = ['-h', '127.0.0.1', '-p', String(cfg.ports.redis)];
    if (cfg.redisPassword) args.push('-a', cfg.redisPassword);
    args.push('shutdown', 'nosave');
    await proc.run(cli, args, { timeout: 15000 });
    await new Promise((r) => setTimeout(r, 600));
  }
  proc.stop(PROC_ID);
  store.update((c) => { c.services.redis = false; });
  return { ok: true };
}

function status() {
  const s = proc.status(PROC_ID);
  return { running: s.running, pid: s.pid || null, startedAt: s.startedAt || null, version: activeVersion(), port: store.get().ports.redis };
}

async function restart() {
  await stop();
  return start();
}

module.exports = { activeVersion, generateConf, readConf, writeConf, start, stop, restart, status };
