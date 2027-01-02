import {execFileSync} from 'node:child_process'
import {lstatSync,readFileSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {randomBytes} from 'node:crypto'
import {requireThat} from './policy.ts'

// Windows per-user protection for separate project and sign-in keys. No plaintext fallback.
// Pass bytes through anonymous pipes, never command arguments or environment.
export function windowsKey(directory:string, existing:boolean, purpose:'workspace'|'chat'='workspace') {
  requireThat(process.platform==='win32'&&(purpose==='workspace'||purpose==='chat')&&lstatSync(directory).isDirectory())
  const file=join(directory,purpose==='workspace'?'memory-key.json':'key')
  const shell=join(process.env.SystemRoot!,'System32','WindowsPowerShell','v1.0','powershell.exe')
  const transform=(op:'Protect'|'Unprotect',bytes:Buffer)=>{
    if(process.argv.includes('--desktop')){
      const helper=join(dirname(process.execPath),'..','Planetary.exe')
      const result=execFileSync(helper,['--key',op,purpose],{input:bytes,stdio:'pipe',timeout:15000,windowsHide:true})
      requireThat(result.length>=32&&result.length<32769)
      return result
    }
    const code=`$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Security
$b=[Convert]::FromBase64String([Console]::In.ReadToEnd())
$r=[Security.Cryptography.ProtectedData]::${op}($b,[Text.Encoding]::UTF8.GetBytes('Planetary-v1-${purpose}'),[Security.Cryptography.DataProtectionScope]::CurrentUser)
[Console]::Write([Convert]::ToBase64String($r))`
    return Buffer.from(execFileSync(shell,['-NoLogo','-NoProfile','-NonInteractive','-Command',code],
      {input:bytes.toString('base64'),encoding:'utf8',timeout:15000,windowsHide:true}).trim(),'base64')
  }
  if(!existing){
    const key=randomBytes(32)
    const sealed=transform('Protect',key)
    requireThat(transform('Unprotect',sealed).equals(key))
    writeFileSync(file,JSON.stringify({dpapi:sealed.toString('base64')}),{flag:'wx',flush:true})
    return key
  }
  const stat=lstatSync(file)
  requireThat(stat.isFile()&&stat.nlink===1&&stat.size<=32768)
  const key=transform('Unprotect',Buffer.from(JSON.parse(readFileSync(file,'utf8')).dpapi,'base64'))
  requireThat(key.length===32)
  return key
}
