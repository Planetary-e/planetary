import test from 'node:test'
import assert from 'node:assert/strict'
import {execFile} from 'node:child_process'
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
import {execution} from '../src/eight/execution.ts'
import {personalExchange} from '../src/eight/personal-exchange.ts'
import {slots} from '../src/eight/software.ts'
import {firstStore} from '../src/first-store.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import {repo} from '../src/runtime.ts'
import {startInput} from '../src/tools/application.ts'
import {qualify} from '../src/tools/qualified-app.ts'
import {digest} from '../src/tools/runner.ts'

// A fresh process opens one owner's encrypted ledger per local decision.
// Only the supervisor can connect to the disposable loopback relay.
async function participant(step,program){
  process.umask(0o077)
  const self=readFileSync('probe','utf8')
  if(step!=='adapt'){
    const other=join('..',self==='peer'?'owner':'peer','probe')
    assert.throws(()=>readFileSync(other),{code:'EPERM'})
  }
  const book=firstStore('first-owner',Date.now,true,true)
  const now=Date.now()
  if(!book.workspace()){
    const goal=step==='create'?'Private hall K91':'Private stage M27'
    book.saveWorkspace(await change(fresh(now,true),{kind:'new',goal,criterion:''},now,AbortSignal.timeout(2000)))
  }
  const q=execution({daily:true,state:()=>book.workspace(),storage:book.executionStore(),roles:()=>undefined,available:()=>true})
  const view=()=>q.snapshot().software
  const summary=()=>view().personal[0]
  const app=()=>slots(view()).find(s=>s.active.personal===summary().id).active
  const act=(software,approved=true)=>q.change({op:'software',project:q.snapshot().project,token:q.snapshot().token,software,approved})
  const adopt={kind:'importReviewed',id:'blank',program}
  const run=input=>act({kind:'run',id:app().id,input})
  const add=(shifts,used)=>run({action:'add',values:JSON.stringify({shifts,used})})
  try{
    if(step==='create'){
      await act(adopt)
      await run(startInput)
      await add(4381,16)
      await act({kind:'teachReport',id:summary().id,phrase:'What is my private hall credit?'})
      await act({kind:'allowReport',id:summary().id})
      assert(app().reportUntil&&app().result.state.entries[0].shifts===4381)
      return {id:summary().id,copy:app().id,fingerprint:app().fingerprint}
    }
    if(step==='release'){
      assert(!app().disabled&&summary().checked&&app().runs===2)
      return app().program
    }
    if(step==='remove'){
      await act({kind:'deletePersonal',id:summary().id})
      assert.equal(slots(view()).length,0)
      return true
    }
    if(step==='review'){
      assert.equal(slots(view()).length,0)
      await assert.rejects(qualify({...program,code:program.code+' /* edited */'}))
      await qualify(program)
      await assert.rejects(act(adopt,false))
      assert.equal(slots(view()).length,0)
      return digest(program)
    }
    if(step==='adopt'){
      await act(adopt)
      assert(summary().checked&&summary().version===1)
      assert(!app().result&&!app().runs&&!app().reportUntil&&!summary().custom)
      await assert.rejects(act({kind:'report',id:app().id,message:'What is my studio balance?'}))
      await run(startInput)
      assert.deepEqual(app().result.state.entries,[])
      await add(5,4)
      assert.match(app().result.text,/Hours overdrawn: 3/)
      return {id:summary().id,copy:app().id}
    }
    assert.equal(step,'adapt')
    const id=summary().id
    const entries=[{id:1,shifts:5,used:4}]
    await act({kind:'repair',id})
    assert.equal(summary().version,2)
    assert.deepEqual(app().result.state.entries,entries)
    assert.match(app().result.text,/Shifts to clear overdraft: 7\n/)
    await add(1,0)
    assert.match(app().result.text,/Shifts to clear overdraft: 6\n/)
    await act({kind:'rollbackPersonal',id})
    assert.equal(summary().version,1)
    assert.doesNotMatch(app().result.text,/clear overdraft/)
    assert.deepEqual(app().result.state.entries,[...entries,{id:2,shifts:1,used:0}])
    return id
  }finally{await q.close();book.close()}
}

function node(root,name,signal){
  const dir=join(root,name),entry=fileURLToPath(import.meta.url)
  mkdirSync(dir,{mode:0o700})
  writeFileSync(join(dir,'probe'),name)
  const rules='(version 1)(allow default)(deny network*)(deny file-write*)'+
    '(allow file-write* (literal "/dev/null"))'+
    '(deny file-read-data (subpath "/Users")(subpath "/private/tmp")(subpath "/private/var/folders"))'+
    '(allow file-read-data (literal '+JSON.stringify(entry)+')(literal '+JSON.stringify(join(repo,'package.json'))+'))'+
    ['src','node_modules'].map(d=>
      '(allow file-read-data (subpath '+JSON.stringify(join(repo,d))+'))').join('')+
    ['toolsmith-v1','toolsmith-v2','toolsmith-transfer-v2','dialogue-procedure-v2'].map(d=>
      '(allow file-read-data (literal '+JSON.stringify(join(repo,'benchmarks',d+'.json'))+'))').join('')+
    '(allow file-read-data file-write* (subpath '+JSON.stringify(dir)+'))'
  return (step,program=null)=>new Promise((resolve,reject)=>{
    const child=execFile('/usr/bin/sandbox-exec',['-p',rules,process.execPath,entry,'participant',step],
      {cwd:dir,env:{PLANETARY_RUNTIME:dir,HOME:dir,TMPDIR:dir},signal,timeout:12000},(error,stdout)=>{
        if(error)return reject(error)
        try{resolve(JSON.parse(stdout))}catch(e){reject(e)}
      })
    child.stdin.end(JSON.stringify(program))
  })
}

function decisions(session,expected){
  const grant=op=>({...session.scope(op),approved:true,expires:session.until})
  return {seek:grant('seek'),accept:grant('accept'),offer:grant('offer'),async review(offered){
    assert.equal(offered,expected)
    return {release:grant('release'),inspect:grant('inspect')}
  }}
}

if(process.argv[2]==='participant'){
  assert.match(process.cwd(),/^\/private\/tmp\/planetary-studio-[^/]+\/(owner|peer)$/)
  assert.equal(process.env.PLANETARY_RUNTIME,process.cwd())
  const result=await participant(process.argv[3],JSON.parse(readFileSync(0,'utf8')))
  process.stdout.write(JSON.stringify(result))
}else{
  const {localChannel}=await import('../scripts/local-channel.ts')
  const {emergentApp}=await import('./emergent-app.ts')
  const {program}=emergentApp(0),id=digest(program)
  const {RESONANCE_CHECKOUT:checkout,RESONANCE_DEPENDENCIES:deps}=process.env

  test('Blank app · deny stale grants, interrupted delivery, substitutions and retries',async()=>{
    for(const [fault,count] of [['decline',0],['expired',0],['offer',1],['release',2],['inspect',2],
      ['changed',2],['abort',2],['withdraw',3],['timeout',3],['tamper',3],['lost',3]]){
      const session=personalExchange(id),grants=decisions(session,id),stop=new AbortController()
      let sent=0
      if(fault==='decline')grants.accept.approved=false
      if(fault==='expired')grants.seek.expires=Date.now()-1
      if(fault==='offer')grants.offer.task=personalExchange(id).scope('offer').task
      const review=grants.review
      let transfer
      grants.review=async offered=>{
        transfer=await review(offered)
        if(fault==='release')transfer.release.payload='different'
        if(fault==='inspect')delete transfer.inspect
        return transfer
      }
      const connect=run=>run({until:session.until,async send(from,packet){
        sent++
        if(sent===3){
          if(fault==='withdraw')transfer.release.revoked=true
          if(fault==='timeout')await wait(15)
          if(fault==='tamper')return {...packet,action:'run'}
          if(fault==='lost')throw Error('Missing receipt')
        }
        return packet
      }})
      const read=async()=>{
        if(fault==='abort')stop.abort()
        return fault==='changed'?{...program,result:'disallowed'}:program
      }
      const signal=fault==='timeout'?AbortSignal.timeout(5):stop.signal
      const attempt=()=>session.receive(connect,signal,grants,read)
      await assert.rejects(attempt(),fault)
      await assert.rejects(attempt(),fault)
      assert.equal(sent,count,fault)
    }
  })

  test('Studio · discover and share one blank app over Resonance, then adapt it independently',
    {skip:!checkout||!deps||process.platform!=='darwin',timeout:60000},async t=>{
    const root=mkdtempSync('/private/tmp/planetary-studio-')
    t.after(()=>rmSync(root,{recursive:true,force:true}))
    const stop=AbortSignal.timeout(55000)
    const peer=node(root,'peer',stop),owner=node(root,'owner',stop)
    const source=await peer('create',program)
    assert.equal(source.fingerprint,id)
    const session=personalExchange(source.fingerprint),packets=[]
    const connect=(run,signal)=>localChannel(checkout,deps)(channel=>run({...channel,send(from,packet,expires){
      packets.push({from,packet})
      return channel.send(from,packet,expires)
    }}),signal)
    const received=await session.receive(connect,stop,decisions(session,id),()=>peer('release'))
    const purpose='blank personal app v1'
    assert.deepEqual(packets,[
      {from:'owner',packet:{seek:purpose}},
      {from:'peer',packet:{offer:purpose,id}},
      {from:'peer',packet:{program}}
    ])
    assert.deepEqual(received,program)
    // The channel is closed. Review, local adoption and later changes use
    // separate owner decisions. Neither peer can send an execution request.
    assert.equal(await owner('review',received),id)
    const adopted=await owner('adopt',received)
    assert.notEqual(adopted.id,source.id)
    assert.notEqual(adopted.copy,source.copy)
    assert(await peer('remove'))
    rmSync(join(root,'peer'),{recursive:true})
    assert.equal(await owner('adapt'),adopted.id)
    t.diagnostic(JSON.stringify({packets:packets.length,bytes:Buffer.byteLength(JSON.stringify(packets[2].packet)),inferenceCalls:0}))
  })
}
