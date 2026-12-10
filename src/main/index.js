/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * Electron 主进程入口。
 */

'use strict';

const { app, BrowserWindow, Menu, Tray, shell, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');

const { P, ensureLayout } = require('./paths');
const store = require('./store');
const proc = require('./proc');
const ipc = require('./ipc');
const nginx = require('./nginx');
const db = require('./db');
const php = require('./php');
const sites = require('./sites');
const deps = require('./deps');
const certs = require('./certs');
const { t } = require('./i18n');

const ICON = path.join(__dirname, '..', 'renderer', 'assets', 'icon.png');

let mainWindow = null;
let tray = null;
let quitting = false;
let stopping = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 640,
    title: 'dcPanel v1.0.0',
    icon: fs.existsSync(ICON) ? ICON : undefined,
    backgroundColor: '#f5f6f8',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, '..', 'preload', 'index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));

  mainWindow.once('ready-to-show', () => mainWindow.show());

  // 关闭时最小化到托盘，服务继续运行；真正退出走「退出」菜单
  mainWindow.on('close', (e) => {
    if (!quitting && tray) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => { mainWindow = null; });

  // 外部链接一律交给系统浏览器，不在面板内导航
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://')) { e.preventDefault(); shell.openExternal(url); }
  });
}

function createTray() {
  if (!fs.existsSync(ICON)) return;
  try {
    const img = nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 });
    tray = new Tray(img);
    tray.setToolTip('dcPanel v1.0.0');
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: t('menu.showPanel'), click: () => { if (mainWindow) { mainWindow.show(); mainWindow.focus(); } } },
      { type: 'separator' },
      { label: t('menu.stopAll'), click: () => stopEverything() },
      { type: 'separator' },
      { label: t('menu.quit'), click: () => { quitting = true; app.quit(); } },
    ]));
    tray.on('click', () => { if (mainWindow) { mainWindow.isVisible() ? mainWindow.hide() : mainWindow.show(); } });
  } catch (e) {
    console.warn('托盘图标创建失败：', e.message);
    tray = null;
  }
}

/** 退出前把所有服务停掉，避免留下孤儿进程 */
async function stopEverything() {
  const redis = require('./redis');
  php.stopAllPools();
  for (const s of store.get().sites) if (s.type !== 'php') sites.stopApp(s.id);
  try { await nginx.stop(); } catch { /* 未启动时忽略 */ }
  try { await db.stop('mysql'); } catch { /* 同上 */ }
  try { await db.stop('mariadb'); } catch { /* 同上 */ }
  try { await redis.stop(); } catch { /* 同上 */ }
}

function buildMenu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {
      label: t('menu.file'),
      submenu: [
        { label: t('menu.openData'), click: () => shell.openPath(P.data) },
        { label: t('menu.openLogs'), click: () => shell.openPath(P.logs) },
        { label: t('menu.openConf'), click: () => shell.openPath(P.conf) },
        { type: 'separator' },
        { label: t('menu.quit'), accelerator: 'Ctrl+Q', click: () => { quitting = true; app.quit(); } },
      ],
    },
    {
      label: t('menu.service'),
      submenu: [
        { label: t('menu.stopAll'), click: () => stopEverything() },
        { label: t('menu.regenNginx'), click: () => { nginx.regenerate(); } },
      ],
    },
    {
      label: t('menu.help'),
      submenu: [
        { label: t('menu.homepage'), click: () => shell.openExternal('http://d.5300.cn/dcPanel') },
        { label: t('menu.github'), click: () => shell.openExternal('https://github.com/dengcao/dcPanel') },
        { label: t('menu.gitee'), click: () => shell.openExternal('https://gitee.com/dengzhenhua/dcPanel') },
        { type: 'separator' },
        { label: t('menu.about'), click: () => { if (mainWindow) mainWindow.webContents.send('app:about'); } },
      ],
    },
  ]));
}

/** 面板切换语言后重建原生菜单与托盘 */
function rebuildChrome() {
  buildMenu();
  if (tray) { const old = tray; tray = null; old.destroy(); }
  createTray();
}

/** 首次启动时准备好配置文件骨架 */
function bootstrap() {
  ensureLayout();
  const cfg = store.get();

  if (!cfg.php.default && listVersionsSafe('php').length) {
    const vers = listVersionsSafe('php');
    // 默认选 8.3 这一档：兼顾新特性与主流框架兼容性
    const preferred = vers.find((v) => v.startsWith('8.3')) || vers[vers.length - 1];
    store.update((c) => { c.php.default = preferred; });
  }

  // 每个已安装的 PHP 版本都要有一份可用的 php.ini
  try { php.ensureAllIni(); } catch { /* 单个版本失败不影响其它版本 */ }
  try { nginx.regenerate(); } catch { /* 组件尚未就绪时忽略 */ }
  try { db.writePhpMyAdminConfig(); } catch { /* phpMyAdmin 未安装时忽略 */ }
}

/** 把主进程的提示推给界面（依赖缺失、续期结果等） */
function notify(kind, message) {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('app:notice', { kind, message });
}

/**
 * 启动自检：缺运行库时用绿色包里随带的官方安装程序离线补齐（会弹一次 UAC），
 * 随后重新探测各 PHP 版本，把跑不起来的版本标出来。
 */
async function selfCheck() {
  try {
    const st = await deps.check();
    if (st.need.length) {
      const r = await deps.autoFix();
      const failed = r.results.filter((x) => !x.ok);
      notify('deps', failed.length
        ? `运行库安装未完成：${failed.map((x) => `${x.gen} ${x.arch}`).join('、')}，请到「环境」页手动处理`
        : `已自动补齐运行库：${st.need.map((x) => `${x.label} ${x.arch}`).join('、')}`);
    }
  } catch (e) {
    console.warn('依赖自检失败：', e.message);
  }

  try { await php.probeAll(); } catch { /* 探测失败时按可用处理 */ }
}

/** 定时任务：站点到期状态切换后重写 vhost，ACME 证书到期前自动续期 */
function startTimers() {
  setInterval(async () => {
    try {
      const changed = sites.checkExpiry();
      if (changed.length) await nginx.reload();
    } catch { /* Nginx 未启动时忽略 */ }
  }, 60 * 1000);

  const renew = async () => {
    try {
      const r = await certs.renewDue();
      if (r.some((x) => x.ok && !x.pending)) await nginx.reload();
      for (const x of r.filter((y) => !y.ok)) notify('certs', `证书「${x.name}」自动续期失败：${x.error}`);
    } catch { /* 离线环境没有待续期证书时直接跳过 */ }
  };
  setTimeout(renew, 60 * 1000);
  setInterval(renew, 12 * 3600 * 1000);
}

function listVersionsSafe(type) {
  try { return require('./paths').listVersions(type); } catch { return []; }
}

app.whenReady().then(() => {
  bootstrap();
  proc.reattach();
  ipc.register();
  buildMenu();
  createWindow();
  createTray();
  startTimers();

  // 自检要并发拉起几十个进程（版本探测 + 注册表 + PowerShell），等界面先画出来再跑，
  // 否则启动头几秒主进程与渲染进程抢资源，界面像假死
  let checked = false;
  const runSelfCheck = () => { if (!checked) { checked = true; selfCheck(); } };
  if (mainWindow) mainWindow.webContents.once('did-finish-load', () => setTimeout(runSelfCheck, 500));
  setTimeout(runSelfCheck, 8000);

  app.on('dcpanel:lang', rebuildChrome);

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('before-quit', async (e) => {
  quitting = true;
  if (stopping) return;
  stopping = true;
  e.preventDefault();
  await stopEverything();
  app.exit(0);
});

app.on('window-all-closed', () => {
  // 有托盘时保持常驻；无托盘则按常规桌面应用行为退出
  if (!tray) app.quit();
});
