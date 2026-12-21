import { fork } from 'node:child_process'
import { randomInt,randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { lstatSync, mkdirSync, readlinkSync, realpathSync, rmSync, symlinkSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { identifier } from '../src/connection.ts'
import { line, requireThat } from '../src/policy.ts'
import { runtime } from '../src/runtime.ts'

type Start={home:string,root:string,until:number,goal:string}

function discard(root:string,link:string){
  try{if(readlinkSync(link)===root)unlinkSync(link)}catch{/* Keep a missing or replaced link untouched. */}
  rmSync(root,{recursive:true,force:true})
}

// Private IPC to a trusted local supervisor. Relay logs, URLs, credentials,
// incoming messages and decisions never flow back to the project service.
async function supervise({home,root,until,goal}:Start){
  const {launch}=await import('./shared-goal.ts')
  const stop=()=>{if(process.connected)process.disconnect?.()}
  const disconnected=once(process,'disconnect')
  const network=await launch(root,randomInt(19000,46000),until,false,undefined,true,false,true,undefined,
    {exclude:home,stopped:stop})
  try{
    requireThat(process.connected)
    const {origin,hash}=new URL(network.alex)
    const headers={authorization:'Bearer '+hash.slice(1),origin,'Planetary-Peer':'default','Content-Type':'application/json'}
    async function request(url:string,body?:object){
      const response=await fetch(origin+url,{headers,method:body?'POST':'GET',redirect:'error',
        signal:AbortSignal.timeout(5000),body:body&&JSON.stringify(body)})
      requireThat(response.ok)
      return response.json()
    }
    const {scope}=await request('/api')
    const {notes}=await request('/api/memory',{scope,revision:0,command:{action:'remember',approved:true,kind:'goal',hours:1,text:goal}})
    requireThat(notes.length===1&&notes[0].text===goal&&process.connected)
    process.send!('ready')
    await disconnected
  }finally{await network.close()}
}

if(import.meta.main&&process.argv[2]==='--workshop'&&process.send){
  const [start]=await once(process,'message')
  const {root,home}=start as Start
  // Only remove a fresh directory this worker created. On unexpected loss
  // of the desktop process the IPC disconnect still ends both servers.
  mkdirSync(root,{mode:0o700})
  try{await supervise(start as Start)}
  finally{discard(root,join(home,'workshop'))}
}

// The caller checks the pinned project revision and the explicit approval.
// Only the exact approved goal enters Alex's private, disposable notebook.
// The owner writes a separate public proposal in the ordinary shared-goal UI.
export async function beginWorkshop(project:string,goal:string){
  identifier(project)
  requireThat(line(goal,240)===goal&&!/[\p{C}\u2028\u2029]/u.test(goal))
  requireThat(process.platform==='darwin'&&process.env.RESONANCE_CHECKOUT,'Use a prepared synthetic workshop on this Mac.')
  const checkout=realpathSync(process.env.RESONANCE_CHECKOUT)
  const deps=realpathSync(process.env.RESONANCE_DEPENDENCIES||checkout)
  const home=runtime(),link=join(home,'workshop')
  requireThat(!lstatSync(link,{throwIfNoEntry:false}),'Close the existing workshop before starting another.')
  const root=join(realpathSync(tmpdir()),'planetary-workshop-'+randomUUID())
  const until=Date.now()+20*60_000
  const worker=fork(new URL(import.meta.url),['--workshop'],{
    execArgv:['--experimental-transform-types'],stdio:['ignore','ignore','ignore','ipc'],
    env:{RESONANCE_CHECKOUT:checkout,RESONANCE_DEPENDENCIES:deps}
  })
  let closing:Promise<void>|undefined
  let started=false
  const exited=new Promise<void>(resolve=>{worker.once('exit',()=>resolve());worker.once('error',()=>resolve())})
  const timeout=setTimeout(()=>void close(),until-Date.now())
  function close(){
    return closing??=(async()=>{
      clearTimeout(timeout)
      if(worker.connected)worker.disconnect()
      const stop=setTimeout(()=>worker.kill('SIGKILL'),6000)
      try{await exited}finally{
        clearTimeout(stop)
        if(started&&lstatSync(root,{throwIfNoEntry:false}))discard(root,link)
      }
    })()
  }
  const active=()=>!closing&&worker.connected&&Date.now()<until
  try{
    const ready=Promise.race([once(worker,'message'),exited.then(()=>[])])
    const startup=setTimeout(()=>void close(),30000)
    try{
      worker.send({root,home,until,goal} satisfies Start)
      const [result]=await ready
      requireThat(result==='ready'&&active())
    }finally{clearTimeout(startup)}
    started=true
    symlinkSync(root,link,'dir')
    void exited.then(()=>close())
    return {active,close,until}
  }catch{
    await close()
    throw Error('Workshop unavailable. Check the prepared resources and any existing session.')
  }
}
