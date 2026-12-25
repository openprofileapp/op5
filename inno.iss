[Setup]
AppId=app.openprofile.op5
AppName=OpenProfile
AppVersion=5.1.0
AppPublisher=OpenProfile
AppPublisherURL=https://nightly.prod.openprofile.app
AppCopyright=OpenProfile
DefaultDirName={localappdata}\OpenProfile
DefaultGroupName=OpenProfile
DisableWelcomePage=no
DisableDirPage=no
DisableProgramGroupPage=no
OutputDir=release
OutputBaseFilename=OpenProfile_5.1.0-nightly-build-396caf7_Installer_Windows
Compression=lzma
SolidCompression=yes
WizardStyle=modern
WizardImageFile=public\branding\banner.png
SetupIconFile=public/branding/icon.svg
PrivilegesRequired=admin
CloseApplications=yes
RestartApplications=no
VersionInfoProductName=OpenProfile
VersionInfoVersion=5.1.0
VersionInfoTextVersion=5.1.0-nightly-build-396caf7
VersionInfoProductVersion=5.1.0
VersionInfoCompany=OpenProfile
VersionInfoDescription=OpenProfile is a free original character database and collaboration platform made by and for writers.
VersionInfoCopyright=OpenProfile
UsePreviousAppDir=no
UsePreviousGroup=no
UsePreviousTasks=no
UsePreviousUserInfo=no

[Files]
Source: "src-tauri\target\x86_64-pc-windows-msvc\release\openprofile.exe"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\OpenProfile"; Filename: "{app}\openprofile.exe";
Name: "{commondesktop}\OpenProfile"; Filename: "{app}\openprofile.exe"; Tasks: desktopicon;

[Tasks]
Name: "desktopicon"; Description: "Create a &desktop shortcut"; GroupDescription: "Additional icons:"; Flags: unchecked

[Run]
Filename: "{app}\openprofile.exe"; Description: "Launch OpenProfile"; Flags: nowait postinstall skipifsilent
