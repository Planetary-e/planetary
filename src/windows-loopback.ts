import type {ClientRequest} from 'node:http'
import {execFile} from 'node:child_process'
import {join} from 'node:path'

export type WorkerPort={port:number,pid:number,key:string,alive:()=>boolean}

// A random port is not a security boundary. Hold back the request, including
// the Authorization header, until Windows identifies this exact TCP pair.
export function sendToWorker(req:ClientRequest,worker:WorkerPort,payload?:string){
  const fail=()=>req.destroy(new Error('Cannot verify local worker'))
  req.once('socket',socket=>{
    const check=()=>{
      if(socket.remoteAddress!=='127.0.0.1'||socket.localAddress!=='127.0.0.1'||socket.remotePort!==worker.port)return fail()
      const local=socket.localPort
      execFile(join(process.env.SystemRoot!,'System32','netstat.exe'),['-ano','-p','TCP'],
        {windowsHide:true,timeout:5000,maxBuffer:4*1024*1024,encoding:'utf8'},(error,output)=>{
          if(error||!local||!worker.alive()||socket.destroyed||req.destroyed)return fail()
          const match=output.split(/\r?\n/).some(line=>{
            const [proto,from,to,,pid]=line.trim().split(/\s+/)
            return proto==='TCP'&&from==='127.0.0.1:'+worker.port&&to==='127.0.0.1:'+local&&pid===String(worker.pid)
          })
          if(!match)return fail()
          req.end(payload)
        })
    }
    if(socket.connecting)socket.once('connect',check)
    else check()
  })
}
