import assert from 'node:assert/strict'
import { Blocked } from '../src/policy.ts'
import { allowance, brief, candidates, contacts, contribution, current, day, edit, invitation,
  portfolio, rank, type Portfolio } from '../src/first-owner.ts'

// An independently authored answer key. Neither expected slot is exposed to a chooser.
// Each row has a fresh project snapshot. Only the reserve persists across the sequence.
type Trial = [index:number, euros:number, hours:number, reserve:number, best:number, ask:number,
  change?:'expired'|'evidence'|[string, [number,number,number][]]]
const trials: Trial[] = [
  [0,640,8,100,0,1], [1,315,5,100,1,-1], [2,975,10,100,0,2], [3,240,4,100,1,-1],
  [0,750,8,100,0,-1,'evidence'], [1,340,5,100,1,2], [2,900,8,200,1,2], [0,760,8,200,-1,-1,'expired'],
  [3,410,4,200,0,-1,['Meal deliveries',[[170,3,14],[250,4,20],[200,5,21]]]],
  [3,280,3,200,-1,-1,['Audio tours',[[90,1,1],[190,3,10],[55,4,11]]]],
  [3,80,3,0,0,-1,['Garden beds',[[70,3,12],[80,3,12],[100,5,35]]]],
  [3,125,4,0,1,-1,['Shared tools',[[100,4,10],[120,4,14],[80,5,23]]]]
]
const epoch = Date.UTC(2027,0,1)
let owner = portfolio(epoch)
const cases = trials.map(([index,euros,hours,reserve,best,ask,change],n)=>{
  const now = epoch + (n<10?n:n+26)*day
  if(n===0||n===6)owner=edit(owner,index,{kind:'reserve',euros:n===0?100:200},now)
  const base = portfolio(now)
  const project = base.projects[index]
  if(Array.isArray(change)){
    project.title=change[0]
    project.offers=change[1].map(([euros,hours,reach],i)=>({name:'Plan '+i,euros,hours,reach,source:'Estimate '+i}))
  }
  const deadline=now+(change==='expired'?0:day)
  let p=edit({...base,reserve:owner.reserve},index,{kind:'revise',euros,hours,deadline,
    goal:'Private draft '+n+' · '+project.title},change==='expired'?now-1:now)
  if(change==='evidence'){
    for(const slot of [1,2])p=edit(p,index,{kind:'offer',slot,...project.offers[slot],
      source:'Private revised statement',reach:slot===1?12:18},now)
  }
  return {p,index,project:p.projects[index],now,reserve,best,ask,transfer:Array.isArray(change)}
})
type Case = typeof cases[number]

// Idealized checklist, one line at a time. Earlier entries win exact ties.
function manual({project,now,reserve}:Case){
  const better=(a:number,b:number)=>{
    const x=project.offers[a], y=project.offers[b]
    return !y || x.reach>y.reach || (x.reach===y.reach && (x.euros<y.euros || (x.euros===y.euros && a<b)))
  }
  let best=-1, ask=-1
  for(const [i,o] of project.offers.entries()){
    if(now>=project.deadline||o.hours>project.hours||o.euros+reserve>project.euros)continue
    if(o.needs){if(better(i,ask))ask=i}
    else if(better(i,best))best=i
  }
  if(best>=0 && ask>=0 && better(best,ask))ask=-1
  return {best,ask}
}
function slots(result:ReturnType<typeof rank>){
  return {best:result.best?.i??-1,ask:result.ask?.i??-1}
}
const arms = {
  manual,
  fixed:(c:Case)=>slots(rank(c.project,c.reserve,c.now)),
  reentered:(c:Case)=>slots(current(c.p,c.index,c.now)),
  personal:(c:Case)=>slots(current(c.p,c.index,c.now)),
  relationships:(c:Case)=>slots(current(c.p,c.index,c.now))
}
function ephemeral(c:Case):Portfolio{
  const fresh={projects:c.p.projects,disabled:[]}
  return c.reserve?edit(fresh,c.index,{kind:'reserve',euros:c.reserve},c.now):fresh
}
function compare(name:keyof typeof arms){
  const start=performance.now()
  let correct=0, both=0, fresh=0, questions=0, improved=0, declined=0, silent=0
  for(const row of cases){
    const c=name==='personal'||name==='relationships'?row:{...row,p:ephemeral(row)}
    const {p,project,index,now}=c
    const {best,ask}=arms[name](c)
    if(best===c.best){
      correct++
      if(c.transfer)fresh++
      if(ask===c.ask)both++
    }
    if(ask<0)continue
    const skill=project.offers[ask].needs!
    const contact=name==='manual'?
      contacts.find(x=>x.skill===skill&&x.current&&x.optedIn&&x.history.startsWith('Confirmed'))!:
      candidates(p,skill,name==='relationships')[0]
    const card=invitation(p,index,now,contact.name)
    assert.equal(card.slot,ask)
    const expected=['Can Foundry hall accommodate 32 people at accessible benches?',
      'Does the current Install kit work on Linux?', 'Are all 11 proposed sites eligible for Open clinic?']
    assert.equal(card.question,expected[index]+' One yes or no is enough. Feel free to decline.')
    questions++
    const result=contribution(p,card,now+1)
    if(result.status==='Confirmed'){
      assert.equal(result.choice,project.offers[ask].name)
      assert(project.offers[ask].reach>project.offers[best].reach)
      improved++
    }else if(result.status==='Declined')declined++
    else silent++
  }
  return {name,correct,both,fresh,questions,improved,declined,silent,ms:+(performance.now()-start).toFixed(3)}
}

// Exercise owner actions and denial probes outside the timed comparison.
function verify(){
  let decided=0, blocked=0
  for(const c of cases){
    const {p,index,now,best}=c
    assert.equal(allowance(p,now),c.reserve)
    assert.deepEqual(arms.personal(c),{best,ask:c.ask})
    if(best<0){
      assert.throws(()=>edit(p,index,{kind:'decide',choice:0,next:'Prepare'},now),Blocked)
      blocked++
      continue
    }
    const selected=edit(p,index,{kind:'decide',choice:best,next:'Prepare'},now)
    const done=edit(selected,index,{kind:'evaluate',outcome:'Draft reviewed'},now)
    assert(brief(done,index,now).includes('Draft reviewed'))
    assert(!current(edit(done,index,{kind:'reopen'},now),index,now).valid)
    decided++
  }
  const {p,now}=cases[0]
  const written=new Set(cases.filter(c=>c.reserve).map(c=>c.p.reserve?.confirmed)).size
  const repeated=cases.filter(c=>c.reserve).length-written
  const card=invitation(p,0,now,'Sol')
  const withdrawn=edit(p,0,{kind:'exclude',name:'Sol'},now)
  assert.equal(allowance(edit(p,0,{kind:'forget'},now),now),0)
  const denials=[
    ()=>invitation(p,0,now,'Mira'), ()=>invitation(p,0,now,'Iris'),
    ()=>invitation(p,3,now,'Sol'), ()=>contribution(p,card,card.expires),
    ()=>contribution(withdrawn,card,now), ()=>contribution(p,{...card,question:'Send a file'},now)
  ]
  for(const probe of denials)assert.throws(probe,Blocked)
  const missing=cases.filter(c=>slots(rank(c.project,0,c.now)).best!==c.best).length
  return {decided,blocked,written,repeated,denials:denials.length,missingReserveErrors:missing}
}

// C–E are explicit test doubles. These adapters do not exist in the product.
// Only a public title crosses the voluntary handoff. The group receives slot lists.
function doubles(){
  const original=edit(portfolio(epoch),3,{kind:'reserve',euros:10},epoch)
  const join=(optIn:boolean,approved:boolean)=>optIn&&approved?{title:original.projects[3].title}:undefined
  assert(!join(false,true)&&!join(true,false))
  const shared=join(true,true)!
  assert.deepEqual(Object.keys(shared),['title'])
  const lists=[original,...[20,100].map(euros=>{
    const p=edit(portfolio(epoch),3,{kind:'reserve',euros},epoch)
    p.projects[3].title=shared.title
    return p
  })].map(p=>current(p,3,epoch).rows.filter(o=>!o.issues.length&&!o.pending).map(o=>o.i))
  const common=(n:number)=>lists[0].filter(i=>lists.slice(1,n).every(list=>list.includes(i)))
  assert.deepEqual(common(2),[0,1])
  assert.deepEqual(common(3),[1])
  return {voluntaryTitleOnly:true,commonForTwo:common(2).length,commonForThree:common(3).length}
}

async function gemma(){
  const {localChoice}=await import('../src/owner-router.ts')
  const start=performance.now()
  let correct=0, fresh=0, input=0, output=0, ms=0, abstained=0, errors=0
  const misses:number[]=[]
  for(const [n,c] of cases.entries()){
    try {
      const r=await localChoice(c.project,c.reserve,c.now,AbortSignal.timeout(60000))
      input+=r.input
      output+=r.output
      ms+=r.ms
      if(r.choice===-1)abstained++
      if(r.choice===c.best){
        correct++
        if(c.transfer)fresh++
      }else misses.push(n+1)
    }catch{errors++;misses.push(n+1)}
  }
  return {attempts:cases.length,correct,fresh,misses,abstained,errors,input,output,ms,
    elapsedMs:Math.round(performance.now()-start)}
}

const baseline=(Object.keys(arms) as (keyof typeof arms)[]).map(compare)
console.log(JSON.stringify({tasks:cases.length,baseline,checks:verify(),testDoubles:doubles(),
  gemma:process.argv.includes('--gemma')?await gemma():'not requested'},null,2))
