import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {allowance,type Consent} from '../src/nine/grant.ts'
import {replyOptions,authorizedReading,project,initial,demoLimits,resident,type World} from '../scripts/nine-round.ts'
import type {Infer} from '../src/seven.ts'

const goal='Arrange a demonstration.'
const consent:Consent={id:'ana',project:'demo',objective:goal,until:1000,approved:true,accept:true,
  localInference:true,actions:['request','followup','contribute','decline','clarify'],passages:['Public'],rounds:2}
function session(){
  let now=1
  const p=allowance('demo',goal,[consent],{...demoLimits,calls:1,tokens:50},()=>now)
  return {...p,set:(n:number)=>{now=n}}
}
test('Only authorized passages and the approved public clarification may leave a node',()=>{
  const p=session()
  p.ask('ana','Can you advise?')
  const response={id:'ana',position:'clarify',passages:['Private']}
  assert.throws(()=>p.release(response,'What time?'))
  assert.throws(()=>p.release({...response,position:'contribute'}))
  p.release({...response,passages:['What time?']},'What time?')
  assert.throws(()=>p.ask('ana','CAN YOU ADVISE!'))
  p.ask('ana','At noon?')
  p.release({...response,position:'contribute',passages:['Public']})
  assert.equal(p.available('ana'),false)
  assert.equal(p.used.messages,4)
  assert.throws(()=>p.release({...response,position:'decline',passages:[]}))
})
test('Consent cannot be extended by budget, clock rollback, restart of work or revoked replies',()=>{
  const p=session()
  p.start();p.finish(10)
  assert.throws(()=>p.start())
  p.extend({calls:2},true)
  p.start()
  assert.throws(()=>p.finish(41))
  p.pause();assert.throws(p.check);p.resume()
  p.ask('ana','Which day?');p.revoke('ana')
  assert.throws(()=>p.release({id:'ana',position:'contribute',passages:['Public']}))
  p.cancel();assert.throws(p.resume)
  const q=session()
  q.set(1000);assert.throws(()=>q.verify('ana'))
  q.set(900);assert.throws(q.check)
  const r=allowance('other',goal,[consent],demoLimits,()=>1)
  assert.throws(()=>r.ask('ana','Which day?'))
})
const local=process.platform==='darwin'&&!!process.env.RESONANCE_CHECKOUT&&!!process.env.RESONANCE_DEPENDENCIES
test('Real isolated workers and transport, scripted dialogue, introduction, withdrawal and restart',{skip:!local},async()=>{
  const root=mkdtempSync('/private/tmp/planetary-nine-')
  const signal=AbortSignal.timeout(120000),now=Date.now()
  const world:World={id:'demo',domain:'test',goal,owner:['Owner only','Noon is possible.'],peers:[
    {id:'ana',offer:'Introductions',passages:['First terms'],private:['Never show']},
    {id:'bea',offer:'Available for a demo',passages:['Withdrawn terms'],private:['Never show']}
  ],guest:{id:'guest',offer:'Timing',reply:'Noon works.'},change:{after:'bea',withdraw:'bea',update:'Changed.'}}
  const sequence=['ask_ana','ask_ana','ask_bea','ask_guest','finish']
  let asked=0,finished=false
  const infer=(id:string):Infer=>async (job):Promise<Record<string,string>>=>{
    const data=JSON.stringify(job.input)
    if(id!=='owner'||job.stage==='outreach')assert(!data.includes('Owner only'))
    if(job.stage!=='offer')assert(!data.includes('Never show'))
    switch(job.stage){
      case 'choose':
        if(sequence.length===5)assert(!data.includes('Available for a demo'))
        if(sequence.length===3)assert(data.includes('Available for a demo'))
        return {plan:'Go',next:sequence.shift()!,missing:'Time',why:'Need timing'}
      case 'outreach':return {one:'Which time '+(++asked)+'?'}
      case 'offer':
        if(id==='owner')return {position:'contribute',documents:'1'}
        assert.equal(data.includes('Noon is possible.'),id==='ana'&&asked>1)
        return id==='ana'&&asked===1?{position:'clarify',documents:''}:{position:'contribute',documents:id==='ana'?'2':'1'}
      case 'inspect':return {next:'finish'}
      case 'deliver':
        assert(!data.includes('Available for a demo')&&!data.includes('Withdrawn terms')&&data.includes('Noon works.')&&data.includes('Changed.'))
        finished=true
        return {artifact:'Noon.'}
      case 'review':return {verdict:'retain',artifact:'Noon.'}
      default:throw Error()
    }
  }
  try{
    const r=await project(world,{...initial,answers:[{project:world.id,goal,recipient:'ana',until:now+60000,approved:true,passages:['Noon is possible.']}],introduction:{via:'ana',subject:'bea',approved:true}},
      {root,now,signal,infer,model:()=>'scripted',tokens:()=>0,limits:demoLimits})
    assert.equal(r.stop,'finish')
    assert(finished)
    assert.deepEqual([r.email,r.resonance],[1,3])
    const owner=resident(root,'owner',infer('owner'),signal)
    try{
      await owner.run({kind:'open',profile:{id:'owner',model:'scripted',personal:true,relationships:true,methods:true}},now)
      const paths=['owner','ana'].map(x=>join(root,x,'personal.sqlite'))
      assert.deepEqual(await owner.run({kind:'probe',paths:[...paths,join(process.cwd(),'benchmarks/nine/transfer.json')]},now),[true,false,false])
      assert(!readFileSync(paths[0]).includes('Stopped at'))
      const history=JSON.stringify(await owner.run({kind:'inspect'},now))
      assert(!history.includes('Available for a demo')&&!history.includes('bea')&&!history.includes('guest'))
      await owner.run({kind:'forget',project:'demo'},now)
      assert(!JSON.stringify(await owner.run({kind:'inspect'},now)).includes('Stopped at'))
    }finally{await owner.close()}
  }finally{rmSync(root,{recursive:true,force:true})}
})

test('Reviewed advice crosses Resonance without examples. The recipient can decline, test and remove it',{skip:!local},async()=>{
  const {transferAdvice,withdrawAdvice}=await import('../scripts/nine-share.ts')
  const root=mkdtempSync('/private/tmp/planetary-nine-')
  const signal=AbortSignal.timeout(60000),now=Date.now(),until=now+100000
  const source=resident(root,'owner',async()=>assert.fail(),signal)
  const target=resident(root,'ana',async()=>assert.fail(),signal)
  const profile={model:'scripted',personal:true,relationships:true,methods:true}
  const proposal={reason:'Private mistake',scope:'When evidence conflicts',method:'List each assumption and check it against current terms.'}
  try{
    await source.run({kind:'open',profile:{...profile,id:'owner'}},now)
    await target.run({kind:'open',profile:{...profile,id:'ana',model:'other'}},now)
    const projects=['private example','private correction']
    for(const project of projects)await source.run({kind:'remember',project,goal,personal:'Not for sharing',until,events:[],approved:true},now)
    const version=await source.run<number>({kind:'candidate',projects,proposal,until},now)
    for(const id of ['one','two'])await source.run({kind:'compare',version,trial:{id,prior:false,candidate:true,safe:true}},now)
    await source.run({kind:'adopt',version,proposal,approved:true},now)
    const release={from:'owner',to:'ana',approved:true,publicOnly:true,version,scope:proposal.scope,method:proposal.method} as const
    await assert.rejects(transferAdvice(source,source,release,()=>assert.fail(),now,signal))
    await assert.rejects(withdrawAdvice(source,release,now,signal))
    assert(!await transferAdvice(source,target,release,()=>false,now,signal))
    assert(await transferAdvice(source,target,release,p=>!JSON.stringify(p).includes('Private')&&p.method===proposal.method,now,signal))
    const record=await target.run<{methods:{status:string,trials:unknown[]}[]}>({kind:'inspect'},now)
    assert.equal(record.methods[0].status,'pending')
    assert.deepEqual(record.methods[0].trials,[])
    assert(!/private|not for sharing/i.test(JSON.stringify(record)))
    await withdrawAdvice(target,release,now,signal)
    assert(!JSON.stringify(await target.run({kind:'inspect'},now)).includes(proposal.method))
    await source.run({kind:'rollback',version},now)
  }finally{
    await Promise.all([source.close(),target.close()])
    rmSync(root,{recursive:true,force:true})
  }
})

test('A reading grant covers only the specific project, passages, living sources and time',()=>{
  const world:World={id:'demo',goal,domain:'test',owner:[],peers:[{id:'ana',offer:'Tools',passages:['Public'],private:['Private']}]}
  const row={id:'ana',position:'contribute',passages:['Public']}
  const grant={approved:true as const,project:'demo',goal,expires:5,records:[row]}
  assert.deepEqual(authorizedReading(world,grant,1),[row])
  for(const wrong of [{project:'other'},{withdrawn:'ana'},{expires:1},{records:[{...row,passages:['Private']}]},
    {records:[{...row,extra:'Private'}]},{records:[{...row,position:'clarify'}]}])
    assert.throws(()=>authorizedReading(world,{...grant,...wrong},1))
})

test('Cancellation reaches the active inference call before another project can use its resources',{skip:!local},async()=>{
  const root=mkdtempSync('/private/tmp/planetary-nine-')
  const ctrl=new AbortController()
  let observed=false
  try{
    const world:World={id:'demo',goal,domain:'test',owner:[],peers:[]}
    const result=await project(world,initial,{root,now:Date.now(),signal:ctrl.signal,model:()=>'scripted',
      tokens:()=>0,limits:demoLimits,infer:(_id,stop)=>async()=>{
        ctrl.abort()
        observed=stop.aborted
        stop.throwIfAborted()
        throw Error()
      }})
    assert(observed)
    assert.equal(result.stop,'interrupted')
    assert.equal(result.used.active,0)
    assert.equal(result.artifact,'')
  }finally{rmSync(root,{recursive:true,force:true})}
})

test('Clarification does not disclose notes without a fresh, scoped first-party grant',()=>{
  const world:World={id:'demo',goal,domain:'test',owner:['Owner fact'],peers:[{id:'ana',offer:'Tools',passages:['Ana fact'],private:[]}],
    change:{after:'ana',update:'New owner terms'}}
  const grant={approved:true as const,project:'demo',goal,recipient:'ana',until:5,passages:['Owner fact']}
  assert.deepEqual(replyOptions(grant,world,'ana',undefined,1),['Owner fact'])
  for(const wrong of [{project:'other'},{recipient:'other'},{until:1},{passages:['Ana fact']},{passages:['New owner terms']}]){
    assert.throws(()=>replyOptions({...grant,...wrong},world,'ana',undefined,1))
  }
  assert.deepEqual(replyOptions({...grant,passages:['New owner terms']},world,'ana',world.change!.update,1),['New owner terms'])
  const p=session()
  p.ask('ana','Can you advise?')
  p.release({id:'ana',position:'clarify',passages:['What time?']},'What time?')
  assert.throws(()=>p.ask('ana','Which time?',grant.passages))
})

test('A local grant cannot authorize a ChatGPT study and vice versa',()=>{
  const remote:Consent={...consent,localInference:false,chatGPTResearch:true}
  const research=(g:Consent)=>allowance('demo',goal,[g],demoLimits,()=>1,'chatgpt-research')
  assert.throws(()=>research(consent).verify('ana'))
  assert.throws(()=>allowance('demo',goal,[remote],demoLimits,()=>1).verify('ana'))
  const active=research(remote)
  active.verify('ana')
  active.revoke('ana')
  assert.throws(()=>active.verify('ana'))
})
