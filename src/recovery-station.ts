import {spawnSync} from 'node:child_process'
import {createHash,randomBytes} from 'node:crypto'
import {isAbsolute,join} from 'node:path'
import {Blocked,requireThat} from './policy.ts'
import {repo} from './runtime.ts'
import {enclaveMemory,platformProtection} from './signer.ts'
import {sealKeys,unsealKeys} from './tpm.ts'

export type Writer={device:'enclave'|'tpm',sealed:string}
const failed='Check your hardware recovery station and original device. This backup may be stale, retired or unavailable.'
const digest=(s:string)=>createHash('sha256').update(s).digest('hex')
const reader=(id:string,code:string)=>digest('planetary/station/restore/'+id+'/'+code)
const binding=(id:string)=>createHash('sha256').update('planetary/station/writer/'+id).digest('base64')

// Only the source gets maintenance authority. Restoring needs the owner's
// independent code and file, never the missing device's private key.
function protect(id:string,key:string):Writer{
  const context=binding(id)
  if(platformProtection==='enclave')
    return {device:'enclave',sealed:enclaveMemory({op:'memory-seal',key,binding:context})}
  requireThat(platformProtection==='tpm',failed)
  return {device:'tpm',sealed:sealKeys('a',context,key)}
}
function proof(id:string,writer:Writer){
  requireThat(writer.device===platformProtection,failed)
  const context=binding(id)
  let value
  if(writer.device==='enclave')
    value=enclaveMemory({op:'memory-open',sealed:writer.sealed,binding:context})
  else{
    const pair=unsealKeys('a',JSON.parse(writer.sealed))
    requireThat(pair.tls===context,failed)
    value=pair.secret
  }
  const bytes=Buffer.from(value,'base64')
  try{requireThat(bytes.length===32,failed);return bytes.toString('hex')}
  finally{bytes.fill(0)}
}

export type Intent={station:string,epoch:string,receipt:string}
type RecordId={id:string}
export function recoveryStation(){
  // The trusted launcher selects a private local Unix socket. Never consult
  // an archive, peer, browser or provider for a station path.
  const path=process.env.PLANETARY_RECOVERY_STATION
  function request(args:Record<string,string>){
    requireThat(path&&isAbsolute(path),failed)
    const input=Buffer.from(JSON.stringify(args))
    try{
      const result=spawnSync('/usr/bin/python3',['-I','-B',join(repo,'scripts/recovery-station.py'),'client',path],
        {env:{PATH:'/usr/bin:/bin'},input,timeout:10000,maxBuffer:1024*1024,stdio:['pipe','pipe','ignore']})
      requireThat(result.status===0)
      try{
        const reply=JSON.parse(result.stdout.toString('utf8'))
        requireThat(reply.ok===true)
        return reply
      }finally{result.stdout.fill(0)}
    }catch{throw new Blocked(failed)}
    finally{input.fill(0)}
  }
  return {
    enabled:path!==undefined,
    status(){
      const {station,epoch}=request({op:'status'})
      requireThat([station,epoch].every(s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s)),failed)
      return {station:station as string,epoch:epoch as string}
    },
    resolve(intent:Intent){
      const {committed}=request({op:'resolve',...intent})
      requireThat(typeof committed==='boolean',failed)
      return committed
    },
    prepare(id:string){
      const key=randomBytes(32)
      try{return protect(id,key.toString('base64'))}
      finally{key.fill(0)}
    },
    issue(ticket:RecordId,writer:Writer,code:string,secret:Buffer,intent:Intent){
      request({...intent,op:'issue',ticket:JSON.stringify(ticket),proof:proof(ticket.id,writer),
        reader:digest(reader(ticket.id,code)),secret:secret.toString('hex')})
    },
    maintain(op:'check'|'update'|'revoke',ticket:RecordId,writer:Writer,intent?:Intent,next?:RecordId){
      request({...intent,op,expected:digest(JSON.stringify(ticket)),proof:proof(ticket.id,writer),
        ...(next?{ticket:JSON.stringify(next)}:{})})
    },
    read(id:string,code:string){
      const answer=request({op:'read',proof:reader(id,code)})
      requireThat(typeof answer.ticket==='string'&&/^[a-f0-9]{64}$/.test(answer.secret),failed)
      return {body:answer.ticket as string,secret:Buffer.from(answer.secret,'hex')}
    },
    consume(id:string,code:string,body:string,intent:Intent){
      request({...intent,op:'consume',expected:digest(body),proof:reader(id,code)})
    }
  }
}
