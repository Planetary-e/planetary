import type { ChildProcess } from 'node:child_process'
import { provisionGemma, settings } from '../src/qwen.ts'
import { exact, identifier } from '../src/connection.ts'

// A separate lifecycle per owner. The supervisor chooses the directory,
// model and sandbox. Never accept a path, prompt or program from a node.
export function superviseEngine(child:ChildProcess,dir:string,deadline:number) {
  let active:{id:string,stop:AbortController}|undefined
  let queue=Promise.resolve()
  const send=(value:object)=>{if(child.connected)child.send(value,()=>{})}
  child.on('message',message=>{
    if(!message||typeof message!=='object')return
    const {id,op,config}=message as {id:string,op:string,config?:unknown}
    try {
      identifier(id)
      if(op==='stop'){
        exact(message,'id,op')
        if(active?.id===id)active.stop.abort()
        return
      }
      exact(message,'config,id,op')
      const mode=settings(config)
      if(op!=='start'||Date.now()>=deadline||active&&!active.stop.signal.aborted)return send({id})
      const stop=new AbortController()
      active={id,stop}
      const signal=AbortSignal.any([stop.signal,AbortSignal.timeout(Math.max(0,deadline-Date.now()))])
      queue=queue.then(async()=>{
        signal.throwIfAborted()
        const worker=await provisionGemma(signal,mode,dir,endpoint=>send({id,endpoint}))
        try{
          if(!signal.aborted)await new Promise<void>(resolve=>signal.addEventListener('abort',()=>resolve(),{once:true}))
        }finally{await worker.close()}
      }).catch(()=>{stop.abort();send({id})})
    }catch{send({id})}
  })
  child.once('exit',()=>active?.stop.abort())
  return async()=>{active?.stop.abort();await queue}
}
