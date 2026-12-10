#!/usr/bin/env node
/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * build/fetch.js —— 依据 build/manifest.json 下载全部组件、校验 sha256、
 * 解压并编排到 runtime/ 目录。所有文件均来自各项目官方站点。
 *
 * 用法：
 *   node build/fetch.js                 下载并安装全部组件
 *   node build/fetch.js --lock          下载后生成 build/manifest.lock.json（记录 sha256）
 *   node build/fetch.js --only php      只处理某一类型（php/nginx/mysql/mariadb/redis/node/go/java/python/tool/vcredist）
 *   node build/fetch.js --only php --id php-8.4.28   只处理单个组件
 *   node build/fetch.js --verify        不下载，仅检查 runtime/ 中各组件是否完整
 *   node build/fetch.js --force         忽略已存在标记，强制重新下载
 *   node build/fetch.js --concurrency 6 并发下载数（默认 4）
 */

'use strict';

const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const MANIFEST = require('./manifest.json');
const LOCK_FILE = path.join(__dirname, 'manifest.lock.json');
const DOWNLOAD_DIR = path.join(ROOT, 'downloads');
const RUNTIME_DIR = path.join(ROOT, MANIFEST.defaults.runtimeRoot);
const BUILD_TOOLS = path.join(__dirname, 'tools');
const SEVENZR = path.join(BUILD_TOOLS, '7zr.exe');
const SEVENZR_URL = 'https://www.7-zip.org/a/7zr.exe';
const SEVENZA = path.join(BUILD_TOOLS, 'x64', '7za.exe');
const SEVENZA_PKG = path.join(BUILD_TOOLS, 'extra.7z');
const SEVENZA_PKG_URL = 'https://github.com/ip7z/7zip/releases/download/26.06/7z2606-extra.7z';

const MARKER = '.dcpanel-ok';

/** 各类型组件安装后必须存在的关键文件，用于完整性校验 */
const EXPECT = {
  php: ['php-cgi.exe'],
  nginx: ['nginx.exe'],
  mysql: ['bin/mysqld.exe'],
  mariadb: ['bin/mariadbd.exe', 'bin/mysqld.exe'],
  redis: ['redis-server.exe'],
  node: ['node.exe'],
  go: ['bin/go.exe'],
  java: ['bin/java.exe'],
  python: ['python.exe'],
  tool: [],
  vcredist: [],
};

// ---------------------------------------------------------------- 工具函数

function log(msg) { process.stdout.write(msg + '\n'); }
function warn(msg) { process.stderr.write('  ! ' + msg + '\n'); }

function ensureDir(dir) { fs.mkdirSync(dir, { recursive: true }); }

/**
 * 递归清除只读属性。7-Zip 会保留归档中的文件属性，
 * Windows 上带只读位的文件在 unlink 时会抛 EPERM。
 */
function clearAttrs(dir) {
  let ents;
  try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const ent of ents) {
    const full = path.join(dir, ent.name);
    try {
      if (ent.isDirectory()) clearAttrs(full);
      else fs.chmodSync(full, 0o666);
    } catch { /* 属性清理失败不致命，交给 rmrf 的重试处理 */ }
  }
  try { fs.chmodSync(dir, 0o777); } catch { /* 同上 */ }
}

function rmrf(p) {
  for (let i = 0; i < 5; i++) {
    try {
      fs.rmSync(p, { recursive: true, force: true, maxRetries: 3, retryDelay: 150 });
      return;
    } catch (e) {
      if (e.code === 'ENOENT') return;
      if (i === 4) throw e;
      try { clearAttrs(p); } catch { /* 忽略 */ }
    }
  }
}

function sha256File(file) {
  const hash = crypto.createHash('sha256');
  const fd = fs.openSync(file, 'r');
  try {
    const buf = Buffer.allocUnsafe(1 << 20);
    let n;
    while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) hash.update(buf.subarray(0, n));
  } finally { fs.closeSync(fd); }
  return hash.digest('hex');
}

/** 跟随重定向的 GET。extraHeaders 用于断点续传等场景 */
function request(url, depth = 0, extraHeaders = {}) {
  if (depth > 10) return Promise.reject(new Error('重定向次数过多: ' + url));
  const lib = url.startsWith('https:') ? https : http;
  return new Promise((resolve, reject) => {
    const req = lib.get(url, {
      headers: { 'User-Agent': 'dcPanel-fetch/1.0 (+http://d.5300.cn/dcPanel)', ...extraHeaders },
      timeout: 120000,
    }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        res.resume();
        const next = new URL(res.headers.location, url).toString();
        return resolve(request(next, depth + 1, extraHeaders));
      }
      // 206 是断点续传的正常响应
      if (res.statusCode !== 200 && res.statusCode !== 206) {
        res.resume();
        return reject(new Error(`HTTP ${res.statusCode} — ${url}`));
      }
      // 记录最终地址，供推导文件名使用
      res.finalUrl = url;
      resolve(res);
    });
    req.on('timeout', () => req.destroy(new Error('请求超时: ' + url)));
    req.on('error', reject);
  });
}

/**
 * 推导下载文件名。
 * 某些官方 API（如 Adoptium）的 URL 末段没有扩展名，若直接用作文件名，
 * 多个组件会撞在同一个临时文件上互相覆盖。这里跟随重定向取最终文件名。
 */
async function deriveFileName(c) {
  const base = path.basename(new URL(c.url).pathname);
  if (base && path.extname(base)) return base;
  try {
    const res = await request(c.url);
    res.destroy();
    const finalBase = path.basename(new URL(res.finalUrl || c.url).pathname);
    if (finalBase && path.extname(finalBase)) return finalBase;
  } catch { /* 解析失败则退回组件 id */ }
  return c.id + '.zip';
}

/**
 * 流式下载到文件，返回 sha256 与字节数。
 *
 * 大文件（MySQL 约 250 MB、JDK 约 200 MB）从官方 CDN 拉取时经常中途断连。
 * 这里在 .part 旁边记一份 .part.url，只有来源地址一致才续传，
 * 避免把上一次别的组件的残留当成前半段拼接进来。
 */
async function download(url, destFile) {
  ensureDir(path.dirname(destFile));
  const tmp = destFile + '.part';
  const urlMark = tmp + '.url';

  let resumeFrom = 0;
  if (fs.existsSync(tmp) && fs.existsSync(urlMark)) {
    try {
      if (fs.readFileSync(urlMark, 'utf8').trim() === url) resumeFrom = fs.statSync(tmp).size;
    } catch { resumeFrom = 0; }
  }
  fs.writeFileSync(urlMark, url, 'utf8');

  const res = await request(url, 0, resumeFrom ? { Range: `bytes=${resumeFrom}-` } : {});
  const partial = res.statusCode === 206 && resumeFrom > 0;
  if (!partial) resumeFrom = 0;

  const hash = crypto.createHash('sha256');
  if (partial) {
    // 续传时先把已有内容补进哈希，否则算出的 sha256 不可信
    const fd = fs.openSync(tmp, 'r');
    try {
      const buf = Buffer.allocUnsafe(1 << 20);
      let n;
      while ((n = fs.readSync(fd, buf, 0, buf.length, null)) > 0) hash.update(buf.subarray(0, n));
    } finally { fs.closeSync(fd); }
  }

  const total = Number(res.headers['content-length'] || 0) + resumeFrom;
  let got = resumeFrom;
  let lastTick = 0;

  await new Promise((resolve, reject) => {
    const out = fs.createWriteStream(tmp, { flags: partial ? 'a' : 'w' });
    res.on('data', (chunk) => {
      got += chunk.length;
      hash.update(chunk);
      const now = Date.now();
      if (now - lastTick > 1000) {
        lastTick = now;
        const pct = total ? ((got / total) * 100).toFixed(1) + '%' : '';
        process.stdout.write(`\r    下载中 ${(got / 1048576).toFixed(1)}MB ${pct}   `);
      }
    });
    res.pipe(out);
    out.on('finish', resolve);
    out.on('error', reject);
    res.on('error', reject);
  });
  process.stdout.write('\r' + ' '.repeat(60) + '\r');

  fs.renameSync(tmp, destFile);
  try { fs.unlinkSync(urlMark); } catch { /* 标记文件清理失败不影响结果 */ }
  return { sha256: hash.digest('hex'), size: got };
}

/**
 * 准备解压工具。
 * 7zr.exe 是精简版，仅支持 .7z；zip / nupkg / tar.gz 需要 7za.exe。
 * 7za.exe 位于 7-Zip Extra 包内，而该包本身是 .7z，正好可用 7zr 解出。
 */
async function ensure7za() {
  if (fs.existsSync(SEVENZA)) return;
  log('[bootstrap] 准备解压工具 7za.exe');
  if (!fs.existsSync(SEVENZR)) await download(SEVENZR_URL, SEVENZR);
  if (!fs.existsSync(SEVENZA_PKG)) await download(SEVENZA_PKG_URL, SEVENZA_PKG);
  ensureDir(path.dirname(SEVENZA));
  execFileSync(SEVENZR, ['x', '-y', `-o${BUILD_TOOLS}`, SEVENZA_PKG, 'x64/7za.exe', 'x64/7za.dll'], { stdio: 'pipe' });
  if (!fs.existsSync(SEVENZA)) throw new Error('7za.exe 准备失败');
}

/** 把 src 目录下的全部条目移动到 dest 目录 */
function moveContents(src, dest) {
  ensureDir(dest);
  for (const name of fs.readdirSync(src)) {
    const from = path.join(src, name);
    const to = path.join(dest, name);
    rmrf(to);
    try {
      fs.renameSync(from, to);
    } catch {
      fs.cpSync(from, to, { recursive: true });
      rmrf(from);
    }
  }
}

/**
 * 用 7za 解压并按 subdir / autoFlatten 规则整理到 dest。
 *
 * 先解压到临时目录，再把组件根目录整体 rename 到目标位置。
 * 不逐个移动文件：Windows 上对刚解压出的数千个小文件做 unlink/rename
 * 容易撞上杀毒软件扫描导致的 EPERM，整目录 rename 是原子操作。
 */
function extract(archive, dest, opts = {}) {
  ensureDir(path.dirname(dest));
  const staging = dest + '.staging';
  rmrf(staging);
  ensureDir(staging);
  try {
    execFileSync(SEVENZA, ['x', '-y', `-o${staging}`, archive], { stdio: 'pipe' });
  } catch (e) {
    const msg = e.stderr ? e.stderr.toString() : String(e);
    rmrf(staging);
    throw new Error('解压失败: ' + msg.split('\n').slice(-3).join(' '));
  }
  clearAttrs(staging);

  let root = staging;
  if (opts.subdir) {
    const sub = path.join(staging, opts.subdir);
    if (!fs.existsSync(sub)) { rmrf(staging); throw new Error(`归档中不存在子目录 "${opts.subdir}"`); }
    root = sub;
  } else if (opts.autoFlatten !== false) {
    const entries = fs.readdirSync(staging);
    if (entries.length === 1) {
      const only = path.join(staging, entries[0]);
      if (fs.statSync(only).isDirectory()) root = only;
    }
  }

  rmrf(dest);
  try {
    fs.renameSync(root, dest);
  } catch {
    ensureDir(dest);
    moveContents(root, dest);
  }
  rmrf(staging);
}

/** 检查组件是否已正确安装 */
function isInstalled(c) {
  const dest = path.join(RUNTIME_DIR, c.dest);
  if (!fs.existsSync(path.join(dest, MARKER))) return false;
  const expects = EXPECT[c.type] || [];
  if (!expects.length) return true;
  return expects.some((rel) => fs.existsSync(path.join(dest, rel)));
}

function verifyComponent(c) {
  const dest = path.join(RUNTIME_DIR, c.dest);
  if (!fs.existsSync(dest)) return `目录不存在: ${c.dest}`;
  const expects = EXPECT[c.type] || [];
  if (expects.length && !expects.some((rel) => fs.existsSync(path.join(dest, rel)))) {
    return `缺少关键文件（期望 ${expects.join(' 或 ')}）`;
  }
  return null;
}

// ---------------------------------------------------------------- 主流程

function parseArgs(argv) {
  const a = { only: null, id: null, lock: false, verify: false, force: false, concurrency: 4 };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--lock') a.lock = true;
    else if (k === '--verify') a.verify = true;
    else if (k === '--force') a.force = true;
    else if (k === '--only') a.only = argv[++i];
    else if (k === '--id') a.id = argv[++i];
    else if (k === '--concurrency') a.concurrency = Math.max(1, Number(argv[++i]) || 4);
  }
  return a;
}

function selectComponents(args) {
  let list = MANIFEST.components;
  if (args.only) list = list.filter((c) => c.type === args.only);
  if (args.id) list = list.filter((c) => c.id === args.id);
  return list;
}

function loadLock() {
  if (!fs.existsSync(LOCK_FILE)) return {};
  try { return JSON.parse(fs.readFileSync(LOCK_FILE, 'utf8')).components || {}; }
  catch { return {}; }
}

async function main() {
  const args = parseArgs(process.argv);
  const list = selectComponents(args);

  if (!list.length) {
    warn('没有匹配的组件，请检查 --only / --id 参数');
    process.exit(1);
  }

  // --verify：只做完整性检查
  if (args.verify) {
    log(`检查 ${list.length} 个组件…\n`);
    let bad = 0;
    for (const c of list) {
      const err = verifyComponent(c);
      if (err) { bad++; log(`  [缺失] ${c.id.padEnd(22)} ${err}`); }
      else log(`  [正常] ${c.id}`);
    }
    log(`\n完成：${list.length - bad} 个正常，${bad} 个有问题`);
    process.exit(bad ? 1 : 0);
  }

  await ensure7za();
  ensureDir(DOWNLOAD_DIR);
  ensureDir(RUNTIME_DIR);

  const lock = loadLock();
  const newLock = {};
  const failed = [];
  let idx = 0;

  async function worker() {
    while (idx < list.length) {
      const c = list[idx++];
      const tag = `[${String(idx).padStart(2)}/${list.length}] ${c.id}`;
      const dest = path.join(RUNTIME_DIR, c.dest);

      try {
        if (!args.force && isInstalled(c)) {
          log(`${tag}  已安装，跳过`);
          if (lock[c.id]) { newLock[c.id] = lock[c.id]; continue; }

          // 锁定文件里没有该组件时，用 downloads/ 中现成的归档补算 sha256，避免为写锁而重下
          const installedFile = path.join(DOWNLOAD_DIR, c.filename || await deriveFileName(c));
          if (fs.existsSync(installedFile)) {
            const sum = { sha256: sha256File(installedFile), size: fs.statSync(installedFile).size };
            newLock[c.id] = { url: c.url, sha256: sum.sha256, size: sum.size };
            log(`${tag}  已补记 sha256`);
          } else {
            warn(`${c.id} 已安装但缺少下载文件，--lock 不会记录该组件`);
          }
          continue;
        }

        const isArchive = c.archive !== false;
        const fileName = c.filename || await deriveFileName(c);
        const dlFile = path.join(DOWNLOAD_DIR, fileName);

        // 已下载过则复用，但仍重新计算 sha256
        let sum;
        if (fs.existsSync(dlFile) && !args.force) {
          sum = { sha256: sha256File(dlFile), size: fs.statSync(dlFile).size };
          log(`${tag}  复用已下载文件 ${(sum.size / 1048576).toFixed(1)}MB`);
        } else {
          log(`${tag}  ${c.url}`);
          sum = await download(c.url, dlFile);
        }

        if (lock[c.id] && lock[c.id].sha256 && lock[c.id].sha256 !== sum.sha256) {
          throw new Error(`sha256 与锁定值不符（期望 ${lock[c.id].sha256.slice(0, 16)}…，实际 ${sum.sha256.slice(0, 16)}…）`);
        }
        newLock[c.id] = { url: c.url, sha256: sum.sha256, size: sum.size };

        if (isArchive) {
          extract(dlFile, dest, { subdir: c.subdir, autoFlatten: c.autoFlatten });
        } else {
          ensureDir(dest);
          fs.copyFileSync(dlFile, path.join(dest, fileName));
        }

        const err = verifyComponent(c);
        if (err) throw new Error('安装后校验失败：' + err);

        fs.writeFileSync(path.join(dest, MARKER), JSON.stringify({ id: c.id, version: c.version, sha256: sum.sha256 }, null, 2));
        log(`${tag}  完成 -> runtime/${c.dest}`);
      } catch (e) {
        failed.push({ id: c.id, error: e.message });
        log(`${tag}  失败：${e.message}`);
      }
    }
  }

  log(`开始处理 ${list.length} 个组件，并发 ${args.concurrency}\n`);
  await Promise.all(Array.from({ length: args.concurrency }, worker));

  if (args.lock) {
    const merged = { ...lock, ...newLock };
    fs.writeFileSync(LOCK_FILE, JSON.stringify({
      _meta: { project: 'dcPanel', version: MANIFEST._meta.version, generatedBy: 'build/fetch.js --lock' },
      components: merged,
    }, null, 2) + '\n');
    log(`\n已写入锁定文件 build/manifest.lock.json（${Object.keys(merged).length} 项）`);
  }

  log(`\n完成：${list.length - failed.length} 成功，${failed.length} 失败`);
  if (failed.length) {
    for (const f of failed) warn(`${f.id}: ${f.error}`);
    process.exit(1);
  }
}

main().catch((e) => { warn(e.stack || String(e)); process.exit(1); });
