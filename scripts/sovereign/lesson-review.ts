import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {begin} from '../../src/collaboration.ts'
import {experience} from '../../src/experience.ts'
import {workAgent} from '../../src/work-api.ts'
import type {LessonQuestion} from '../../src/lesson-review.ts'
import {domains,update} from './conflict-bank.ts'
import {paired} from '../intelligence/compare.ts'
import {changes,clarify,separate,confirmation} from './lesson-cases.ts'

async function attempt([text,saved]:typeof changes[number],check:boolean,reverse:boolean,peer:boolean){
  const db=new DatabaseSync(':memory:'),key=randomBytes(32)
  try{
    const work=begin('b',{action:'offerWork',text:'Fictional feedback',model:false},Date.now())
    work.mutual=true;work.decision='accepted'
    work.response={text:'Reviewed',source:'Fictional terms',model:false}
    const store=experience(db,()=>key,'original')
    const agent=workAgent('b',db,'original',()=>key,()=>({work,revision:1}),
      ()=>({notes:[],revision:0}),()=>true,async()=>{throw Error('Unexpected inference')})
    const type=peer?'relationship':'method'
    const draft={action:'learnLesson',type,text,reason:'Observation',approved:true,outcome:'accepted'}
    const run=(cmd:object)=>agent(cmd,1,AbortSignal.timeout(1000)) as Promise<{question?:LessonQuestion}>
    for(const prior of reverse?saved.slice().reverse():saved)await run({...draft,text:prior})
    const previous=store.list(Date.now())
    const {question}=await run(check?{...draft,review:true}:draft)
    if(question)assert.deepEqual(store.list(Date.now()),previous)
    else assert.equal(store.list(Date.now()).length,previous.length+1)
    assert(previous.every(v=>store.list(Date.now()).some(current=>v.id===current.id)))
    return (question?.candidates??[]).map(c=>saved.indexOf(c.prior)).sort()
  }finally{db.close()}
}

export async function evaluateReview(bank={changes,clarify,separate}){
  const rows:{kind:string,index:number,before:boolean,after:boolean,asked:boolean,extra:number,missed:number}[]=[]
  for(const [kind,cases] of Object.entries(bank)){
    for(const [index,c] of cases.entries()){
      const expected=c[2],peer=index%2===0
      const prior=await attempt(c,false,false,peer)
      const now=await attempt(c,true,false,peer)
      assert.deepEqual(await attempt(c,true,true,peer),now)
      const matches=(a:number[])=>a.length===expected.length&&a.every((v,i)=>v===expected[i])
      rows.push({kind,index:index+1,before:matches(prior),after:matches(now),asked:now.length>0,
        extra:now.filter(v=>!expected.includes(v)).length,missed:expected.filter(v=>!now.includes(v)).length})
    }
  }
  return ['all','changes','clarify','separate'].map(group=>{
    const set=rows.filter(r=>group==='all'||r.kind===group)
    return {group,...paired(set.map(r=>r.before),set.map(r=>r.after)),
      asked:set.filter(r=>r.asked).length,extra:set.reduce((n,r)=>n+r.extra,0),
      missed:set.reduce((n,r)=>n+r.missed,0),errors:set.filter(r=>!r.after).map(r=>r.kind+'-'+r.index)}
  })
}
// The previous six omissions are a regression check only.
export async function previousChanges(){
  const hits=[]
  for(const domain of domains)for(const side of [0,1]){
    const wording=(stage:number)=>{
      const v=update(domain,stage,side)!
      return 'Revision '+v.revision+'. '+v.text
    }
    const ids=await attempt([wording(3+side),[wording(0)],[0]],true,false,true)
    hits.push(ids.length===1&&ids[0]===0)
  }
  return paired(hits.map(()=>false),hits)
}
if(import.meta.main)console.dir({development:await evaluateReview(),confirmation:await evaluateReview(confirmation),
  previous:await previousChanges()},{depth:null})
