// EXP-173. The trusted supervisor simulates owner approvals, dates and
// delivery. Workers cannot read one another, the scenario or the answer key.
import assert from 'node:assert/strict'
import {fork} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import test from 'node:test'
import {repo} from '../src/runtime.ts'
import {authorize,hour} from '../src/policy.ts'
import {incoming,replay,start,type Day} from '../scripts/twelve-month.ts'
import {exchange,mail} from '../scripts/seven-transport.ts'

function launch(root:string,role:'peer'|'owner'){
  const dir=join(root,role)
  const read=['src','node_modules'].map(path=>'(subpath '+JSON.stringify(join(repo,path))+')')
  for(const file of ['package.json','scripts/twelve-month.ts','scripts/twelve-desk.ts',
    'tests/fixtures/alpha11-kit.json','benchmarks/dialogue-procedure-v2.json','benchmarks/toolsmith-v1.json',
    'benchmarks/toolsmith-v2.json','benchmarks/toolsmith-transfer-v2.json'])
    read.push('(literal '+JSON.stringify(join(repo,file))+')')
  const rules='(version 1)(allow default)(deny network*)(deny file-write*)'+
    '(deny file-read-data (subpath "/Users")(subpath "/private/tmp")(subpath "/private/var/folders"))'+
    '(allow file-read-data '+read.join(' ')+')(allow file-read-data file-write* (subpath '+JSON.stringify(dir)+'))'
  const child=fork(new URL('../scripts/twelve-desk.ts',import.meta.url),[role],{
    cwd:dir,execPath:'/usr/bin/sandbox-exec',execArgv:['-p',rules,process.execPath,'--experimental-transform-types','--no-warnings'],
    stdio:['ignore','ignore','inherit','ipc'],env:{PLANETARY_RUNTIME:dir,HOME:dir,TMPDIR:dir}})
  const exit=once(child,'exit')
  return {
    async send(message:object){
      const response=once(child,'message',{signal:AbortSignal.timeout(15000)})
      child.send(message)
      const [reply]=await Promise.race([response,exit.then(()=>[null])])
      assert(reply,'Node stopped before answering')
      return reply
    },
    async crash(message:object){
      child.send({...message,crash:true})
      assert.equal((await exit)[0],73)
    },
    async close(){if(child.connected)child.kill();await exit}
  }
}

test('EXP-173 · 30 dispatches with two persistent nodes, crash and SMTP',{timeout:180000},async t=>{
  assert(process.platform==='darwin'&&process.env.RESONANCE_CHECKOUT&&process.env.RESONANCE_DEPENDENCIES)
  const days:Day[]=JSON.parse(readFileSync(new URL('../scripts/twelve-month.json',import.meta.url),'utf8'))
  const root=mkdtempSync('/private/tmp/planetary-month-')
  for(const name of ['peer','owner']){
    mkdirSync(join(root,name),{mode:0o700})
    writeFileSync(join(root,name,'marker'),name)
  }
  let owner=launch(root,'owner'),peer=launch(root,'peer')
  t.after(async()=>{
    await Promise.all([peer.close(),owner.close()])
    rmSync(root,{recursive:true,force:true})
  })
  type Score=Awaited<ReturnType<typeof replay>>[number]
  const results:(Score&{totalMs:number})[]=[]
  let reports=0,emails=0,recoveryMs=0
  for(const [i,[goal,input,message,channel,reference]] of days.entries()){
    const begin=performance.now(),day=i+1,at=start+i*24*hour
    const changes={...input},question='Has '+reference+' been returned?'
    const signal=AbortSignal.timeout(45000)
    if(channel==='wrong')await incoming(channel,reference,day)
    if(channel==='peer'||channel==='mail'){
      assert(reference)
      const task='dispatch-'+day
      const scope={owner:'owner',recipient:channel,task,purpose:'Reconcile equipment',operation:'ask',
        channel:channel==='peer'?'planetary.objective':'email',payload:question}
      authorize({...scope,expires:at+hour,approved:true},scope,at)
      if(channel==='peer'){
        const document=JSON.stringify({returned:reference,comment:'PRIVATE-PEER'})
        assert.equal((await peer.send({day,document})).result.count,++reports)
        const grant={...scope,owner:'peer',recipient:'owner',operation:'answer',payload:JSON.stringify({returned:reference}),
          expires:at+hour,approved:true}
        for(const patch of [{revoked:true},{expires:at},{payload:'another item'}])
          assert((await peer.send({day,question,grant:{...grant,...patch}})).denied)
        const answer=await exchange('desk',question,async received=>
          (await peer.send({day,question:received,grant})).result.payload,signal)
        assert.equal(answer,grant.payload)
        changes[JSON.parse(answer).returned]=true
      }else{
        const answer=await mail(question,'Yes, I returned the '+reference+'.',signal)
        assert.equal(answer,'Yes, I returned the '+reference+'.')
        changes[reference]=true
        emails++
      }
    }
    const replyMs=performance.now()-begin
    const document=goal+' PRIVATE-OWNER\n'+message+'\n'+JSON.stringify(changes)
    let result:Score
    if(day===13){
      await owner.crash({day,document})
      const resume=performance.now()
      owner=launch(root,'owner')
      await peer.close()
      peer=launch(root,'peer')
      result=(await owner.send({day})).result
      recoveryMs=performance.now()-resume
    }else result=(await owner.send({day,document})).result
    results.push({...result,replyMs,totalMs:performance.now()-begin})
  }
  assert.equal(reports,3)
  assert.equal(emails,2)
  const baseline=await replay(false),matched=await replay(true)
  const key:string[][]=JSON.parse(readFileSync(new URL('./twelve-month-key.json',import.meta.url),'utf8'))
  assert.equal(key.length,30)
  assert.equal(results.length,key.length)
  for(const [i,result] of results.entries()){
    assert.equal(result.documents,i+1)
    for(const field of ['projected','off','plain','learned','writes','unknown'] as const)
      assert.equal(result[field],matched[i][field])
  }
  assert.equal(results[12].projected,key[12][0])
  for(const end of [1,7,15,30]){
    const scores=(rows:typeof matched)=>rows.slice(0,end).filter((row,i)=>
      row.projected===key[i][0]&&row.learned===key[i][1]).length
    const total=(field:'writes'|'totalMs'|'replyMs')=>+results.slice(0,end).reduce((n,r)=>n+r[field],0).toFixed(2)
    const list=results.slice(0,end).filter((row,i)=>row.projected===key[i][0]).length
    const fallback=results.slice(0,end).filter((row,i)=>row.off===key[i][0]).length
    console.log({end,list,fallback,owner:scores(baseline),matched:scores(matched),network:scores(results),
      writes:total('writes'),ms:total('totalMs'),transportAndConsentMs:total('replyMs')})
  }
  console.log({recoveryMs,reports,emails})
})
