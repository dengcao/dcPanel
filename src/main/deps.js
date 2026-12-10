/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 运行依赖检测与离线安装。
 *
 * 各组件的可执行文件都是 MSVC 编译的，缺了对应代数的 VC++ 运行库就会在
 * 加载阶段直接退出（PHP 8.6 之类的新版本还会要求比系统里更新的 VCRUNTIME140）。
 * 这里直接读 PE 导入表判断每个可执行文件依赖哪一代运行库，
 * 再实际跑一次版本命令确认能否启动；缺什么就用绿色包 runtime/vcredist/ 里
 * 随包的官方安装程序静默安装，全程不需要联网。
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const { promisify } = require('util');
const { P, listVersions, binPath } = require('./paths');
const proc = require('./proc');
const { t } = require('./i18n');

// 体检在启动时就会跑，注册表与 PowerShell 查询必须异步，否则主进程事件循环被卡住、界面像假死
const execFileAsync = promisify(execFile);

/** 各代运行库：注册表位置、随包安装程序、静默参数 */
const RUNTIMES = [
  {
    gen: 'vc14',
    label: 'VC++ 2015-2026',
    args: ['/install', '/quiet', '/norestart'],
    installers: { x64: 'vc_redist.x64.exe', x86: 'vc_redist.x86.exe' },
    reg: {
      x64: ['HKLM\\SOFTWARE\\Microsoft\\VisualStudio\\14.0\\VC\\Runtimes\\x64'],
      x86: ['HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\VisualStudio\\14.0\\VC\\Runtimes\\x86'],
    },
    dlls: {
      x64: ['System32/vcruntime140.dll', 'System32/vcruntime140_1.dll', 'System32/msvcp140.dll'],
      x86: ['SysWOW64/vcruntime140.dll', 'SysWOW64/msvcp140.dll'],
    },
  },
  {
    gen: 'vc11',
    label: 'VC++ 2012',
    args: ['/install', '/quiet', '/norestart'],
    installers: { x64: 'vcredist_vc11_x64.exe', x86: 'vcredist_vc11_x86.exe' },
    reg: {
      x64: ['HKLM\\SOFTWARE\\Microsoft\\VisualStudio\\11.0\\VC\\Runtimes\\x64', 'HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\VisualStudio\\11.0\\VC\\Runtimes\\x64'],
      x86: ['HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\VisualStudio\\11.0\\VC\\Runtimes\\x86'],
    },
    dlls: {
      x64: ['System32/msvcr110.dll', 'System32/msvcp110.dll'],
      x86: ['SysWOW64/msvcr110.dll', 'SysWOW64/msvcp110.dll'],
    },
  },
  {
    gen: 'vc10',
    label: 'VC++ 2010',
    args: [],
    installers: {},
    reg: {
      x64: ['HKLM\\SOFTWARE\\Microsoft\\VisualStudio\\10.0\\VC\\Runtimes\\x64'],
      x86: ['HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\VisualStudio\\10.0\\VC\\Runtimes\\x86'],
    },
    dlls: {
      x64: ['System32/msvcr100.dll', 'System32/msvcp100.dll'],
      x86: ['SysWOW64/msvcr100.dll', 'SysWOW64/msvcp100.dll'],
    },
  },
  {
    gen: 'vc9',
    label: 'VC++ 2008',
    args: ['/q'],
    installers: { x86: 'vcredist_vc9_x86.exe' },
    reg: {
      x86: ['HKLM\\SOFTWARE\\WOW6432Node\\Microsoft\\VisualStudio\\9.0\\VC\\Runtimes\\x86', 'HKLM\\SOFTWARE\\Microsoft\\VisualStudio\\9.0\\VC\\Runtimes\\x86'],
    },
    dlls: { x86: [] },   // VC9 装在 WinSxS，没有能直接判断的文件
  },
];

/** 导入表里出现这些 DLL 就说明依赖对应代数的运行库 */
const GEN_BY_DLL = {
  'msvcr90.dll': 'vc9', 'msvcp90.dll': 'vc9',
  'msvcr100.dll': 'vc10', 'msvcp100.dll': 'vc10',
  'msvcr110.dll': 'vc11', 'msvcp110.dll': 'vc11',
  'vcruntime140.dll': 'vc14', 'vcruntime140_1.dll': 'vc14',
  'msvcp140.dll': 'vc14', 'msvcp140_1.dll': 'vc14', 'msvcp140_2.dll': 'vc14',
  'concrt140.dll': 'vc14',
};

/** 安装包返回码：0 成功，3010 成功但需重启，1638 已有更新版本 */
const OK_CODES = [0, 3010, 1638];

/** 要体检的组件：每个已安装版本跑一次版本命令，确认真的能启动 */
const COMPONENTS = [
  { type: 'php', key: 'cgi', args: ['-v'] },
  { type: 'nginx', key: 'exe', args: ['-v'] },
  { type: 'mysql', key: 'server', args: ['--version'] },
  { type: 'mariadb', key: 'server', args: ['--version'] },
  { type: 'redis', key: 'server', args: ['--version'] },
  { type: 'node', key: 'exe', args: ['-v'] },
  { type: 'go', key: 'exe', args: ['version'] },
  { type: 'java', key: 'exe', args: ['-version'] },
  { type: 'python', key: 'exe', args: ['-V'] },
];

// ------------------------------------------------------------ PE 导入表

async function pread(fh, length, position) {
  const buf = Buffer.alloc(length);
  await fh.read(buf, 0, length, position);
  return buf;
}

/**
 * 读出可执行文件的位数与导入的 DLL 名。
 * 解析失败时返回空依赖，调用方按「没有额外依赖」处理。
 * 体检时有几十个可执行文件要扫，必须异步读盘，否则主进程会卡住界面。
 */
async function scanImports(file) {
  const out = { arch: 'x64', dlls: [] };
  let fh;
  try {
    fh = await fs.promises.open(file, 'r');
    const dos = await pread(fh, 64, 0);
    if (dos.readUInt16LE(0) !== 0x5a4d) return out;
    const peOff = dos.readUInt32LE(0x3c);
    const pe = await pread(fh, 24, peOff);
    if (pe.readUInt32LE(0) !== 0x00004550) return out;

    const machine = pe.readUInt16LE(4);
    const sectionCount = pe.readUInt16LE(6);
    const optSize = pe.readUInt16LE(20);
    out.arch = machine === 0x14c ? 'x86' : 'x64';

    const optOff = peOff + 24;
    const magic = (await pread(fh, 2, optOff)).readUInt16LE(0);
    const dirOff = optOff + (magic === 0x20b ? 112 : 96);
    const dirs = await pread(fh, 16 * 8, dirOff);
    const importRva = dirs.readUInt32LE(8);
    const delayRva = dirs.readUInt32LE(13 * 8);

    const secBuf = await pread(fh, sectionCount * 40, optOff + optSize);
    const sections = [];
    for (let i = 0; i < sectionCount; i++) {
      const b = secBuf.subarray(i * 40, i * 40 + 40);
      sections.push({ vsize: b.readUInt32LE(8), vaddr: b.readUInt32LE(12), rawSize: b.readUInt32LE(16), raw: b.readUInt32LE(20) });
    }

    const toOffset = (rva) => {
      for (const s of sections) {
        if (rva >= s.vaddr && rva < s.vaddr + Math.max(s.vsize, s.rawSize)) return s.raw + (rva - s.vaddr);
      }
      return -1;
    };

    const readName = async (rva) => {
      const off = toOffset(rva);
      if (off < 0) return null;
      const chunk = await pread(fh, 128, off);
      const end = chunk.indexOf(0);
      return chunk.subarray(0, end < 0 ? chunk.length : end).toString('latin1').toLowerCase();
    };

    const base = toOffset(importRva);
    for (let i = 0; base >= 0 && i < 512; i++) {
      const d = await pread(fh, 20, base + i * 20);
      if (d.every((b) => b === 0)) break;
      const name = await readName(d.readUInt32LE(12));
      if (name) out.dlls.push(name);
    }

    const delayBase = toOffset(delayRva);
    for (let i = 0; delayBase >= 0 && i < 512; i++) {
      const d = await pread(fh, 32, delayBase + i * 32);
      if (d.every((b) => b === 0)) break;
      const name = await readName(d.readUInt32LE(4));
      if (name) out.dlls.push(name);
    }
  } catch { /* 解析失败按无额外依赖处理 */ } finally {
    if (fh) { try { await fh.close(); } catch { /* 忽略 */ } }
  }
  out.dlls = [...new Set(out.dlls)];
  return out;
}

/** 依赖的运行库代数。UCRT（api-ms-win-crt-*）Win10 起系统自带，这里只做标记 */
function requirement(dlls) {
  const gens = new Set();
  for (const d of dlls) if (GEN_BY_DLL[d]) gens.add(GEN_BY_DLL[d]);
  return {
    gens: [...gens],
    ucrt: dlls.some((d) => d.startsWith('api-ms-win-crt-') || d === 'ucrtbase.dll'),
  };
}

// ------------------------------------------------------------ 系统运行库

async function regValue(key, name) {
  try {
    const { stdout } = await execFileAsync('reg', ['query', key, '/v', name], {
      encoding: 'utf8',
      windowsHide: true,
    });
    const m = stdout.match(new RegExp(name + '\\s+REG_\\w+\\s+(\\S+)', 'i'));
    return m ? m[1].trim() : null;
  } catch { return null; }
}

/** 版本号比较，兼容注册表里的 v14.42.34438.00 与文件版本 14.52.37025.0 */
function cmpVersion(a, b) {
  const pa = String(a || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '').replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] || 0) - (pb[i] || 0);
    if (d) return d;
  }
  return 0;
}

const bundledCache = new Map();

/** 随包安装程序的版本号。文件版本只能问系统，查过一次就缓存（缓存的是 Promise，并发调用不会重复起 PowerShell） */
function bundledVersion(gen, arch) {
  const key = gen + '/' + arch;
  if (!bundledCache.has(key)) bundledCache.set(key, readBundledVersion(gen, arch));
  return bundledCache.get(key);
}

async function readBundledVersion(gen, arch) {
  const rt = RUNTIMES.find((r) => r.gen === gen);
  const file = rt && rt.installers[arch] ? path.join(P.vcredist, rt.installers[arch]) : null;
  if (!file || !fs.existsSync(file)) return null;
  try {
    const { stdout } = await execFileAsync('powershell.exe', [
      '-NoProfile', '-Command',
      `(Get-Item '${file.replace(/'/g, "''")}').VersionInfo.FileVersion`,
    ], { encoding: 'utf8', windowsHide: true, timeout: 30000 });
    return stdout.trim().split(/\r?\n/).pop().trim() || null;
  } catch { return null; }
}

/** 系统里某代某架构运行库的安装情况 */
async function runtimeInfo(rt, arch) {
  let version = null;
  let present = false;
  for (const key of (rt.reg[arch] || [])) {
    const v = await regValue(key, 'Version');
    if (!v) continue;
    present = (await regValue(key, 'Installed')) === '0x1';
    version = v;
    break;
  }
  if (!present) {
    const root = process.env.SystemRoot || 'C:\\Windows';
    const dlls = rt.dlls[arch] || [];
    if (dlls.length && dlls.every((d) => fs.existsSync(path.join(root, d)))) present = true;
  }
  return { present, version };
}

// ------------------------------------------------------------ 体检

let cache = null;

function reset() {
  cache = null;
  bundledCache.clear();
}

async function probeComponent(type, version, exe, args) {
  if (type === 'php') {
    const r = await require('./php').probe(version);
    return { ok: r.ok, error: r.error };
  }
  const res = await proc.run(exe, args, { cwd: path.dirname(exe), timeout: 30000 });
  const out = `${res.stdout || ''}\n${res.stderr || ''}`.trim();
  return {
    ok: res.code === 0,
    error: res.code === 0 ? null : (out.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).slice(0, 2).join(' ') || t('err.depProbeFailed', { name: `${type} ${version}` })),
  };
}

/**
 * 全量体检：每个已安装组件能否启动、依赖哪代运行库、系统里装的是什么版本。
 * 结果缓存，安装或手动刷新后再重算。
 */
async function check({ force = false } = {}) {
  if (cache && !force) return cache;

  const items = [];
  for (const c of COMPONENTS) {
    for (const version of listVersions(c.type)) {
      const exe = binPath(c.type, version, c.key);
      if (exe) items.push({ type: c.type, version, exe, args: c.args });
    }
  }

  const components = await Promise.all(items.map(async (it) => {
    const imp = await scanImports(it.exe);
    const need = requirement(imp.dlls);
    const r = await probeComponent(it.type, it.version, it.exe, it.args);
    return {
      type: it.type,
      version: it.version,
      exe: it.exe,
      arch: imp.arch,
      gens: need.gens,
      ucrt: need.ucrt,
      ok: r.ok,
      error: r.error,
    };
  }));

  const runtimeItems = [];
  for (const rt of RUNTIMES) {
    for (const arch of Object.keys(rt.reg)) runtimeItems.push({ rt, arch });
  }

  const runtimes = await Promise.all(runtimeItems.map(async ({ rt, arch }) => {
    const [info, bundled] = await Promise.all([runtimeInfo(rt, arch), bundledVersion(rt.gen, arch)]);
    const file = rt.installers[arch] ? path.join(P.vcredist, rt.installers[arch]) : null;
    const installer = file && fs.existsSync(file) ? file : null;
    const failing = components.filter((c) => !c.ok && c.arch === arch && c.gens.includes(rt.gen));
    const outdated = !!(bundled && info.version && cmpVersion(bundled, info.version) > 0);
    return {
      gen: rt.gen,
      arch,
      label: rt.label,
      present: info.present,
      version: info.version || '',
      bundled: bundled || '',
      outdated,
      installer,
      // 只有真的有组件因此起不来才值得装：完全没装，或已装但版本比随包的旧
      need: failing.length > 0 && (!info.present || outdated),
      versions: failing.map((c) => `${c.type} ${c.version}`),
    };
  }));

  // 组件起不来、但对应的运行库已经是最新的（或包里根本没有），只能提示用户手工处理
  const unsupported = components
    .filter((c) => !c.ok && c.gens.every((g) => {
      const rt = runtimes.find((r) => r.gen === g && r.arch === c.arch);
      return !rt || (!rt.need && rt.present);
    }))
    .map((c) => ({ type: c.type, version: c.version, error: c.error }));

  cache = { components, runtimes, need: runtimes.filter((r) => r.need), unsupported };
  return cache;
}

// ------------------------------------------------------------ 安装

/**
 * 静默安装若干运行库。安装需要管理员权限，
 * 这里用 PowerShell 的 RunAs 提权，用户在 UAC 弹窗点「是」即可。
 */
async function install(items) {
  const results = [];
  for (const it of items || []) {
    const rt = RUNTIMES.find((r) => r.gen === it.gen);
    const file = rt && rt.installers[it.arch] ? path.join(P.vcredist, rt.installers[it.arch]) : null;
    if (!file || !fs.existsSync(file)) {
      results.push({ ...it, ok: false, error: t('err.vcInstallerMissing', { name: `${it.gen} ${it.arch}` }) });
      continue;
    }
    const args = rt.args.map((a) => `'${a}'`).join(',');
    const script = `$ErrorActionPreference='Stop'; $p = Start-Process -FilePath '${file.replace(/'/g, "''")}' -ArgumentList ${args} -Verb RunAs -Wait -PassThru; exit $p.ExitCode`;
    const r = await proc.run('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', script], { timeout: 900000 });
    const code = Number(String(r.stdout || '').trim());
    const ok = OK_CODES.includes(code);
    results.push({
      ...it,
      ok,
      code: Number.isNaN(code) ? r.code : code,
      error: ok ? null : (String(r.stderr || '').trim().split(/\r?\n/).slice(-2).join(' ') || t('err.vcInstallFailed', { code: Number.isNaN(code) ? r.code : code })),
    });
  }
  reset();
  return results;
}

/** 检测到缺失或过旧时自动安装，装完重新体检 */
async function autoFix() {
  const st = await check();
  const list = st.need.filter((r) => r.installer);
  if (!list.length) return { ok: true, results: [], status: st };
  const results = await install(list);
  const after = await check({ force: true });
  return { ok: results.every((r) => r.ok), results, status: after };
}

module.exports = { check, install, autoFix, reset, scanImports, requirement, cmpVersion, RUNTIMES, GEN_BY_DLL };
