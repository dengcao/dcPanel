; dcPanel - Windows 一体化 Web 环境栈
; @version v1.0.0
; @官网    http://d.5300.cn/dcPanel
; @仓库    https://github.com/dengcao/dcPanel
;          https://gitee.com/dengzhenhua/dcPanel
;
; installer/dcPanel.iss —— Inno Setup 安装包脚本。
;
; 打包顺序：
;   1. node build/fetch.js        下载并安装全部组件到 runtime/
;   2. node build/pack.js         打包绿色目录 dist/dcPanel-win32-x64/
;   3. 用 Inno Setup 编译本脚本   生成 dist/installer/dcPanel-setup-v1.0.0.exe
;
; 安装包体积约 3 GB（全部组件均为官方原版，未做任何精简）。

#define MyAppName "dcPanel"
#define MyAppVersion "1.0.0"
#define MyAppPublisher "dcPanel"
#define MyAppURL "http://d.5300.cn/dcPanel"
#define MyAppExeName "dcPanel.exe"
#define SrcDir "..\dist\dcPanel-win32-x64"

[Setup]
AppId={{8F1B2C3D-4E5A-4B6C-9D7E-0F1A2B3C4D5E}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppVerName={#MyAppName} v{#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
AppSupportURL={#MyAppURL}
AppUpdatesURL=https://github.com/dengcao/dcPanel
DefaultDirName={autopf}\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
DisableDirPage=no
AllowNoIcons=yes
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
; 面板需要写入自身目录下的 conf / data / logs，因此默认以普通权限安装到用户目录；
; 需要监听 80 / 443 或安装到 Program Files 时可在安装向导中选择以管理员身份安装。
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
OutputDir=..\dist\installer
OutputBaseFilename=dcPanel-setup-v{#MyAppVersion}
SetupIconFile=..\src\renderer\assets\icon.ico
UninstallDisplayIcon={app}\{#MyAppExeName}
UninstallDisplayName={#MyAppName} v{#MyAppVersion}
Compression=lzma2/fast
SolidCompression=yes
WizardStyle=modern
ShowLanguageDialog=no

[Languages]
Name: "chinesesimplified"; MessagesFile: "compiler:Languages\ChineseSimplified.isl"

[Tasks]
Name: "desktopicon"; Description: "创建桌面快捷方式"; GroupDescription: "附加任务:"
Name: "vcredist"; Description: "安装 Visual C++ 运行库（VC9 / VC11 / VC14，PHP 与各组件必需）"; GroupDescription: "运行库:"
Name: "launch"; Description: "安装完成后立即启动 {#MyAppName}"; GroupDescription: "附加任务:"

[Files]
Source: "{#SrcDir}\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"
Name: "{group}\官方网站"; Filename: "{#MyAppURL}"
Name: "{group}\GitHub 仓库"; Filename: "https://github.com/dengcao/dcPanel"
Name: "{group}\卸载 {#MyAppName}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#MyAppName}"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\runtime\vcredist\vcredist_vc9_x86.exe"; Parameters: "/install /quiet /norestart"; \
  StatusMsg: "正在安装 Visual C++ 2008 运行库…"; Flags: postinstall skipifsilent; Tasks: vcredist
Filename: "{app}\runtime\vcredist\vcredist_vc11_x64.exe"; Parameters: "/install /quiet /norestart"; \
  StatusMsg: "正在安装 Visual C++ 2012 运行库…"; Flags: postinstall skipifsilent; Tasks: vcredist
Filename: "{app}\runtime\vcredist\vc_redist.x64.exe"; Parameters: "/install /quiet /norestart"; \
  StatusMsg: "正在安装 Visual C++ 2015-2022 运行库…"; Flags: postinstall skipifsilent; Tasks: vcredist
Filename: "{app}\{#MyAppExeName}"; Description: "启动 {#MyAppName}"; \
  Flags: nowait postinstall skipifsilent; Tasks: launch

[UninstallDelete]
; 面板运行后生成的数据默认保留，避免误删站点与数据库。
; 如需彻底清理，卸载后手动删除 {app}\data、{app}\logs、{app}\conf、{app}\dcPanel.json。
