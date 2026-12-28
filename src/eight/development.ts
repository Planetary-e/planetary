import {randomBytes,randomUUID} from 'node:crypto'
import {lstatSync,mkdirSync,realpathSync} from 'node:fs'
import {createServer,type Socket} from 'node:net'
import {join} from 'node:path'
import {once} from 'node:events'
import {requireThat,hour,line} from '../policy.ts'
import {shape} from '../tools/contract.ts'
import type {Briefing} from './public-brief.ts'

export type Handoff={id:string,ref:string,checked:number,base:string,request:string,until:number,read:boolean,result?:string}
export type WorkView={task?:Handoff,elsewhere?:string}

// Voluntary local exchange with a tool running as this OS user. No desktop
// credentials or network address. No execution, repository or project API.
export function development(root:string,eligible:(project:string)=>boolean,now=Date.now){
  let task:Handoff|undefined,owner='',started=0
  let listener:ReturnType<typeof createServer>|undefined
  let timer:ReturnType<typeof setTimeout>|undefined
  const sockets=new Set<Socket>()
  function stop(){
    listener?.close()
    listener=undefined
    for(const socket of sockets)socket.destroy()
    sockets.clear()
  }
  function clear(){
    stop()
    clearTimeout(timer)
    timer=undefined
    task=undefined
    owner=''
  }
  function live(){
    if(task&&(now()<started||now()>=task.until||!eligible(owner)))clear()
    return task
  }
  function view(project?:string):WorkView{
    const item=live()
    return !item?{}:project===owner?{task:{...item}}:{elsewhere:item.id}
  }
  function receive(socket:Socket,id:string){
    if(sockets.size>=4){socket.destroy();return}
    sockets.add(socket)
    socket.setTimeout(3000,()=>socket.destroy())
    socket.on('error',()=>socket.destroy())
    socket.on('close',()=>sockets.delete(socket))
    const chunks:Buffer[]=[]
    let bytes=0
    socket.on('data',(chunk:Buffer)=>{
      if((bytes+=chunk.length)>16384){socket.destroy();return}
      chunks.push(chunk)
    })
    socket.once('end',()=>{
      try{
        const command=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks)))
        const item=live()
        requireThat(timer&&item&&item.id===id&&!item.result&&!socket.destroyed)
        if(command.op==='read'){
          shape(command,'op')
          item.read=true
          const {ref,checked,base,request,until}=item
          socket.end(JSON.stringify({id,ref,checked,base,request,until}))
          return
        }
        shape(command,'id,op,text')
        requireThat(item.read&&command.op==='report'&&command.id===id&&typeof command.text==='string'&&
          command.text.trim()&&command.text.length<=4000&&!/[\x00-\x08\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]/u.test(command.text))
        item.result=command.text.trim()
        sockets.delete(socket)
        stop()
        socket.end('{"received":true}')
      }catch{socket.destroy()}
    })
  }
  async function share(input:unknown,brief:Briefing,project:string,current:()=>boolean){
    shape(input,'id,op,project,ref,request')
    const {id,op,project:key,ref,request}=input as Record<string,string>
    const report=brief.report
    requireThat(!live()&&report&&brief.id===id&&op==='handoff'&&project===key&&eligible(project)&&
      (report.commits.some(c=>ref==='commit/'+c.sha)||report.pulls.some(p=>ref==='pull/'+p.number)))
    const text=line(request,400)
    requireThat(!/[\u202a-\u202e\u2066-\u2069]/u.test(text))
    const dir=join(root,'d')
    mkdirSync(dir,{mode:0o700,recursive:true})
    const stat=lstatSync(dir)
    const path=join(dir,randomBytes(4).toString('hex'))
    requireThat(realpathSync(dir)===dir&&stat.isDirectory()&&stat.uid===process.getuid?.()&&
      !(stat.mode&0o077)&&Buffer.byteLength(path)<=103)
    started=now()
    const ticket=randomUUID()
    task={id:ticket,ref,checked:report.checked,base:report.commits[0].sha,request:text,until:started+8*hour,read:false}
    owner=project
    const server=listener=createServer({allowHalfOpen:true},socket=>receive(socket,ticket))
    server.maxConnections=4
    server.on('error',()=>{if(listener===server)clear()})
    try{
      server.listen(path)
      await once(server,'listening')
      requireThat(current()&&live()?.id===ticket)
      timer=setTimeout(clear,8*hour)
      timer.unref()
    }catch(error){
      if(task?.id===ticket)clear()
      throw error
    }
  }
  function dismiss(input:unknown){
    shape(input,'op,ticket')
    const {op,ticket}=input as Record<string,string>
    requireThat(op==='dismiss'&&live()?.id===ticket)
    clear()
  }
  return {view,share,dismiss,clear}
}
