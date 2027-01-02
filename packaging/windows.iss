[Setup]
AppName=Planetary Public Preview
AppVersion=0.12.1.1225
DefaultDirName={localappdata}\Programs\Planetary Public Preview
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
OutputDir=out
OutputBaseFilename=Planetary-1225-Windows-x64-Preview
Compression=lzma2/fast
SolidCompression=yes
UninstallDisplayIcon={app}\node.exe
[Files]
Source: "stage\*"; DestDir: "{app}"; Flags: recursesubdirs ignoreversion
[Icons]
Name: "{userprograms}\Planetary Public Preview"; Filename: "{app}\node.exe"; Parameters: "--experimental-transform-types packaging/windows.mjs"; WorkingDir: "{app}"
