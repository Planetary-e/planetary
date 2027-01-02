param([string]$Target = (Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString())), [switch]$Distribution)
$ErrorActionPreference = 'Stop'
$parseErrors = $null
[void][System.Management.Automation.Language.Parser]::ParseFile((Resolve-Path packaging/windows/package.ps1),[ref]$null,[ref]$parseErrors)
if ($parseErrors.Count) {throw $parseErrors[0]}
if ($Distribution -and $env:GITHUB_EVENT_NAME -ne 'release') {throw 'Distribution requires a release'}
if (Test-Path $Target) { throw 'Use an empty staging directory' }
$project = 'packaging/windows/desktop/Planetary.csproj'
if ($Distribution) {
  dotnet publish $project -c Release --self-contained -o $Target
} else {
  dotnet build $project -c Release -o $Target
}
if ($LASTEXITCODE) {throw 'Desktop build failed'}
$local = Join-Path $Target local
node --input-type=module -e "import {modules} from './packaging/desktop.mjs'; modules(process.argv[1])" $local
if ($LASTEXITCODE) {throw 'Workspace verification failed'}
New-Item -ItemType Directory -Path "$local/packaging/windows" | Out-Null
Copy-Item packaging/windows/start.mjs "$local/packaging/windows"
Copy-Item (Get-Command node.exe).Source "$local/node.exe"
$proc = Start-Process "$Target/Planetary.exe" -ArgumentList '--smoke' -PassThru -RedirectStandardError "$Target/smoke.log"
if (!$proc.WaitForExit(95000)) { $proc.Kill($true); throw 'Desktop launch timed out' }
if ($proc.ExitCode -ne 0) {
  Get-Content "$Target/smoke.log" | Select-String '^(Desktop smoke failed at |Node diagnostic )[A-Za-z0-9_.:-]+$'
  throw "Desktop check failed ($($proc.ExitCode))"
}
Remove-Item "$Target/smoke.log"
Write-Output "Desktop staging directory $Target"
Write-Output 'Disposable WebView2 workspace opened, native bridge checked and node stopped'
