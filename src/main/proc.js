/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 进程管理。统一负责 Nginx / MySQL / MariaDB / Redis / php-cgi 进程池
 * 以及 Node / Go / Java / Python 站点进程的启动、停止与状态探测。
 *
 * 进程以隐藏窗口方式启动，面板窗口关闭后服务继续运行；
 * PID 记录在 conf/.runtime-state.json，下次启动面板时可重新接管。
 *
 * 注意：这里不能用 detached。detached 会让 Windows 为控制台程序新开一个控制台，
 * windowsHide 的 SW_HIDE 对它无效，MySQL 之类的服务启动时会弹出 CMD 窗口。
 */

'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const { spawn, execFile } = require('child_process');
const { P, ensureDir } = require('./paths');
const { t } = require('./i18n');

const STATE_FILE = path.join(P.conf, '.runtime-state.json');

/** id -> { id, pid, exe, args, logFile, startedAt } */
const procs = new Map();

// ------------------------------------------------------------ 状态持久化

function loadState() {
  try { return JSON.parse(fs.readFileSync(STATE_FILE, 'utf8')); } catch { return {}; }
}

function saveState() {
  try {
    ensureDir(path.dirname(STATE_FILE));
    const out = {};
    for (const [id, p] of procs) out[id] = { pid: p.pid, exe: p.exe, args: p.args, logFile: p.logFile, startedAt: p.startedAt };
    fs.writeFileSync(STATE_FILE, JSON.stringify(out, null, 2), 'utf8');
  } catch { /* 状态记录失败不影响服务本身 */ }
}

/** 面板启动时调用：把上次遗留且仍存活的进程重新纳入管理 */
function reattach() {
  const state = loadState();
  for (const [id, s] of Object.entries(state)) {
    if (s && s.pid && isAlive(s.pid)) {
      procs.set(id, { id, pid: s.pid, exe: s.exe, args: s.args, logFile: s.logFile, startedAt: s.startedAt, child: null });
    }
  }
  saveState();
  return list();
}

// ------------------------------------------------------------ 基础能力

function isAlive(pid) {
  if (!pid) return false;
  try { process.kill(pid, 0); return true; } catch { return false; }
}

/**
 * 启动一个常驻进程。
 * @returns {{id:string, pid:number}}
 */
function start(id, exe, args = [], opts = {}) {
  if (procs.has(id) && isAlive(procs.get(id).pid)) {
    throw new Error(t('err.procRunning', { id, pid: procs.get(id).pid }));
  }
  if (!fs.existsSync(exe)) throw new Error(t('err.exeMissing', { exe }));

  const { cwd, env, logFile } = opts;
  let stdio = ['ignore', 'ignore', 'ignore'];
  let fd = null;
  if (logFile) {
    ensureDir(path.dirname(logFile));
    fd = fs.openSync(logFile, 'a');
    stdio = ['ignore', fd, fd];
  }

  let child;
  try {
    child = spawn(exe, args, {
      cwd: cwd || path.dirname(exe),
      env: { ...process.env, ...(env || {}) },
      windowsHide: true,
      stdio,
    });
  } finally {
    if (fd !== null) { try { fs.closeSync(fd); } catch { /* 已由子进程继承 */ } }
  }

  child.on('error', (e) => {
    procs.delete(id);
    saveState();
    console.error(`[proc] ${id} 启动失败：${e.message}`);
  });
  child.on('exit', (code) => {
    const cur = procs.get(id);
    if (cur && cur.child === child) { procs.delete(id); saveState(); }
    console.log(`[proc] ${id} 已退出，代码 ${code}`);
  });

  child.unref();

  const info = { id, pid: child.pid, exe, args, logFile: logFile || null, startedAt: Date.now(), child };
  procs.set(id, info);
  saveState();
  return { id, pid: child.pid };
}

/** 强制结束进程树。Windows 上用 taskkill /T 确保子进程一并清理。 */
function killTree(pid, force = true) {
  if (!pid || !isAlive(pid)) return false;
  const args = ['/PID', String(pid), '/T'];
  if (force) args.push('/F');
  try {
    require('child_process').execFileSync('taskkill', args, { stdio: 'pipe', windowsHide: true });
    return true;
  } catch {
    try { process.kill(pid, 'SIGKILL'); return true; } catch { return false; }
  }
}

/** 停止进程。graceful 由调用方先尝试（如 nginx -s stop），失败再走这里。 */
function stop(id, { force = true } = {}) {
  const info = procs.get(id);
  if (!info) return false;
  const ok = killTree(info.pid, force);
  procs.delete(id);
  saveState();
  return ok;
}

function stopAll() {
  let n = 0;
  for (const id of [...procs.keys()]) if (stop(id)) n++;
  return n;
}

function status(id) {
  const info = procs.get(id);
  if (!info) return { id, running: false };
  const running = isAlive(info.pid);
  if (!running) { procs.delete(id); saveState(); }
  return { id, running, pid: info.pid, exe: info.exe, logFile: info.logFile, startedAt: info.startedAt };
}

function list() {
  return [...procs.keys()].map(status).filter((s) => s.running);
}

function get(id) {
  return procs.get(id) || null;
}

/**
 * 运行一次性命令并收集输出。用于 mysql 客户端、php -v、go version 之类的短命令。
 * @returns {Promise<{code:number, stdout:string, stderr:string}>}
 */
function run(exe, args = [], opts = {}) {
  return new Promise((resolve) => {
    if (!fs.existsSync(exe)) {
      return resolve({ code: -1, stdout: '', stderr: t('err.exeMissing', { exe }) });
    }
    execFile(exe, args, {
      cwd: opts.cwd || path.dirname(exe),
      env: { ...process.env, ...(opts.env || {}) },
      windowsHide: true,
      maxBuffer: 32 * 1024 * 1024,
      timeout: opts.timeout || 120000,
      encoding: opts.encoding === undefined ? 'utf8' : opts.encoding,
    }, (err, stdout, stderr) => {
      resolve({ code: err ? (err.code === undefined ? -1 : err.code) : 0, stdout: stdout || '', stderr: stderr || (err ? String(err.message) : '') });
    });
  });
}

/**
 * 收集子进程 stderr，只保留尾部。
 * 大文件导入时客户端可能输出大量告警，全量累积会把面板内存撑大。
 */
function tailBuffer(limit = 512 * 1024) {
  let buf = '';
  return {
    push(chunk) {
      buf += chunk.toString();
      if (buf.length > limit * 2) buf = buf.slice(-limit);
    },
    value() { return buf; },
  };
}

/**
 * 以流方式运行命令，把 stdin 接到文件。用于大文件 SQL 导入，
 * 避免把整个文件读进内存，也绕开 PHP 的上传大小限制。
 * opts.gzip 为 true 时先把文件解压再送入 stdin。
 * @returns {Promise<{code:number, stderr:string}>}
 */
function runWithFileStdin(exe, args, file, opts = {}) {
  return new Promise((resolve) => {
    if (!fs.existsSync(exe)) return resolve({ code: -1, stderr: t('err.exeMissing', { exe }) });
    if (!fs.existsSync(file)) return resolve({ code: -1, stderr: t('err.fileNotFound', { file }) });

    const child = spawn(exe, args, {
      cwd: opts.cwd || path.dirname(exe),
      env: { ...process.env, ...(opts.env || {}) },
      windowsHide: true,
      stdio: ['pipe', 'ignore', 'pipe'],
    });

    const err = tailBuffer();
    let settled = false;
    const done = (r) => { if (!settled) { settled = true; resolve(r); } };

    child.stderr.on('data', (d) => err.push(d));
    child.on('error', (e) => done({ code: -1, stderr: e.message }));
    child.on('close', (code) => done({ code, stderr: err.value() }));

    // 客户端中途退出（SQL 报错等）时管道会断开，不兜住会抛出未处理的 EPIPE
    child.stdin.on('error', () => {});

    const rs = fs.createReadStream(file);
    rs.on('error', (e) => { child.stdin.destroy(); done({ code: -1, stderr: e.message }); });

    if (opts.gzip) {
      const gunzip = zlib.createGunzip();
      gunzip.on('error', (e) => { child.stdin.destroy(); done({ code: -1, stderr: t('err.gunzipFailed', { msg: e.message }) }); });
      rs.pipe(gunzip).pipe(child.stdin);
    } else {
      rs.pipe(child.stdin);
    }
  });
}

/**
 * 把命令输出直接写入文件。用于 mysqldump 大文件导出。
 * @returns {Promise<{code:number, stderr:string, bytes:number}>}
 */
function runToFile(exe, args, file, opts = {}) {
  return new Promise((resolve) => {
    if (!fs.existsSync(exe)) return resolve({ code: -1, stderr: t('err.exeMissing', { exe }), bytes: 0 });
    ensureDir(path.dirname(file));
    const out = fs.openSync(file, 'w');
    const child = spawn(exe, args, {
      cwd: opts.cwd || path.dirname(exe),
      env: { ...process.env, ...(opts.env || {}) },
      windowsHide: true,
      stdio: ['ignore', out, 'pipe'],
    });
    const err = tailBuffer();
    let settled = false;
    const done = (r) => { if (!settled) { settled = true; resolve(r); } };

    child.stderr.on('data', (d) => err.push(d));
    child.on('error', (e) => { try { fs.closeSync(out); } catch { /* 忽略 */ } done({ code: -1, stderr: e.message, bytes: 0 }); });
    child.on('close', (code) => {
      try { fs.closeSync(out); } catch { /* 忽略 */ }
      let bytes = 0;
      try { bytes = fs.statSync(file).size; } catch { /* 忽略 */ }
      done({ code, stderr: err.value(), bytes });
    });
  });
}

module.exports = { start, stop, stopAll, status, list, get, isAlive, reattach, run, runWithFileStdin, runToFile, killTree };
