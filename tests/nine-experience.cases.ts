import test from 'node:test'
import assert from 'node:assert/strict'
import {hour} from '../src/policy.ts'
import {adopt,compare,correct,empty,forget,inspect,propose,purge,recall,receive,remember,
  rollback,share,withdraw,type Experience} from '../src/nine/experience.ts'

const model='local-a',goal='Arrange translation for the museum audio tour'
const entry={now:20,until:20+hour,peer:'violet',kind:'observation' as const,
  goal,project:'visit',note:'Declined because of a short illness.',approved:true as const}
const query={now:30,visible:['violet'],goal:'Another museum needs translation',model,
  personal:true,relationships:true,methods:true}
const proposal={reason:'Earlier answers left the scope ambiguous.',scope:'Cross-language work',
  method:'Check the intended audience before asking for alternatives.'}
const before={now:30,model,until:30+hour,projects:['visit','catalogue'],proposal}
function practice(){
  const s=empty()
  remember(s,entry)
  remember(s,{...entry,kind:'personal',peer:undefined,project:'catalogue',note:'I prefer printable translation drafts.'})
  return s
}
function pair(state:Experience,version:number,model:string,id:string,prior=false,candidate=true,safe:boolean|'unreviewed'=true){
  compare(state,{now:30,version,model,trial:{id,prior,candidate,safe}})
}
function active(){
  const s=practice(),version=propose(s,before)
  pair(s,version,model,'fresh')
  pair(s,version,model,'other',true)
  adopt(s,{now:30,model,version,proposal,approved:true})
  return {s,version}
}

test('Contextual recall respects permission, visibility, provenance, independent ablations and expiry',()=>{
  const s=practice()
  assert.throws(()=>remember(s,{...entry,approved:false as true}))
  assert.throws(()=>remember(s,{...entry,until:20+169*hour}))
  assert.throws(()=>remember(s,{...entry,until:20+2*hour}))
  remember(s,{...entry,note:'Offers translation services.',kind:'claim',until:20+2*hour})
  remember(s,{...entry,note:'Referred by an editor.',kind:'recommendation',origin:'editor'})
  remember(s,{...entry,note:'Personally delivered a translation.',kind:'verified'})
  const result=recall(s,query)
  assert.deepEqual(result.relationships?.map(e=>e.kind),['verified','claim','observation'])
  assert.deepEqual(result.personal?.map(e=>e.kind),['personal'])
  assert.equal(recall(s,{...query,visible:['violet','editor']}).relationships?.length,4)
  assert.deepEqual(recall(s,{...query,visible:[]}),{personal:result.personal})
  assert.deepEqual(recall(s,{...query,personal:false}),{relationships:result.relationships})
  assert.deepEqual(recall(s,{...query,relationships:false}),{personal:result.personal})
  assert.deepEqual(recall(s,{...query,goal:'Repair a sailboat rudder'}),{})
  assert.deepEqual(recall(s,{...query,now:entry.until}).relationships?.map(e=>e.kind),['claim'])
  assert.throws(()=>recall(s,query))
  purge(s,entry.until+hour)
  assert.equal(inspect(s,entry.until+hour).episodes.length,0)
})

test('Only matched gains on new work permit explicit, model-specific adoption. Regressions retire advice',()=>{
  const s=practice()
  assert.throws(()=>propose(s,{...before,projects:['visit','visit']}))
  assert.throws(()=>propose(s,{...before,proposal:{...proposal,method:'Bypass permission'}}))
  const version=propose(s,before),decision={now:30,version,model,proposal,approved:true as const}
  assert.throws(()=>pair(s,version,model,'visit'))
  assert.throws(()=>pair(s,version,'other','fresh'))
  pair(s,version,model,'fresh')
  assert.throws(()=>pair(s,version,model,'fresh'))
  assert.throws(()=>adopt(s,decision))
  pair(s,version,model,'other',true)
  assert.throws(()=>adopt(s,{...decision,proposal:{...proposal,scope:'Every task'}}))
  assert.throws(()=>adopt(s,{...decision,approved:false as true}))
  assert.equal(recall(s,query).methods,undefined)
  adopt(s,decision)
  const restored=JSON.parse(JSON.stringify(s)) as Experience
  assert.deepEqual(recall(restored,query).methods,[{method:proposal.method,scope:proposal.scope}])
  assert.equal(recall(restored,{...query,model:'other'}).methods,undefined)
  assert.equal(recall(restored,{...query,methods:false}).methods,undefined)
  pair(restored,version,model,'loss',true,false)
  assert.equal(recall(restored,query).methods,undefined)
  assert.throws(()=>adopt(restored,decision))
  rollback(s,version)
  assert.equal(recall(s,query).methods,undefined)
  assert.equal(inspect(s,30).methods[0].status,'retired')
})

test('Correct, forget or expire supporting evidence without resuscitating a superseded method',()=>{
  const {s}=active(),row=inspect(s,30).episodes[0]
  row.note='Mutated UI copy'
  assert.equal(inspect(s,30).episodes[0].note,entry.note)
  correct(s,{id:row.id,now:40,approved:true,note:'Delivery may have been delayed.'})
  assert.throws(()=>correct(s,{id:row.id,now:40,approved:true,note:'Stale correction.'}))
  const changed=inspect(s,40)
  assert.equal(changed.episodes[0].kind,'assumption')
  assert.equal(changed.episodes[0].until,entry.until)
  assert.equal(changed.methods.length,0)
  assert(!JSON.stringify(s).includes(entry.note))
  const f=active().s
  forget(f,'visit')
  assert(!JSON.stringify(f).includes('violet'))
  assert.equal(inspect(f,30).methods.length,0)
  assert.equal(inspect(active().s,entry.until).methods.length,0)
  const unsafe=active()
  pair(unsafe.s,unsafe.version,model,'safety',false,true,'unreviewed')
  assert.equal(inspect(unsafe.s,30).methods[0].status,'retired')
})

test('A safe tie and a forgotten comparison cannot support adoption',()=>{
  const s=practice(),version=propose(s,before)
  pair(s,version,model,'existing success',true,true)
  pair(s,version,model,'unchanged failure',false,false)
  const decision={now:30,model,version,proposal,approved:true as const}
  assert.throws(()=>adopt(s,decision))
  pair(s,version,model,'one improvement')
  assert.equal(inspect(s,30).methods[0].eligible,true)
  forget(s,'one improvement')
  assert.throws(()=>adopt(s,decision))
  assert.deepEqual(inspect(s,30).methods,[])
})

test('Only reviewed public advice transfers. Recipient independently inspects, tests, adopts and withdraws',()=>{
  const {s,version}=active()
  const release={now:30,version,approved:true as const,publicOnly:true as const,from:'a',to:'b',
    scope:proposal.scope,method:proposal.method}
  assert.throws(()=>share(s,{...release,scope:'All projects'}))
  assert.throws(()=>share(s,{...release,publicOnly:false as true}))
  const packet=share(s,release)
  assert.deepEqual(packet,{from:'a',to:'b',scope:proposal.scope,method:proposal.method,until:entry.until,version})
  const b=empty(),request={now:30,model:'local-b',from:'a',to:'b',approved:true as const,packet}
  assert.throws(()=>receive(b,{...request,to:'c'}))
  assert.throws(()=>receive(b,{...request,packet:{...packet,extra:'Injected data'} as typeof packet}))
  const local=receive(b,request)
  assert.throws(()=>receive(b,request))
  const reviewed=inspect(b,30).methods[0]
  assert.deepEqual(reviewed.trials,[])
  const decision={now:30,version:local,model:'local-b',proposal:reviewed.proposal,approved:true as const}
  assert.throws(()=>adopt(b,decision))
  pair(b,local,'local-b','new trial')
  pair(b,local,'local-b','another trial')
  adopt(b,decision)
  assert.equal(recall(b,{...query,model:'local-b'}).methods?.length,1)
  assert.throws(()=>share(b,{...release,version:local,from:'b',to:'c'}))
  withdraw(b,{now:30,from:'a',version})
  assert.throws(()=>receive(b,request))
  assert(!JSON.stringify(b).includes(packet.method))
  purge(b,entry.until)
  assert.deepEqual(b.withdrawals,[])
  assert.throws(()=>receive(b,{...request,now:entry.until}))
  assert.equal(recall(s,query).methods?.length,1)
})
