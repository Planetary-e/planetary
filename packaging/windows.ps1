$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$stage = 'packaging/stage'
New-Item -ItemType Directory -Path "$stage/packaging","$stage/web","$stage/scripts","$stage/tests","$stage/benchmarks"
Copy-Item (Get-Command node.exe).Source "$stage/node.exe"
Copy-Item LICENSE,package.json,package-lock.json $stage
Copy-Item packaging/windows.mjs "$stage/packaging"
Copy-Item src $stage -Recurse
Copy-Item web/dist "$stage/web" -Recurse
Copy-Item tests/resonance-fixture.mjs "$stage/tests"
Copy-Item benchmarks/*.json "$stage/benchmarks"
foreach ($s in 'first-owner','seven-owner','owner-connections','contribution','local-channel') {
  Copy-Item "scripts/$s.ts" "$stage/scripts"
}
Push-Location $stage
npm.cmd ci --omit=dev --ignore-scripts
Remove-Item node_modules/.bin -Recurse -Force -ErrorAction SilentlyContinue
Pop-Location
$compiler = "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe"
& $compiler /Qp packaging/windows.iss
$dest = Join-Path $env:RUNNER_TEMP 'Planetary test install'
$installer = Get-Item packaging/out/*.exe
$p = Start-Process $installer.FullName -ArgumentList "/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /DIR=`"$dest`"" -Wait -PassThru
if ($p.ExitCode) { throw 'Installation failed' }
Push-Location $dest
.\node.exe --experimental-transform-types packaging/windows.mjs --smoke
Pop-Location
$p = Start-Process "$dest/unins000.exe" -ArgumentList '/VERYSILENT /NORESTART' -Wait -PassThru
if ($p.ExitCode) { throw 'Uninstall failed' }
