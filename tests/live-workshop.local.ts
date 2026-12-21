import { test } from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { beginWorkshop } from '../scripts/live-workshop.ts'

if(process.argv[2]==='--synthetic-host'&&process.send){
  await beginWorkshop(randomUUID(),'Fictional interrupted rehearsal')
  process.send('online')
  await new Promise(()=>{})
}

async function notebook(dir:string){
  const launcher=join(dir,'open.html')
  assert.equal(statSync(launcher).mode&0o077,0)
  const {origin,hash}=new URL(readFileSync(launcher,'utf8').match(/href="([^"]+)"/)![1])
  const headers={authorization:'Bearer '+hash.slice(1),origin,'Planetary-Peer':'default','Content-Type':'application/json'}
  const read=()=>fetch(origin+'/api',{headers})
  const {scope,view,trial}=await (await read()).json()
  assert(!view.work&&!trial.review&&!trial.sent)
  const {notes}=await (await fetch(origin+'/api/memory',{method:'POST',headers,
    body:JSON.stringify({scope,command:{action:'read'}})})).json()
  return {notes,read}
}
test('An approved objective opens privately for Alex alone, with no pending work or mail',async()=>{
  const home=realpathSync(mkdtempSync(join(tmpdir(),'planetary-workshop-host-')))
  const link=join(home,'workshop'),prior=process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME=home
  const project=randomUUID(),goal='Prepare a synthetic neighbourhood repair day. AX_PRIV_604'
  try{
    await assert.rejects(beginWorkshop('unbound',goal))
    await assert.rejects(beginWorkshop(project,'x'.repeat(241)))
    assert(!existsSync(link))
    const session=await beginWorkshop(project,goal)
    const target=realpathSync(link)
    try{
      assert(session.active()&&session.until>Date.now())
      assert.deepEqual(Object.keys(session).sort(),['active','close','until'])
      assert(!JSON.stringify(session).includes(project))
      const [alex,lee]=await Promise.all(['organizer','contributor'].map(name=>notebook(join(link,name))))
      assert.equal(alex.notes.length,1)
      assert(alex.notes[0].kind==='goal'&&alex.notes[0].text===goal)
      assert.deepEqual(lee.notes,[])
      assert(!readFileSync(join(target,'organizer/node-a/assistant.sqlite')).includes(goal))
      await Promise.all([session.close(),session.close()])
      assert(!session.active())
      await assert.rejects(alex.read())
      await assert.rejects(lee.read())
    }finally{await session.close()}
    assert(!existsSync(link)&&!existsSync(target))
    writeFileSync(link,'existing file')
    await assert.rejects(beginWorkshop(project,goal))
    assert.equal(readFileSync(link,'utf8'),'existing file')
  }finally{
    if(prior===undefined)delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME=prior
    rmSync(home,{force:true,recursive:true})
  }
})

test('Unexpected desktop shutdown also ends the private session',{timeout:30000},async()=>{
  const {fork}=await import('node:child_process')
  const {once}=await import('node:events')
  const {setTimeout:delay}=await import('node:timers/promises')
  const home=realpathSync(mkdtempSync(join(tmpdir(),'planetary-workshop-crash-')))
  const link=join(home,'workshop')
  const host=fork(new URL(import.meta.url),['--synthetic-host'],{
    execArgv:[],stdio:['ignore','ignore','ignore','ipc'],
    env:{PLANETARY_RUNTIME:home,RESONANCE_CHECKOUT:process.env.RESONANCE_CHECKOUT,
      RESONANCE_DEPENDENCIES:process.env.RESONANCE_DEPENDENCIES}})
  try{
    const [ready]=await Promise.race([once(host,'message'),once(host,'exit').then(()=>[])])
    assert.equal(ready,'online')
    const root=realpathSync(link)
    const alex=await notebook(join(link,'organizer'))
    const stopped=once(host,'exit')
    host.kill('SIGTERM')
    await stopped
    for(let i=0;i<80&&existsSync(root);i++)await delay(100)
    assert(!existsSync(root)&&!existsSync(link))
    await assert.rejects(alex.read())
  }finally{if(!host.killed)host.kill();rmSync(home,{force:true,recursive:true})}
})
