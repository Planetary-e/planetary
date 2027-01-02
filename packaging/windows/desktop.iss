[Setup]
AppId=Planetary.Personal.Windows
AppName=Planetary
SetupIconFile=desktop\Planetary.ico
AppMutex=Local\Planetary.Personal.Desktop
AppVersion={#Version}
VersionInfoVersion={#Version}
DefaultDirName={localappdata}\Programs\Planetary
PrivilegesRequired=lowest
ArchitecturesAllowed=x64os
ArchitecturesInstallIn64BitMode=x64os
MinVersion=10.0.19041
DisableDirPage=yes
DisableProgramGroupPage=yes
CloseApplications=no
RestartApplications=no
OutputDir={#Output}
OutputBaseFilename={#Name}
Compression=lzma2/fast
SolidCompression=yes
DiskSpanning=yes
DiskSliceSize=1500000000
UninstallDisplayIcon={app}\Planetary.exe
[Files]
Source: "{#Stage}\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion
[Icons]
Name: "{userprograms}\Planetary"; Filename: "{app}\Planetary.exe"; WorkingDir: "{app}"
[Run]
Filename: "{app}\Planetary.exe"; Description: "Open Planetary"; Flags: nowait postinstall skipifsilent
