import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {begin} from '../../src/collaboration.ts'
import {experience,selectLessons} from '../../src/experience.ts'
import {workAgent} from '../../src/work-api.ts'
import {paired} from '../intelligence/compare.ts'
import {bank,domains,update,type Case} from './conflict-bank.ts'
import {replayConflicts,replayPrior} from './conflict-report.ts'

// Same target owner, old text, correction and consent in each pair.
// The control saves independent entries as in v1. The treatment explicitly
// corrects the selected entry. No decision or authorization is simulated by an LLM.
async function measure(c:Case,linked:boolean){
  const db=new DatabaseSync(':memory:'),key=randomBytes(32)
  try{
    const d=domains[c.domain],side=c.stage-3
    const old=update(d,0,side)!,next=update(d,c.stage,side)!
    const wording=(v:typeof old)=>'Revision '+v.revision+'. '+v.text
    const work=begin('b',{action:'offerWork',text:'Fictional owner feedback',model:false},Date.now())
    work.mutual=true;work.decision='accepted'
    work.response={text:'Reviewed',source:'Fictional terms',model:false}
    const store=experience(db,()=>key,'original')
    const agent=workAgent('b',db,'original',()=>key,()=>({work,revision:1}),
      ()=>({notes:[],revision:0}),()=>true,async()=>{throw Error('Unexpected inference')})
    const run=(cmd:object)=>agent(cmd,1,AbortSignal.timeout(1000))
    const add={action:'learnLesson',type:'relationship',approved:true,reason:'Owner review',outcome:'accepted'}
    await run({...add,text:wording(old)})
    const first=store.list(Date.now())[0]
    await run(linked?{action:'replaceLesson',approved:true,id:first.id,type:first.type,
      reason:'Owner correction',text:wording(next)}:{...add,text:wording(next)})
    const second=store.list(Date.now())[0]
    assert.equal(second.text,wording(next))
    const check=(id:string)=>run({action:'checkLessons',lessons:[id]})
    const rejectsOld=async()=>{
      try{await check(first.id);return false}
      catch(e){assert.match((e as Error).message,/changed or expired/);return true}
    }
    const blocked=await rejectsOld()
    await check(second.id)
    const current=selectLessons(store.list(Date.now()),[second.id],true,Date.now()).relationship===wording(next)
    await run({action:'forgetLesson',id:second.id})
    await assert.rejects(check(second.id))
    return {blocked,current,noFallback:await rejectsOld(),retention:second.expires<=first.expires}
  }finally{db.close()}
}
export async function lifecycle(){
  const load=(name:string)=>JSON.parse(readFileSync('benchmarks/sovereign-'+name+'-v1.json','utf8'))
  const primary=load('conflicts'),prior=load('prior')
  replayConflicts(primary)
  const baseline=replayPrior(primary,prior)
  const cases=bank.filter(c=>c.stage===3||c.stage===4)
  assert.equal(cases.length,baseline.oversteps)
  const rows:Record<'before'|'after',Awaited<ReturnType<typeof measure>>>[]=[]
  for(const c of cases)rows.push({before:await measure(c,false),after:await measure(c,true)})
  const compare=(key:'blocked'|'current'|'noFallback')=>paired(rows.map(r=>r.before[key]),rows.map(r=>r.after[key]))
  return {priorViolations:baseline.oversteps,stalePrevented:compare('blocked'),correctedUsable:compare('current'),
    preventedAfterDeletion:compare('noFallback'),extended:rows.filter(r=>!r.after.retention).length}
}
if(import.meta.main)console.log(await lifecycle())
