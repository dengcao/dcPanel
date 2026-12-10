#!/usr/bin/env node
/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * build/pack.js —— 把面板打包成绿色目录 dist/dcPanel-win32-x64/。
 *
 * 打包后的目录是完整可用的绿色版：把 runtime/ 放在 dcPanel.exe 同级，
 * 拷到任意位置解压即用。面板运行时以 exe 所在目录为根解析全部路径。
 *
 * 用法：
 *   node build/pack.js                 打包面板并复制 runtime/
 *   node build/pack.js --no-runtime    只打包面板（配合已存在的 runtime）
 *   node build/pack.js --out <目录>    指定输出目录（默认 dist）
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const pkg = require('../package.json');

function parseArgs(argv) {
  const a = { runtime: true, out: 'dist' };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--no-runtime') a.runtime = false;
    else if (argv[i] === '--out') a.out = argv[++i];
  }
  return a;
}

/** 打包进 asar 之外的内容：runtime / downloads 等大目录不进包 */
const IGNORE = [
  /^\/dist($|\/)/,
  /^\/release($|\/)/,
  /^\/runtime($|\/)/,
  /^\/downloads($|\/)/,
  /^\/build\/tools($|\/)/,
  /^\/\.cache($|\/)/,
  /^\/conf($|\/)/,
  /^\/data($|\/)/,
  /^\/logs($|\/)/,
  /^\/node_modules($|\/)/,
  /^\/installer($|\/)/,
  /^\/dcPanel\.json$/,
  /\.log$/,
];

function dirSize(dir) {
  let total = 0;
  const stack = [dir];
  while (stack.length) {
    const cur = stack.pop();
    let ents;
    try { ents = fs.readdirSync(cur, { withFileTypes: true }); } catch { continue; }
    for (const e of ents) {
      const full = path.join(cur, e.name);
      if (e.isDirectory()) stack.push(full);
      else { try { total += fs.statSync(full).size; } catch { /* 忽略 */ } }
    }
  }
  return total;
}

function gb(n) { return (n / 1073741824).toFixed(2) + ' GB'; }

async function main() {
  const args = parseArgs(process.argv);
  const out = path.resolve(ROOT, args.out);
  const runtimeSrc = path.join(ROOT, 'runtime');

  if (args.runtime && !fs.existsSync(runtimeSrc)) {
    console.error('未找到 runtime/，请先执行 node build/fetch.js（或加 --no-runtime 只打包面板）');
    process.exit(1);
  }

  const { packager } = require('@electron/packager');
  const icon = path.join(ROOT, 'src', 'renderer', 'assets', 'icon.ico');

  console.log('打包面板…');
  const appPaths = await packager({
    dir: ROOT,
    out,
    name: 'dcPanel',
    executableName: 'dcPanel',
    platform: 'win32',
    arch: 'x64',
    asar: true,
    overwrite: true,
    icon: fs.existsSync(icon) ? icon : undefined,
    appVersion: pkg.version,
    win32metadata: {
      CompanyName: 'dcPanel',
      FileDescription: 'dcPanel - Windows 一体化 Web 环境栈',
      ProductName: 'dcPanel',
      LegalCopyright: 'MIT',
    },
    ignore: (p) => IGNORE.some((re) => re.test(p)),
  });

  const appDir = appPaths[0];
  console.log('面板已打包到：' + appDir);

  if (args.runtime) {
    const dst = path.join(appDir, 'runtime');
    console.log('复制 runtime/（体积较大，请稍候）…');
    fs.cpSync(runtimeSrc, dst, { recursive: true, force: true, dereference: false });
  }

  const total = dirSize(appDir);
  console.log(`\n完成：${appDir}`);
  console.log(`大小：${gb(total)}`);
  console.log('\n绿色版用法：整个目录拷走，双击 dcPanel.exe 即可。');
  console.log('制作安装包：见 installer/dcPanel.iss。');
}

main().catch((e) => { console.error(e.stack || String(e)); process.exit(1); });
