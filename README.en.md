<!--
  dcPanel - Windows 一体化 Web 环境栈
  @version v1.0.0
  @官网    http://d.5300.cn/dcPanel
  @仓库    https://github.com/dengcao/dcPanel
           https://gitee.com/dengzhenhua/dcPanel
-->

# dcPanel

**An all-in-one web environment stack for Windows** — PHP / Node.js / Go / Java / Python + Nginx + MySQL + MariaDB + Redis.
Portable, **fully offline, no account and no login**, with a bilingual (Chinese / English) GUI panel in a native Electron window.

- Website: <http://d.5300.cn/dcPanel>
- GitHub: <https://github.com/dengcao/dcPanel>
- Gitee: <https://gitee.com/dengzhenhua/dcPanel>
- Current version: **v1.0.0**
- 中文说明：**[README.md](README.md)**

---

## Why dcPanel exists

Common panels (BT Panel, aaPanel, …) cannot be used offline or on an intranet because they require an account login.
dcPanel takes a different route: **it does not crack or redistribute any commercial panel**. It combines the official
Windows builds of well-known open-source projects and adds its own local panel on top. Every component is downloaded
from its official site and verified by sha256 — nothing is patched or bundled with extras.

- No registration, no network access, no telemetry
- Services keep running when the window is closed (it minimizes to the tray); quitting the panel stops everything
- Every port, configuration file and version can be changed from the panel

---

## Components

All of them are official Windows builds, 46 components in total.

| Type | Bundled versions |
| --- | --- |
| **PHP** (NTS, paired with Nginx) | 5.2.17, 5.4.45, 5.6.40, 7.0.33, 7.3.33, 7.4.33, 8.0.30, 8.1.34, 8.2.36, 8.3.37, 8.4.28, 8.5.13, 8.6.0 |
| **Nginx** | 1.30.8 |
| **MySQL** | 8.4.6 LTS (default port **3306**) |
| **MariaDB** | 13.2.1 (default port **3307**, runs side by side with MySQL) |
| **Redis** | 8.12.1 (community Windows port) |
| **Node.js** | 18.20.8, 20.20.2, 22.23.5, 24.23.0, 26.14.0 |
| **Go** | 1.24.13, 1.25.14, 1.26.11, 1.27.4 |
| **Java** (Temurin JDK) | 8, 11, 17, 21, 25 |
| **Python** | 3.9.13, 3.10.11, 3.11.9, 3.12.10, 3.13.17, 3.14.10, 3.15.2 |
| **Tools** | Composer 2, phpMyAdmin 5.2.3, get-pip |
| **Runtimes** | VC++ v14 (covers VS2015 – VS2026), VC++ 2012 (required by PHP 5.6), VC++ 2008 (required by PHP 5.4) |

> PHP 5.2 / 5.4 were only ever released as 32-bit builds and run under WOW64 on 64-bit Windows:
> 5.2 is VC6 (uses the system msvcrt.dll), 5.4 is VC9 (needs the VC++ 2008 runtime).

> The full list with download URLs is in [`build/manifest.json`](build/manifest.json); the sha256 of every
> component is recorded in [`build/manifest.lock.json`](build/manifest.lock.json).

---

## Getting started

### Option 1: portable build (recommended)

1. Download the `dcPanel-win32-x64` archive and extract it anywhere (a path without spaces is preferable).Download:https://github.com/dengcao/dcPanel/releases/download/v1.0.0/dcPanel-win32-x64.7z
2. Double-click `dcPanel.exe`
3. The configuration is generated on first start; for phpMyAdmin click **Start all** on the Database page

The whole directory can be copied to a USB stick or another machine and used as is — configuration, data and logs
all live inside it.

### Option 2: run from source

Requires Node.js 18+ and Git.

```bash
npm install                 # installs electron and the packager
node build/fetch.js         # downloads every component into runtime/ (about 3 GB)
npm start                   # starts the panel
```

Useful commands:

```bash
node build/fetch.js --only php          # only one component type
node build/fetch.js --only php --id php-8.4.28   # only one component
node build/fetch.js --force             # ignore installed markers and reinstall
node build/fetch.js --lock              # write build/manifest.lock.json (sha256)
node build/fetch.js --verify            # no download, only check that runtime/ is complete
```

### Building the portable package and the installer

```bash
node build/pack.js          # produces dist/dcPanel-win32-x64/ (including runtime/)
```

Then compile [`installer/dcPanel.iss`](installer/dcPanel.iss) with
[Inno Setup](https://jrsoftware.org/isinfo.php) to get `dist/installer/dcPanel-setup-v1.0.0.exe`.

> The installer is about 3 GB. GitHub limits single files to 100 MB, so publish it through **Releases** or split it
> with 7-Zip.

---

## Panel features

| Page | What it does |
| --- | --- |
| **Dashboard** | Service overview, one-click start/stop, PHP pool status, installed environments, site list |
| **Sites** | Full site CRUD; **a site can bind several domains and each domain enables SSL with its own certificate** (the site directory, certificate and key paths can be typed or picked with **Browse**, and a temporary certificate can be generated); PHP sites choose a PHP version and extensions; Node / Go / Java / Python sites choose a runtime version, listen port, start command and environment variables; custom rewrite rules with common presets; start/stop and logs |
| **Database** | MySQL / MariaDB side by side; database and user management; **large-file import/export**; embedded phpMyAdmin |
| **Environment** | Installed components and versions, switching the active version, PHP pool ports and process counts, PHP extension switches |
| **Services** | Start/stop for Nginx / MySQL / MariaDB / Redis / PHP pools / app sites, list of managed processes, log viewer |
| **Config** | Edit nginx.conf, every php.ini, my.ini, redis.conf and site vhosts online, with an automatic `.bak` backup |
| **Settings** | Interface language (Chinese / English), all ports, Nginx and Redis parameters, the PHP version used by phpMyAdmin |

### Switching between Chinese and English

The whole interface — labels, hints, error messages and the native menu — is available in **简体中文 / English**:

- A language button sits in the top right (`EN` while the UI is Chinese, `中文` while it is English); one click switches
- You can also pick **Auto / 简体中文 / English** under **Interface language** on the Settings page
- **Auto** follows the system language: Chinese systems use Chinese, everything else uses English
- The switch applies immediately, and the window menu and tray menu follow along

### Default ports

| Purpose | Default port |
| --- | --- |
| HTTP | 80 |
| HTTPS | 443 |
| Panel service (phpMyAdmin, 127.0.0.1 only) | 8888 |
| MySQL | 3306 |
| MariaDB | 3307 |
| Redis | 6379 |

All of them can be changed on the Settings page; the panel tells you whether to reload or restart the service.

### AI API requests

Every site type is generated with headers passed through untouched and responses left unbuffered, so
OpenAI / Claude style endpoints work out of the box:

- Reverse-proxy sites (Node / Go / Java / Python) forward `Authorization` and `Content-Type` explicitly and
  turn off `proxy_buffering` / `proxy_request_buffering` / `proxy_cache`, so SSE output arrives chunk by chunk
- PHP sites pass `HTTP_AUTHORIZATION` explicitly (`fastcgi_params` does not include it) and turn off `fastcgi_buffering`
- `Connection` comes from `map $http_upgrade $connection_upgrade`: `upgrade` is only sent when the client really
  asks for a WebSocket upgrade, so plain JSON requests are never mistaken for a handshake
- Read and send timeouts are 600 s, so long answers are not cut off

### Multiple domains and SSL

- A site can bind several domains, and each domain decides on its own whether to use HTTPS and which **own certificate**
  to use (Nginx certificates are per server block / SNI, so the panel writes a separate server block per domain)
- A domain with SSL automatically gets an HTTP → HTTPS 301 redirect block
- Certificate and key paths can be typed in, or picked with the system file dialog via **Browse**
- With no certificate at hand, click **Generate a temporary certificate**: the panel signs a self-signed certificate with
  Node's built-in crypto (RSA 2048 / SHA-256, with SAN) into `conf/ssl/<domain>.pem` and `<domain>.key`. It is **not
  trusted by browsers** and is meant for local or intranet debugging; use your own certificate in production

### How PHP sites are served

Windows has no php-fpm, only `php-cgi.exe`, and a single php-cgi process handles one request at a time.
dcPanel therefore starts a group of processes per PHP version, each bound to its own port, and lets the Nginx
`upstream` load-balance between them:

- Pool base port = `9000 + major × 100 + minor × 10` (PHP 5.6 → 9560, PHP 8.3 → 9830)
- 4 processes by default; the port and the count can be changed on the Environment page
- The site vhost points `fastcgi_pass` at the upstream of that version

### Large-file database import and export

Import and export **do not go through PHP**; the command-line client streams the file:

- Import: the stdin of `mysql.exe` is fed straight from the file, so even a 10 GB dump uses constant memory
- Export: `mysqldump --single-transaction --quick`, no table locks and constant memory
- The server-side `max_allowed_packet` is already raised to `1024M` in my.ini

They are therefore not limited by `upload_max_filesize` / `post_max_size`. The phpMyAdmin web upload is raised to
1024M as well.

### Default database credentials

The root password of both MySQL and MariaDB starts as `root` and can be changed on the Database page.
The server dropdown on the phpMyAdmin login page switches between MySQL and MariaDB.

---

## Directory layout

```
dcPanel/
├─ dcPanel.exe            panel executable (portable build)
├─ dcPanel.json           panel configuration (ports, sites, credentials, …)
├─ runtime/             every component (read-only, do not edit)
│  ├─ php/  nginx/  mysql/  mariadb/  redis/
│  ├─ node/  go/  java/  python/
│  └─ tools/  vcredist/
├─ conf/                nginx.conf, php.ini, my.ini, redis.conf, site vhosts
├─ data/                database data directories, site directories, temporary files
└─ logs/                logs of every service and site
```

When running from source the panel lives in the repository root with the same layout.

---

## FAQ

**PHP 5.6 does not start?**
PHP 5.6 is built with VC11 (VS2012), which is not compatible with the VC14 runtime. The portable build already
contains `runtime/vcredist/vcredist_vc11_x64.exe`; in the installer, tick "install the Visual C++ runtime".

**PHP 5.4 does not start?**
PHP 5.4 is built with VC9 (VS2008), which neither VC11 nor VC14 covers, so it needs
`runtime/vcredist/vcredist_vc9_x86.exe` (32-bit runtime, matching the 32-bit PHP build).

**Are PHP 5.2 / 5.4 really 32-bit?**
Yes. Only 32-bit builds were ever published for those versions; they run under WOW64 on 64-bit Windows and use
the same pool ports as the others. 5.2 is VC6 and uses the system msvcrt.dll, so no extra runtime is needed;
neither 5.2 nor 5.4 ships opcache, and Composer is unavailable on both.

**Composer fails on PHP 5.6 / 7.0?**
Composer 2 requires PHP ≥ 7.2.5. Run `composer.phar` with the pool of PHP 7.2 or newer.

**How do I run a Python web service?**
Windows has no `fork`, so **gunicorn is not available**. Use waitress (WSGI) or uvicorn (ASGI):

```
python -m waitress --listen=127.0.0.1:{port} app:app
```

The NuGet Python packages ship without pip; install it per version with `runtime/tools/get-pip/get-pip.py`.

**Python 3.11 / 3.12 are not on the latest patch level?**
The `python` packages on NuGet lag behind for these two branches (3.11.9 and 3.12.10 are still the newest available),
while 3.13 and later are current.

**MySQL 8.4 rejects old clients?**
my.ini already sets `mysql_native_password=ON` so that old clients such as PHP 5.6 / 7.0, which do not support
`caching_sha2_password`, can still connect.

**"Access denied" when deleting a site directory?**
Some security software blocks the deletion of files that contain PHP code. Add the dcPanel directory to the
allow list of your security software.

---

## License

- The panel and the build scripts (`src/`, `build/`, `installer/`) are open source under the **MIT** license.
- The components inside `runtime/` follow their own licenses; dcPanel redistributes them unmodified and unbundled.
  Note that **Redis 8.x is triple-licensed under AGPLv3 / RSALv2 / SSPL** — check the terms before redistributing
  it commercially.
- This project is not affiliated with BT Panel, phpStudy or any similar product.

---

## Repositories

- GitHub: <https://github.com/dengcao/dcPanel>
- Gitee: <https://gitee.com/dengzhenhua/dcPanel>
- Website: <http://d.5300.cn/dcPanel>

Issues and pull requests are welcome.
