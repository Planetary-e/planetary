import {execFileSync} from 'node:child_process'
import {join} from 'node:path'
import {requireThat} from './policy.ts'

// Restrict new folders before creating any files. Existing access lists must
// already be private. Never silently change access to an existing directory.
export function privateWindowsFiles(paths:string[],create=false){
  requireThat(process.platform==='win32'&&paths.length>0&&(!create||paths.length===1))
  const script=String.raw`$ErrorActionPreference='Stop'
$me=[Security.Principal.WindowsIdentity]::GetCurrent().User
$trusted=@($me.Value,'S-1-5-18','S-1-5-32-544')
$job=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String([Console]::In.ReadToEnd())) | ConvertFrom-Json
foreach($p in $job.paths) {
  if($job.create) {
    $acl=New-Object Security.AccessControl.DirectorySecurity
    $acl.SetAccessRuleProtection($true,$false)
    $acl.SetOwner($me)
    $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($me,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))
    [void][IO.Directory]::CreateDirectory($p,$acl)
  }
  $entry=Get-Item -LiteralPath $p -Force
  if($entry.Attributes -band [IO.FileAttributes]::ReparsePoint){throw 'Indirect path'}
  $acl=if($entry.PSIsContainer){[IO.Directory]::GetAccessControl($p)}else{[IO.File]::GetAccessControl($p)}
  if($trusted -notcontains $acl.GetOwner([Security.Principal.SecurityIdentifier]).Value){throw 'Unsafe owner'}
  $rules=$acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])
  if(!$rules.Count){throw 'Missing access rules'}
  foreach($rule in $rules){
    if($rule.AccessControlType -eq 'Allow' -and $trusted -notcontains $rule.IdentityReference.Value){throw 'Shared path'}
  }
}
[Console]::Write('ok')`
  const shell=join(process.env.SystemRoot!,'System32','WindowsPowerShell','v1.0','powershell.exe')
  const result=execFileSync(shell,['-NoLogo','-NoProfile','-NonInteractive','-Command',script],
    {input:Buffer.from(JSON.stringify({paths,create})).toString('base64'),encoding:'utf8',timeout:15000,windowsHide:true,stdio:'pipe'})
  requireThat(result==='ok')
}
