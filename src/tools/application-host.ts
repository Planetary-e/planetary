import {randomBytes} from 'node:crypto'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {page} from './application-page.ts'
import {screen,startInput} from './application.ts'
import {execute,preview,transition,type Result} from './software.ts'
import {computedViews} from './record-view.ts'
import {shape} from './contract.ts'
import {hour,requireThat} from '../policy.ts'

const secret=()=>randomBytes(32).toString('base64url')
export type Lease={code:string,timed:boolean,until:number}

// Only this trusted host owns a clock, socket and action budget. Each event
// gets a fresh sandbox. In particular there is no Planetary node client.
export async function hostApplication(lease:Lease,period=60000){
  shape(lease,'code,timed,until')
  const {code,timed,until}=lease
  const remaining=until-Date.now()
  requireThat(Number.isSafeInteger(until)&&remaining>0&&remaining<=hour&&typeof timed==='boolean')
  const deadline=performance.now()+remaining
  const {program}=await preview(code,'Independent copy',startInput,undefined,'app-1')
  let result=await execute(program,startInput,{})
  requireThat(!timed||screen(result.state).timed,'This app has no background step on its opening screen.')
  requireThat(Date.now()<until&&performance.now()<deadline)
  const token=secret(),control=new AbortController()
  let origin='',revision=0,ticks=0,steps=0,busy=false,failed=false
  const alive=()=>!control.signal.aborted&&Date.now()<until&&performance.now()<deadline
  function state(){
    const view=result.state.planetaryView
    return {text:result.text,screen:screen(result.state),steps,revision,ticks,until,
      timer:failed?'Updates paused after a failure':timed&&screen(result.state).timed&&steps<100?'Automatic updates on':'No automatic updates',
      views:view===undefined?[]:computedViews(view)}
  }
  async function change(work:()=>Promise<Result>,tick:boolean){
    requireThat(!busy&&alive()&&steps<100)
    busy=true
    steps++
    try{
      const next=await work()
      requireThat(alive())
      result=next
      revision++
      if(tick)ticks++
    }finally{busy=false}
  }
  const server=createServer({maxHeaderSize:4096,requestTimeout:5000,headersTimeout:5000},async(req,res)=>{
    const nonce=secret()
    res.setHeader('Cache-Control','no-store')
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
    try{
      const h=req.headers
      requireThat(alive()&&'http://'+h.host===origin&&(h.origin===undefined||h.origin===origin))
      if(req.method==='GET'&&req.url==='/'){
        res.writeHead(200,{'Content-Type':'text/html;charset=utf-8'}).end(page(nonce))
        return
      }
      requireThat(req.method==='POST'&&h.authorization==='Bearer '+token&&h['content-type']==='application/json'&&
        Number(h['content-length'])<=12288&&!h['transfer-encoding'])
      let body=''
      req.setEncoding('utf8')
      for await(const part of req){body+=part;requireThat(body.length<=12288)}
      const data=JSON.parse(body)
      requireThat(alive())
      if(req.url==='/act'){
        shape(data,'action,revision,values')
        requireThat(revision===data.revision)
        const {action,values}=data
        await change(()=>execute(program,{action,values},result.state,control.signal),false)
      }else{
        requireThat(data&&typeof data==='object'&&!Array.isArray(data)&&!Object.keys(data).length)
        if(req.url==='/stop'){
          res.writeHead(204,{Connection:'close'}).end()
          stop()
          return
        }
        requireThat(req.url==='/view')
      }
      res.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify(state()))
    }catch{res.writeHead(403,{Connection:'close'}).end()}
  })
  server.maxConnections=12
  server.setTimeout(8000)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const address=server.address()
  requireThat(address&&typeof address!=='string')
  origin='http://127.0.0.1:'+address.port
  const timer=setInterval(async()=>{
    if(!alive()){stop();return}
    if(!timed||failed||steps>=100||busy||!screen(result.state).timed)return
    try{await change(()=>transition(program,result.state,'tick',control.signal),true)}
    catch{failed=true}
  },period)
  const expiry=setTimeout(stop,Math.max(0,deadline-performance.now()))
  function stop(){
    if(control.signal.aborted)return
    control.abort()
    clearTimeout(expiry)
    clearInterval(timer)
    server.close()
    server.closeAllConnections()
  }
  return {url:origin+'/#'+token,stop}
}

// One launch, via a private inherited pipe. No command-line secrets, model
// configuration, environment, state directory, project ID or output log.
if(import.meta.main&&process.send){
  const watchdog=setTimeout(()=>process.exit(1),10000)
  process.once('message',async lease=>{
    try{
      const host=await hostApplication(lease as Lease)
      clearTimeout(watchdog)
      process.send!(host.url,err=>{if(err)host.stop()})
    }catch{process.exit(1)}
  })
}
