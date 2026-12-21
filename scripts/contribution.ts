import { createServer,type IncomingMessage,type ServerResponse } from 'node:http'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { repo,runtime,writeLauncher } from '../src/runtime.ts'
import { requireThat } from '../src/policy.ts'
import { shape } from '../src/tools/contract.ts'
import type { Consultation,Context } from '../src/objective/consultation.ts'

export function servePage(req:IncomingMessage,res:ServerResponse,origin:string,pages:string[]){
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; img-src 'self' data:")
  requireThat('http://'+req.headers.host===origin)
  const path=req.url??'',page=pages.includes(path)
  if(req.method==='GET'&&(page||/^\/assets\/[\w.-]+\.(js|css)$/.test(path))){
    const file=page?'index.html':path.slice(1)
    res.setHeader('Content-Type',file.endsWith('.html')?'text/html':file.endsWith('.css')?'text/css':'text/javascript')
    res.end(readFileSync(resolve(repo,'web/dist',file)))
    return true
  }
  return false
}

export async function contributionRequest(pair:Consultation,req:IncomingMessage,res:ServerResponse,
  origin:string,token:string,owner?:()=>Context&{busy:boolean},bound=false){
  requireThat(req.url==='/api/contribution'&&req.headers.authorization==='Bearer '+token)
  const side=owner?'owner':'peer'
  if(req.method==='POST'){
    requireThat(req.headers.origin===origin&&req.headers['content-type']==='application/json')
    const chunks:Buffer[]=[]
    let size=0
    for await(const chunk of req){
      size+=chunk.length
      requireThat(size<=4096)
      chunks.push(chunk)
    }
    const data=JSON.parse(Buffer.concat(chunks).toString())
    shape(data,owner?'action,revision,workspace':'action,revision')
    const ctx=owner?.()
    if(owner&&(bound||data.action.kind!=='withdraw'))
      requireThat(ctx&&data.workspace===ctx.revision&&(!ctx.busy||data.action.kind==='withdraw'))
    pair.view(side,ctx)
    await pair.act(side,data.revision,data.action,ctx)
  }else requireThat(req.method==='GET')
  res.setHeader('Content-Type','application/json')
  res.end(JSON.stringify(pair.view(side,owner?.())))
}

export async function contributorPortal(pair:Consultation){
  const token=randomBytes(32).toString('hex')
  let origin=''
  const server=createServer(async(req,res)=>{
    try{
      if(servePage(req,res,origin,['/contribute']))return
      await contributionRequest(pair,req,res,origin,token)
    }catch{
      res.writeHead(403,{'Content-Type':'application/json'})
      res.end(JSON.stringify({error:'Request stopped. Check the current exchange.'}))
    }
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const address=server.address()
  requireThat(address&&typeof address!=='string')
  origin='http://127.0.0.1:'+address.port
  const url=origin+'/contribute#'+token
  const launcher=resolve(runtime(),'contributor.html')
  writeLauncher(launcher,'<!doctype html><meta name="referrer" content="no-referrer"><title>Planetary</title><a href="'+url+'">Open the fictional contributor view</a>')
  return {url,launcher,async close(){
    server.close()
    server.closeAllConnections()
    await once(server,'close')
  }}
}
