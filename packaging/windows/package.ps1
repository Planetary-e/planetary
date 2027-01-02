$ErrorActionPreference = 'Stop'
if ($env:GITHUB_EVENT_NAME -ne 'release' -or $env:RUNNER_OS -ne 'Windows' -or $env:TAG -notmatch '^v\d+\.\d+\.\d+(-(alpha|beta|rc)\.\d+)?$') {
  throw 'Only run for a published versioned release'
}
$stage = Join-Path $env:RUNNER_TEMP 'pt'
$version = ([xml](Get-Content packaging/windows/desktop/Planetary.csproj -Raw)).Project.PropertyGroup.Version
if ($version -ne $env:DESKTOP_VERSION) {throw 'Mac and Windows versions differ'}
$dest = Join-Path $env:RUNNER_TEMP 'test-install'
$output = Join-Path $env:RUNNER_TEMP 'windows-release'
$name = "Planetary-$env:TAG-Windows-x64"
if ((Test-Path $dest) -or (Test-Path $output)) {throw 'Use a fresh worker'}
New-Item $output -ItemType Directory | Out-Null
& ./packaging/windows/check.ps1 -Distribution -Target $stage
& 'C:\Program Files\Git\bin\bash.exe' packaging/windows/speech.sh $stage
if ($LASTEXITCODE) {throw 'Speech assets failed'}
if (!(Test-Path "$stage\tessdata\eng.traineddata") -or !(Test-Path "$stage\tessdata\spa.traineddata")) {throw 'OCR data unavailable'}
Copy-Item docs/windows.md "$stage/Start Here.txt"
$compiler = Join-Path ([Environment]::GetFolderPath('ProgramFilesX86')) 'Inno Setup 6\ISCC.exe'
& $compiler /Qp "/DVersion=$version" "/DStage=$stage" "/DOutput=$output" "/DName=$name" packaging/windows/desktop.iss
if ($LASTEXITCODE) {throw 'Windows installer failed'}
function Verify-Process([string]$FileName, [string[]]$Arguments) {
  $process = Start-Process $FileName -ArgumentList $Arguments -PassThru
  if (!$process.WaitForExit(600000)) {$process.Kill($true); throw 'Windows verification timed out'}
  if ($process.ExitCode) {throw 'Windows verification failed'}
}
$sentinel = Join-Path $env:LOCALAPPDATA 'Planetary\Personal Node\release-check.txt'
if (Test-Path (Split-Path $sentinel)) {throw 'Refusing to use a populated profile'}
New-Item $sentinel -ItemType File -Force -Value 'preserve' | Out-Null
1..2 | ForEach-Object {
  Verify-Process "$output\$name.exe" @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART',('/DIR="' + $dest + '"'))
  Verify-Process "$dest\Planetary.exe" @('--smoke')
}
& "$dest\Speech\python\python.exe" -I -B packaging/windows/voice-check.py $dest
if ($LASTEXITCODE) {throw 'Installed voice verification failed'}
Verify-Process "$dest\unins000.exe" @('/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART')
if ((Test-Path "$dest\Planetary.exe") -or (Get-Content $sentinel) -ne 'preserve') {throw 'Uninstall failed'}
Get-ChildItem $output -File | Sort-Object Name | ForEach-Object {
  if ($_.Length -gt 2000000000) {throw 'Asset too large'}
  (Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant() + '  ' + $_.Name
} | Set-Content "$env:RUNNER_TEMP\windows-sha256.txt" -Encoding ascii
Move-Item "$env:RUNNER_TEMP\windows-sha256.txt" $output
