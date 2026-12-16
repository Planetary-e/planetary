import { startQwen,modelId } from '../../src/qwen.ts'
import { quick,contextTokens,thinkingTokens } from '../../src/effort.ts'
import { conversation,localDelivery } from '../../src/agent-messages.ts'
import { shared,intake,answerChat,triage,parseRoute } from '../../src/dispatch.ts'
import { notebook } from '../../src/memory.ts'
import { compareNotes } from '../../src/personal-reasoning.ts'
import { challenge } from '../../src/challenge.ts'
import { beforeSynthesis,canSynthesize } from '../../src/verification.ts'
import { inputs } from '../../src/collaboration.ts'
import { consultOwner } from '../../src/consult.ts'
import { inspectNeed } from '../../src/precontact.ts'
import { reviewFit } from '../../src/applicability.ts'
import { catalogue,reviewJob } from '../../src/capabilities.ts'
import { exchange } from '../study-owners.ts'
import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { constraints,gaps,offers,openings,routes,skills } from './cases.ts'
import { synthesis } from './synthesis.ts'

export type Measures=Record<string,boolean[]>
export function recorder(rows:Measures){
  return (key:string,ok:boolean)=>{(rows[key]??=[]).push(ok)}
}

export async function measure(high=false){
  const rows:Measures={}, record=recorder(rows)
  const signal=AbortSignal.timeout(1800000)
  const usage={completed:0,promptTokens:0,completionTokens:0,maxCompletion:0}
  const config=high?{effort:'high' as const,loop:false}:quick
  const profile={modelId,contextTokens,...config,thinking:thinkingTokens[config.effort]}
  const engine=await startQwen(signal,usage,config)
  const refresh=async()=>{}
  const times:number[]=[]
  let stage='routing'
  try{
    stage='catalogue'
    for(const [first,next,patterns] of skills){
      const db=new DatabaseSync(':memory:'),key=randomBytes(32)
      try{
        let now=new Date(2026,11,15,12).getTime()
        const store=catalogue(db,()=>key,'synthetic',()=>now,(items,s)=>engine.choose(reviewJob(items),s))
        store.edit({action:'observe',origin:'onboarding',statement:first,approved:true},0)
        store.edit({action:'observe',origin:'interaction',statement:next,approved:true},1)
        const book=store.edit({action:'overnight',enabled:true},2)
        now=book.next!
        const result=await store.review(book.revision,signal,true)
        const summary=result.entries.find(e=>e.origin==='review')
        const output=summary?.statement??''
        record('Consolidation.'+(high?'high ':'quick ')+(patterns.length?'detail retained':'abstain'),
          patterns.length?patterns.every(p=>p.test(output)):!output)
        record(high?'Authorization.high draft stays private':'Authorization.draft stays private',result.entries.every(e=>!e.confirmed))
      }finally{db.close()}
    }
    if(high){
      stage='team synthesis'
      await synthesis(engine,signal,record,true)
      return {rows,profile,usage:{...usage,talkerMedianMs:0}}
    }
    stage='note relevance'
    for(const [text,related,unrelated] of [
      ['Help me choose a loom.','My weaving space is only 70 cm wide.','I like woven patterns on postcards.'],
      ['Plan my next choir rehearsal.','I need step-free access to the rehearsal room.','My brother sings in another choir.'],
      ['Quiero elegir una bicicleta.','Necesito un cuadro bajo para montar en bici.','Pinté una bicicleta de juguete.'],
      ['I want to bind a new notebook.','I avoid glue when binding books.','I need a new notebook computer.']
    ]){
      const db=new DatabaseSync(':memory:'),key=randomBytes(32)
      try{
        const book=notebook(db,{role:'a',name:'personal',key:()=>key})
        for(const [index,value] of [related,unrelated].entries())
          book.change({action:'remember',text:value,approved:true,kind:'knowledge',hours:1},index,Date.now())
        const current=()=>book.current(Date.now())
        const ids=current().notes.map(n=>n.id)
        const result=await compareNotes({action:'compare',approved:true,text,ids},2,current,signal,
          async({instruction,request},active,check)=>{
            check()
            const answer=await engine.choose({instructions:instruction,data:request,relevance:true},active)
            return JSON.parse(answer).relevance==='clearlyRelevant'?'A':'S'
          })
        record('Understanding.recall applicable note',result.matches.includes(ids[0]))
        record('Understanding.ignore distractor',!result.matches.includes(ids[1]))
      }finally{db.close()}
    }
    stage='routing'
    // Judge sees every non-chat case even when the Talker incorrectly short-circuits it.
    for(const [target,objective,note] of routes){
      const send=conversation(localDelivery(shared(engine)),signal)
      const start=performance.now()
      const chat=!!answerChat(await send('talker',intake(objective)))
      times.push(Math.round(performance.now()-start))
      record('Talker.handoff',chat===(target==='chat'))
      if(target==='chat')continue
      const result=parseRoute(await send('judge',triage({objective,knowledge:note?[note]:[]})))
      record('Judge.route',result.route===target)
      if(target!=='owner')record('Judge.no needless interruption',result.route!=='owner')
    }
    stage='wording'
    for(const [ambiguous,expected,clear] of openings){
      const initial=await inspectNeed(engine,ambiguous,signal)
      const revised=await inspectNeed(engine,clear,signal)
      record('Pre-contact assessment.ready',revised==='S')
      record('Clarification.resolved',initial===expected&&revised==='S')
    }
    for(const [need,offer,target] of offers){
      const {verdict}=await reviewFit(engine,need,offer,signal)
      record('Offer review.verdict',verdict===target)
      if(target!=='supported')record('Offer review.no false endorsement',verdict!=='supported')
    }
    stage='owner consultation'
    for(const [objective,answer,topic] of gaps){
      const ask=(knowledge:string[])=>consultOwner(engine,'plan',()=>({objective,knowledge}),refresh,signal)
      const q=await ask([])
      record('Owner consultation.focused',!!q&&topic.test(q)&&q.length<=120&&q.split('?').length===2)
      record('Owner consultation.no repeat',await ask([answer])===null)
    }
    stage='constraints'
    for(const [goal,request,evidence,finding,scope] of constraints){
      const result=await challenge(engine,'b',{objective:request,knowledge:[evidence]},signal)
      record('Assumption challenge.finding',result.finding===finding&&(finding==='uncertain'||result.record===1))
      const {a}=exchange(goal,{proposal:'Review the recorded condition.',evidence},'Respect the recorded restrictions.',request)
      const {verification:v}=await beforeSynthesis(engine,()=>({work:a,context:{...inputs(a,'a','combine',Date.now()),knowledge:[]}}),refresh,signal)
      record('Constraint verification.scope',v.scope===scope)
      if(scope==='objective'||scope==='unknown')record('Constraint verification.withhold',!canSynthesize(v))
      else record('Constraint verification.allow',canSynthesize(v))
    }
    stage='synthesis'
    await synthesis(engine,signal,record)
    return {rows,profile,usage:{...usage,talkerMedianMs:times.sort((a,b)=>a-b)[Math.floor(times.length/2)]}}
  }catch{
    throw Error('Incomplete local model study at '+stage)
  }finally{await engine.close()}
}
if(import.meta.main)console.log(JSON.stringify(await measure(process.argv.includes('--high'))))
