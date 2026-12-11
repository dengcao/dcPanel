<!--
  dcPanel - Windows 一体化 Web 环境栈
  @version v1.0.0
  @官网    http://d.5300.cn/dcPanel
  @仓库    https://github.com/dengcao/dcPanel
           https://gitee.com/dengzhenhua/dcPanel
-->

# dcPanel

dcPanel是一个Web服务器环境面板，**Windows 一体化 Web 环境栈** —— PHP / Node.js / Go / Java / Python + Nginx + MySQL + MariaDB + Redis，
绿色免安装、**完全离线可用、无需登录任何账号**，带一个中英文双语可视化面板（Electron 原生窗口）。

- 官方网站：<http://d.5300.cn/dcPanel>
- GitHub：<https://github.com/dengcao/dcPanel>
- Gitee：<https://gitee.com/dengzhenhua/dcPanel>
- 当前版本：**v1.0.0**
- English version: **[README.en.md](README.en.md)**

---

## 为什么做 dcPanel

常见的面板（宝塔、aaPanel 等）在离线或内网环境下无法完成账号登录，也就无法使用。
dcPanel 换了一条路：**不做任何商业面板的破解或二次分发**，而是把各开源项目官方发布的
Windows 构建组合起来，配一个自研的本地面板。所有组件均从官方站点下载，校验 sha256，
不含任何修改或捆绑。

- 不需要注册、不需要联网、不收集任何数据
- 面板关闭后服务继续运行（最小化到托盘），退出面板时自动停止全部服务
- 全部端口、配置、版本都在面板里可改

---

## 组件清单

全部为各项目官方 Windows 构建，共 46 个组件。

| 类型 | 已内置版本 |
| --- | --- |
| **PHP**（NTS，配合 Nginx） | 5.2.17、5.4.45、5.6.40、7.0.33、7.3.33、7.4.33、8.0.30、8.1.34、8.2.36、8.3.37、8.4.28、8.5.13、8.6.0 |
| **Nginx** | 1.30.8 |
| **MySQL** | 8.4.6 LTS（默认端口 **3306**） |
| **MariaDB** | 13.2.1（默认端口 **3307**，与 MySQL 并存） |
| **Redis** | 8.12.1（社区 Windows 移植版） |
| **Node.js** | 18.20.8、20.20.2、22.23.5、24.23.0、26.14.0 |
| **Go** | 1.24.13、1.25.14、1.26.11、1.27.4 |
| **Java**（Temurin JDK） | 8、11、17、21、25 |
| **Python** | 3.9.13、3.10.11、3.11.9、3.12.10、3.13.17、3.14.10、3.15.2 |
| **工具** | Composer 2、phpMyAdmin 5.2.3、get-pip |
| **运行库** | VC++ v14（覆盖 VS2015 ~ VS2026）、VC++ 2012（PHP 5.6 专用）、VC++ 2008（PHP 5.4 专用） |

> PHP 5.2 / 5.4 官方只发布过 32 位构建，在 64 位 Windows 上以 WOW64 运行：5.2 为 VC6（用系统自带的
> msvcrt.dll），5.4 为 VC9（需 VC++ 2008 运行库）。

> 完整清单与下载地址见 [`build/manifest.json`](build/manifest.json)，每个组件的 sha256 见
> [`build/manifest.lock.json`](build/manifest.lock.json)。

---

## 快速开始

### 方式一：绿色版（推荐）

1. 下载 `dcPanel-win32-x64` 压缩包，解压到任意目录（建议路径不含空格）。

下载地址1：https://github.com/dengcao/dcPanel/releases/download/v1.0.0/dcPanel-win32-x64.7z

下载地址2：https://pan.baidu.com/s/1rWbRIMrjHcBCScgid47vsA?pwd=skcf    提取码: skcf

下载地址3：https://115cdn.com/s/swllrqi3npn?password=j992&#dcPanel-win32-x64.7z    访问码：j992

2. 双击 `dcPanel.exe`
3. 首次启动会自动生成配置；需要 phpMyAdmin 时在「数据库」页点「一键启动」

整个目录拷到 U 盘或别的机器上即可直接使用，配置、数据、日志都跟着目录走。

### 方式二：从源码运行

需要 Node.js 18+ 与 Git。

```bash
npm install                 # 安装 electron 与打包器
node build/fetch.js         # 下载全部组件到 runtime/（约 3 GB）
npm start                   # 启动面板
```

常用命令：

```bash
node build/fetch.js --only php          # 只处理某一类组件
node build/fetch.js --only php --id php-8.4.28   # 只处理单个组件
node build/fetch.js --force             # 忽略已安装标记，强制重装
node build/fetch.js --lock              # 生成 build/manifest.lock.json（记录 sha256）
node build/fetch.js --verify            # 不下载，仅检查 runtime/ 是否完整
```

### 制作绿色包与安装包

```bash
node build/pack.js          # 生成 dist/dcPanel-win32-x64/（含 runtime/）
```

随后用 [Inno Setup](https://jrsoftware.org/isinfo.php) 编译
[`installer/dcPanel.iss`](installer/dcPanel.iss)，得到 `dist/installer/dcPanel-setup-v1.0.0.exe`。

> 安装包体积约 3 GB。GitHub 单文件上限 100 MB，请通过 **Releases** 发布，或用 7-Zip 分卷。

---

## 面板功能

| 页面 | 能做什么 |
| --- | --- |
| **首页** | 服务状态总览、一键启停、PHP 进程池状态、已装环境速览、站点列表 |
| **网站** | 站点增删改查；**一个站点可绑定多个域名，每个域名可单独开启 SSL 并指定自己的证书**（站点目录、证书与私钥路径都支持「浏览」选择，也可一键生成临时证书）；PHP 站点可选 PHP 版本与启用扩展；Node / Go / Java / Python 站点可选运行时版本、监听端口、启动命令、环境变量；自定义伪静态规则（含常用模板）；启停与日志 |
| **数据库** | MySQL / MariaDB 双引擎；库与用户管理；**大文件导入导出**；内嵌 phpMyAdmin |
| **环境** | 已装组件与版本、切换当前启用版本、PHP 进程池端口与进程数、PHP 扩展开关 |
| **服务** | Nginx / MySQL / MariaDB / Redis / PHP 进程池 / 应用站点的启动与停止、受管进程清单、日志查看 |
| **配置** | 在线编辑 nginx.conf、各版本 php.ini、my.ini、redis.conf 与站点 vhost，保存自动备份 `.bak` |
| **设置** | 界面语言（中 / 英）、全部端口、Nginx 与 Redis 运行参数、phpMyAdmin 使用的 PHP 版本 |

### 中英文切换

面板界面、提示、错误信息与原生菜单全部支持**简体中文 / English**：

- 右上角有一个语言按钮（中文界面显示 `EN`，英文界面显示 `中文`），点一下即切换
- 也可以在「设置」页的「界面语言」里选「自动 / 简体中文 / English」
- 「自动」按系统语言决定：中文系统用中文，其余系统用英文
- 切换后立即生效，窗口菜单与托盘菜单同步跟随

### 端口默认值

| 用途 | 默认端口 |
| --- | --- |
| HTTP | 80 |
| HTTPS | 443 |
| 面板内置服务（phpMyAdmin，仅 127.0.0.1） | 8888 |
| MySQL | 3306 |
| MariaDB | 3307 |
| Redis | 6379 |

全部可在「设置」页修改，修改后按提示重载或重启对应服务。

### AI 接口请求

所有站点类型生成的 vhost 都按「请求头原样透传 + 响应不缓冲」配置，直接可跑
OpenAI / Claude 这类接口：

- 反向代理站点（Node / Go / Java / Python）显式透传 `Authorization`、`Content-Type`，
  并关闭 `proxy_buffering` / `proxy_request_buffering` / `proxy_cache`，SSE 流式输出逐块到达
- PHP 站点显式传 `HTTP_AUTHORIZATION`（`fastcgi_params` 默认不带），并关闭 `fastcgi_buffering`
- `Connection` 头由 `map $http_upgrade $connection_upgrade` 决定：只有客户端真的发起
  WebSocket 升级时才发 `upgrade`，普通 JSON 请求不会被后端当成握手
- 读写超时均为 600 秒，长回答不会被中途掐断

### 多域名与 SSL

- 一个站点可以绑定多个域名，每个域名单独决定是否开启 HTTPS，并使用**各自的证书**（Nginx 的证书按 server 块 / SNI 生效，所以面板为每个域名生成独立的 server 块）
- 开启 SSL 的域名会自动加一个 HTTP → HTTPS 的 301 跳转块
- 证书与私钥路径可以手动填写，也可以点「浏览」用系统文件选择框选取
- 没有证书时点「生成临时证书」：面板用 Node 内置 crypto 直接签出一张自签名证书（RSA 2048 / SHA-256，含 SAN），落在 `conf/ssl/<域名>.pem` 与 `<域名>.key`。它**不被浏览器信任**，只适合本机或内网调试；正式环境请换成自己的证书

### PHP 站点是怎么跑的

Windows 上没有 php-fpm，只能用 `php-cgi.exe`，而单个 php-cgi 进程一次只能处理一个请求。
因此 dcPanel 为每个 PHP 版本起一组进程，各绑一个端口，由 Nginx `upstream` 做负载均衡：

- 进程池起始端口 = `9000 + 主版本 × 100 + 次版本 × 10`（PHP 5.6 → 9560，PHP 8.3 → 9830）
- 默认 4 个进程，可在「环境」页调整端口与进程数
- 站点 vhost 中 `fastcgi_pass` 指向该版本的 upstream

### 数据库大文件导入导出

导入导出**不走 PHP**，而是用命令行客户端以流方式读写文件：

- 导入：`mysql.exe` 的 stdin 直接接文件，10 GB 的 dump 也只占恒定内存
- 导出：`mysqldump --single-transaction --quick`，不锁表、内存占用恒定
- 服务端 `max_allowed_packet` 已在 my.ini 中调至 `1024M`

因此不受 `upload_max_filesize` / `post_max_size` 限制。phpMyAdmin 的网页上传同样放宽到了 1024M。

### 数据库默认凭据

MySQL 与 MariaDB 的 root 密码初始均为 `root`，可在「数据库」页修改。
phpMyAdmin 登录页的服务器下拉中可直接切换 MySQL / MariaDB。

---

## 目录结构

```
dcPanel/
├─ dcPanel.exe            面板主程序（绿色版）
├─ dcPanel.json           面板配置（端口、站点、凭据等）
├─ runtime/             全部组件（只读，不要手改）
│  ├─ php/  nginx/  mysql/  mariadb/  redis/
│  ├─ node/  go/  java/  python/
│  └─ tools/  vcredist/
├─ conf/                nginx.conf、php.ini、my.ini、redis.conf、站点 vhost
├─ data/                数据库数据目录、站点目录、临时文件
└─ logs/                各服务与站点的日志
```

从源码运行时，面板位于仓库根目录，结构相同。

---

## 常见问题

**PHP 5.6 无法启动？**
PHP 5.6 使用 VC11（VS2012）编译，与 VC14 系列运行库不通用。绿色版已内置
`runtime/vcredist/vcredist_vc11_x64.exe`，安装包中勾选「安装 Visual C++ 运行库」即可。

**PHP 5.4 无法启动？**
PHP 5.4 使用 VC9（VS2008）编译，VC11 与 VC14 都覆盖不了，需要
`runtime/vcredist/vcredist_vc9_x86.exe`（32 位运行库，5.4 本身也是 32 位构建）。

**PHP 5.2 / 5.4 是 32 位？**
是。这两个版本官方只发布过 32 位构建，在 64 位 Windows 上以 WOW64 运行，进程池端口与
其他版本一致。5.2 是 VC6，直接用系统自带的 msvcrt.dll，无需额外运行库；5.2 / 5.4 都没有
opcache，Composer 也不可用。

**PHP 5.6 / 7.0 用不了 Composer？**
Composer 2 要求 PHP ≥ 7.2.5。请用 PHP 7.2 以上版本的进程池执行 `composer.phar`。

**Python 站点怎么跑 Web 服务？**
Windows 上没有 `fork`，**gunicorn 不可用**。请用 waitress（WSGI）或 uvicorn（ASGI）：

```
python -m waitress --listen=127.0.0.1:{port} app:app
```

NuGet 版 Python 不自带 pip，可用 `runtime/tools/get-pip/get-pip.py` 为各版本安装。

**Python 3.11 / 3.12 不是最新补丁版？**
NuGet 上的 `python` 包对这两个分支的补丁更新滞后（3.11.9、3.12.10 仍是该分支最新可用包），
3.13 及以上为最新。

**MySQL 8.4 连不上老程序？**
my.ini 已加 `mysql_native_password=ON`，让 PHP 5.6 / 7.0 这类不支持
`caching_sha2_password` 的旧客户端也能连接。

**删除站点目录报「拒绝访问」？**
部分安全软件会拦截对含 PHP 代码文件的删除。把 dcPanel 目录加入安全软件的信任区即可。

---

## 许可

- 面板与构建脚本（`src/`、`build/`、`installer/`）以 **MIT** 许可开源。
- `runtime/` 中的各组件遵循其各自许可，dcPanel 仅做原样分发，不修改、不捆绑。
  特别提示：**Redis 8.x 采用 AGPLv3 / RSALv2 / SSPL 三重许可**，若要商业再分发请先确认条款。
- 本项目与宝塔、phpStudy 等产品无任何关联。

---

## 仓库

- GitHub：<https://github.com/dengcao/dcPanel>
- Gitee：<https://gitee.com/dengzhenhua/dcPanel>
- 官网：<http://d.5300.cn/dcPanel>

欢迎提 Issue 与 PR。
