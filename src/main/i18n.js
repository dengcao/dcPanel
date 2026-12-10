/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 主进程文案：错误提示、对话框标题、菜单与托盘。
 * 语言取自 dcPanel.json 的 lang 字段，留空则按系统语言自动选择。
 */

'use strict';

const store = require('./store');

const DICT = {
  zh: {
    'err.onlyHttp': '仅允许打开 http/https 链接',
    'err.notInstalled': '{name} 未安装',
    'err.phpVerMissing': '未安装该版本',
    'err.phpNoCgi': 'PHP {version} 缺少 php-cgi.exe',
    'err.phpProbeFailed': 'PHP {version} 无法启动',
    'err.iniTemplateMissing': 'PHP {version} 目录里找不到 php.ini 模板',
    'err.vcInstallerMissing': '运行库安装包缺失：{name}',
    'err.vcInstallFailed': '运行库安装失败（返回码 {code}），请确认已在弹出的授权窗口中允许',
    'err.exeMissing': '可执行文件不存在：{exe}',
    'err.fileNotFound': '文件不存在：{file}',
    'err.procRunning': '进程已在运行：{id} (pid {pid})',
    'err.gunzipFailed': '解压失败：{msg}',
    'err.badPort': '端口需为 1 ~ 65535 的整数',
    'err.portTaken': '端口 {port} 已被「{name}」占用',
    'err.portTakenSite': '端口 {port} 已被站点「{name}」占用',
    'err.badAppPort': '监听端口需在 1024 ~ 65535 之间',
    'err.nginxTestFailed': 'Nginx 配置校验失败：\n',
    'err.reloadFailed': '重载失败：',
    'err.mysqlInitFailed': 'MySQL 数据目录初始化失败：\n',
    'err.mariadbInitFailed': 'MariaDB 数据目录初始化失败：\n',
    'err.mariadbInitBin': 'MariaDB 缺少 mariadb-install-db.exe',
    'err.dbStartFailed': '{name} 启动失败，请查看 logs/db/{key}-error.log',
    'err.redisStartFailed': 'Redis 启动失败，请查看 logs/redis/redis.log：\n',
    'err.badDbName': '库名只能包含字母、数字、下划线，且不超过 64 个字符',
    'err.systemDb': '系统库不可删除',
    'err.badUserName': '用户名只能包含字母、数字、下划线',
    'err.rootDelete': 'root 用户不可删除',
    'err.exportFailed': '导出失败：\n',
    'err.importFailed': '导入失败：\n',
    'err.pmaMissing': 'phpMyAdmin 未安装',
    'err.confNotFound': '配置文件不存在：{key}',
    'err.noBackup': '没有可用的备份',
    'err.siteNotFound': '站点不存在：{id}',
    'err.badSiteType': '站点类型无效',
    'err.noDomain': '至少需要填写一个域名',
    'err.needDomain': '请先填写域名',
    'err.domainDup': '域名重复：{domain}',
    'err.domainBad': '域名格式不正确：{domain}',
    'err.domainTaken': '域名 {domain} 已被站点「{name}」占用',
    'err.sslNeedCert': '域名 {domain} 开启 SSL 时需同时填写证书与私钥',
    'err.certMissing': '证书文件不存在：{file}',
    'err.keyMissing': '私钥文件不存在：{file}',
    'err.needPhp': '请选择 PHP 版本',
    'err.phpUnusable': 'PHP {version} 在本机无法启动，请先在「环境」页修复运行库',
    'err.depProbeFailed': '{name} 无法启动',
    'err.logNotManaged': '只能清空面板日志目录下的文件',
    'err.certNotFound': '证书不存在：{id}',
    'err.certNotRenewable': '证书「{name}」不是 ACME 签发的，无法自动续期',
    'err.certDomainNotInSite': '站点里没有域名 {domain}',
    'err.acmeEmail': '请先在证书页填写 ACME 账户邮箱',
    'err.acmeNoChallenge': '域名 {domain} 不支持 {type} 验证',
    'err.acmeAuthFailed': '域名 {domain} 验证失败：{detail}',
    'err.acmeOrderFailed': '证书签发失败：{detail}',
    'err.acmeTimeout': '等待 CA 响应超时',
    'err.dnsProvider': '未知的 DNS 服务商：{provider}',
    'err.dnsCredMissing': '请先填写「{provider}」的 API 凭据',
    'err.dnsZoneNotFound': '在 DNS 服务商里找不到 {domain} 所属的域名',
    'err.pendingExpired': '待验证的申请已失效，请重新发起',
    'err.badWorkers': '独立进程数需为 0 ~ {max} 的整数',
    'err.badExpire': '到期时间格式不正确',
    'err.needVersion': '请选择 {name} 版本',
    'err.needCommand': '启动命令不能为空',
    'err.rootNotManaged': '站点目录不在 data/sites 下，已跳过删除文件以避免误删',
    'err.phpSitePool': 'PHP 站点由 php-cgi 进程池承载，请在「环境」页启动对应 PHP 版本',
    'err.siteDisabled': '站点已停用，请先启用',
    'err.siteRootMissing': '站点目录不存在：{root}',
    'err.badIp': 'IP 地址不正确：{domain}',

    'dlg.pickFile': '选择文件',
    'dlg.pickDir': '选择目录',
    'dlg.allFiles': '所有文件',
    'dlg.pickSql': '选择要导入的 SQL 文件',
    'dlg.sqlFiles': 'SQL 文件',
    'dlg.exportSql': '导出 SQL',

    'port.http': 'HTTP',
    'port.https': 'HTTPS',
    'port.panel': '面板内置服务',
    'port.mysql': 'MySQL',
    'port.mariadb': 'MariaDB',
    'port.redis': 'Redis',

    'hint.portNginx': '重载 Nginx 后生效',
    'hint.portMysql': '重启 MySQL 后生效',
    'hint.portMariadb': '重启 MariaDB 后生效',
    'hint.portRedis': '重启 Redis 后生效',
    'hint.portGeneric': '重启相关服务后生效',

    'conf.nginxMain': 'nginx.conf（主配置）',
    'conf.phpIni': 'php.ini（PHP {version}）',
    'conf.groupDb': '数据库',
    'conf.groupSite': '站点 vhost',
    'conf.noteNginx': '手工修改后需在「服务」页重载 Nginx 才会生效；面板重新生成配置时会覆盖此处改动。',
    'conf.notePhp': '修改后需重启对应 PHP 版本的进程池。',
    'conf.noteDb': '修改后需重启对应数据库服务。',
    'conf.noteRedis': '修改后需重启 Redis。',
    'conf.noteSite': '手工修改会在下次面板保存该站点时被重新生成覆盖。',

    'hint.reloadNginx': '重载 Nginx',
    'hint.restartPhp': '重启该 PHP 版本的进程池',
    'hint.restartDb': '重启数据库服务',
    'hint.restartRedis': '重启 Redis',

    'menu.file': '文件',
    'menu.openData': '打开数据目录',
    'menu.openLogs': '打开日志目录',
    'menu.openConf': '打开配置目录',
    'menu.quit': '退出',
    'menu.service': '服务',
    'menu.stopAll': '全部停止',
    'menu.regenNginx': '重新生成 Nginx 配置',
    'menu.help': '帮助',
    'menu.homepage': '官方网站',
    'menu.github': 'GitHub 仓库',
    'menu.gitee': 'Gitee 仓库',
    'menu.about': '关于 dcPanel',
    'menu.showPanel': '显示面板',
  },

  en: {
    'err.onlyHttp': 'Only http/https links can be opened',
    'err.notInstalled': '{name} is not installed',
    'err.phpVerMissing': 'This version is not installed',
    'err.phpNoCgi': 'PHP {version} has no php-cgi.exe',
    'err.phpProbeFailed': 'PHP {version} cannot start',
    'err.iniTemplateMissing': 'No php.ini template found in the PHP {version} directory',
    'err.vcInstallerMissing': 'Runtime installer is missing: {name}',
    'err.vcInstallFailed': 'Runtime installation failed (code {code}), make sure you allowed the elevation prompt',
    'err.exeMissing': 'Executable not found: {exe}',
    'err.fileNotFound': 'File not found: {file}',
    'err.procRunning': 'Process already running: {id} (pid {pid})',
    'err.gunzipFailed': 'Decompression failed: {msg}',
    'err.badPort': 'Port must be an integer between 1 and 65535',
    'err.portTaken': 'Port {port} is already used by "{name}"',
    'err.portTakenSite': 'Port {port} is already used by site "{name}"',
    'err.badAppPort': 'Listen port must be between 1024 and 65535',
    'err.nginxTestFailed': 'Nginx configuration test failed:\n',
    'err.reloadFailed': 'Reload failed: ',
    'err.mysqlInitFailed': 'MySQL data directory initialization failed:\n',
    'err.mariadbInitFailed': 'MariaDB data directory initialization failed:\n',
    'err.mariadbInitBin': 'MariaDB is missing mariadb-install-db.exe',
    'err.dbStartFailed': '{name} failed to start, see logs/db/{key}-error.log',
    'err.redisStartFailed': 'Redis failed to start, see logs/redis/redis.log:\n',
    'err.badDbName': 'Database name may only contain letters, digits and underscores, up to 64 characters',
    'err.systemDb': 'System databases cannot be dropped',
    'err.badUserName': 'User name may only contain letters, digits and underscores',
    'err.rootDelete': 'The root user cannot be dropped',
    'err.exportFailed': 'Export failed:\n',
    'err.importFailed': 'Import failed:\n',
    'err.pmaMissing': 'phpMyAdmin is not installed',
    'err.confNotFound': 'Configuration file not found: {key}',
    'err.noBackup': 'No backup available',
    'err.siteNotFound': 'Site not found: {id}',
    'err.badSiteType': 'Invalid site type',
    'err.noDomain': 'At least one domain is required',
    'err.needDomain': 'Please fill in the domain first',
    'err.domainDup': 'Duplicate domain: {domain}',
    'err.domainBad': 'Invalid domain: {domain}',
    'err.domainTaken': 'Domain {domain} is already used by site "{name}"',
    'err.sslNeedCert': 'Domain {domain} needs both certificate and private key when SSL is enabled',
    'err.certMissing': 'Certificate file not found: {file}',
    'err.keyMissing': 'Private key file not found: {file}',
    'err.needPhp': 'Please choose a PHP version',
    'err.phpUnusable': 'PHP {version} cannot start on this machine, fix the runtime on the Environment page first',
    'err.depProbeFailed': '{name} cannot start',
    'err.logNotManaged': 'Only files under the panel log directory can be cleared',
    'err.certNotFound': 'Certificate not found: {id}',
    'err.certNotRenewable': 'Certificate "{name}" was not issued via ACME and cannot be renewed automatically',
    'err.certDomainNotInSite': 'The site has no domain {domain}',
    'err.acmeEmail': 'Please fill in the ACME account email on the certificate page first',
    'err.acmeNoChallenge': 'Domain {domain} does not support {type} validation',
    'err.acmeAuthFailed': 'Validation failed for {domain}: {detail}',
    'err.acmeOrderFailed': 'Certificate issuance failed: {detail}',
    'err.acmeTimeout': 'Timed out waiting for the CA',
    'err.dnsProvider': 'Unknown DNS provider: {provider}',
    'err.dnsCredMissing': 'Please fill in the API credentials for "{provider}" first',
    'err.dnsZoneNotFound': 'No zone found at the DNS provider for {domain}',
    'err.pendingExpired': 'The pending request expired, please start again',
    'err.badWorkers': 'Dedicated process count must be an integer between 0 and {max}',
    'err.badExpire': 'Invalid expiry date',
    'err.needVersion': 'Please choose a {name} version',
    'err.needCommand': 'Start command cannot be empty',
    'err.rootNotManaged': 'Site directory is outside data/sites, files were kept to avoid accidental deletion',
    'err.phpSitePool': 'PHP sites run on a php-cgi pool, start the matching PHP version on the Environment page',
    'err.siteDisabled': 'The site is disabled, enable it first',
    'err.siteRootMissing': 'Site directory not found: {root}',
    'err.badIp': 'Invalid IP address: {domain}',

    'dlg.pickFile': 'Select a file',
    'dlg.pickDir': 'Select a directory',
    'dlg.allFiles': 'All files',
    'dlg.pickSql': 'Select the SQL file to import',
    'dlg.sqlFiles': 'SQL files',
    'dlg.exportSql': 'Export SQL',

    'port.http': 'HTTP',
    'port.https': 'HTTPS',
    'port.panel': 'Panel service',
    'port.mysql': 'MySQL',
    'port.mariadb': 'MariaDB',
    'port.redis': 'Redis',

    'hint.portNginx': 'takes effect after reloading Nginx',
    'hint.portMysql': 'takes effect after restarting MySQL',
    'hint.portMariadb': 'takes effect after restarting MariaDB',
    'hint.portRedis': 'takes effect after restarting Redis',
    'hint.portGeneric': 'takes effect after restarting the related service',

    'conf.nginxMain': 'nginx.conf (main)',
    'conf.phpIni': 'php.ini (PHP {version})',
    'conf.groupDb': 'Database',
    'conf.groupSite': 'Site vhost',
    'conf.noteNginx': 'Manual changes take effect after reloading Nginx on the Services page; regenerating the configuration from the panel overwrites them.',
    'conf.notePhp': 'Restart the process pool of this PHP version after saving.',
    'conf.noteDb': 'Restart the database service after saving.',
    'conf.noteRedis': 'Restart Redis after saving.',
    'conf.noteSite': 'Manual changes are overwritten the next time the panel saves this site.',

    'hint.reloadNginx': 'Reload Nginx',
    'hint.restartPhp': 'Restart this PHP process pool',
    'hint.restartDb': 'Restart the database service',
    'hint.restartRedis': 'Restart Redis',

    'menu.file': 'File',
    'menu.openData': 'Open data directory',
    'menu.openLogs': 'Open log directory',
    'menu.openConf': 'Open configuration directory',
    'menu.quit': 'Quit',
    'menu.service': 'Services',
    'menu.stopAll': 'Stop all',
    'menu.regenNginx': 'Regenerate Nginx configuration',
    'menu.help': 'Help',
    'menu.homepage': 'Official website',
    'menu.github': 'GitHub repository',
    'menu.gitee': 'Gitee repository',
    'menu.about': 'About dcPanel',
    'menu.showPanel': 'Show panel',
  },
};

let cached = null;

/** 当前语言：配置优先，未配置时按系统语言，中文系统用中文，其余用英文 */
function lang() {
  if (cached) return cached;
  let raw = '';
  try { raw = store.get().lang || ''; } catch { /* 配置尚未就绪 */ }
  if (raw && DICT[raw]) { cached = raw; return cached; }

  let locale = '';
  try {
    const { app } = require('electron');
    if (app && typeof app.getLocale === 'function') locale = String(app.getLocale() || '');
  } catch { /* 非 Electron 环境 */ }
  if (!locale) locale = String(process.env.LANG || process.env.LANGUAGE || '');
  cached = /^zh/i.test(locale) ? 'zh' : 'en';
  return cached;
}

/** 语言切换后清掉缓存，下次调用重新解析 */
function reset() { cached = null; }

function t(key, vars) {
  let s = DICT[lang()][key];
  if (s === undefined) s = DICT.zh[key];
  if (s === undefined) return key;
  if (vars) {
    for (const k of Object.keys(vars)) s = s.split('{' + k + '}').join(String(vars[k]));
  }
  return s;
}

module.exports = { t, lang, reset, DICT };
