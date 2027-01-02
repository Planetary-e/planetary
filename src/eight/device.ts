import {modelDirectory} from '../runtime.ts'
import {join} from 'node:path'
import {arch,cpus,freemem,platform,totalmem} from 'node:os'
import {existsSync,statfsSync} from 'node:fs'
import {requireThat} from '../policy.ts'

export type Device={os:string,cpu:string,arch:string,ram:number,free:number,disk?:number,accelerator:string,local:string[]}
export function inspectDevice(root:string):Device{
  const os=platform(),chip=arch(),apple=os==='darwin'&&chip==='arm64'
  const gib=(n:number)=>Math.floor(n/2**30*10)/10
  const installed=(path:string)=>existsSync(join(modelDirectory,path))
  const local:string[]=[]
  const verifiedRuntime=apple&&installed('exp030/runtime.tgz')||os==='win32'&&chip==='x64'&&installed('exp030/runtime.zip')
  if(totalmem()>=12*2**30&&verifiedRuntime){
    if(installed('exp041/gemma-4-E4B-it.gguf'))local.push('gemma')
    if(installed('exp030/Qwen3.5-4B-Q4_K_M.gguf'))local.push('qwen')
  }
  let disk
  try{const s=statfsSync(root);disk=gib(s.bavail*s.bsize)}catch{}
  const nvidia=os==='linux'&&existsSync('/dev/nvidiactl')||os==='win32'&&existsSync('C:/Windows/System32/nvidia-smi.exe')
  return {os,cpu:cpus()[0]?.model??'Unknown',arch:chip,ram:gib(totalmem()),free:gib(freemem()),disk,
    accelerator:apple?'Apple GPU':nvidia?'NVIDIA driver detected':'Unknown',local}
}

// Never accept a browser-supplied host. A forwarded port is still external disclosure.
export function personalServer(address?:string){
  if(!address||!/^http:\/\/127\.0\.0\.1:[1-9]\d{0,4}$/.test(address)||Number(address.split(':')[2])>65535)return
  async function request(signal:AbortSignal,body?:object){
    const res=await fetch(address+'/v1/'+(body?'chat/completions':'models'),{signal,redirect:'error',credentials:'omit',
      ...(body&&{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})})
    requireThat(res.ok&&res.body)
    const reader=res.body.getReader()
    let size=0
    const chunks:Uint8Array[]=[]
    try{
      while(true){
        const {value,done}=await reader.read()
        if(done)break
        size+=value.length
        requireThat(size<=65536)
        chunks.push(value)
      }
    }finally{await reader.cancel()}
    return JSON.parse(Buffer.concat(chunks).toString())
  }
  return {address,async discover(signal:AbortSignal){
    const list=await request(signal)
    return list.data.slice(0,12).map((item:{id:string})=>item.id).filter((id:string)=>typeof id==='string'&&/^[a-zA-Z0-9._:/-]{1,96}$/.test(id)) as string[]
  },async generate(model:string,text:string,signal:AbortSignal){
    const result=await request(signal,{model,messages:[{role:'user',content:text}],max_tokens:512,temperature:0,stream:false})
    requireThat(result.model===model&&result.choices[0].finish_reason==='stop')
    return {text:result.choices[0].message.content as string,input:result.usage?.prompt_tokens as number|undefined,output:result.usage?.completion_tokens as number|undefined}
  }}
}
