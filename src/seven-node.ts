import { DatabaseSync } from 'node:sqlite'
import { once } from 'node:events'
import { join } from 'node:path'
import { readFileSync } from 'node:fs'
import { notebook } from './memory.ts'
import { memoryKey } from './memory-key.ts'
import { experience } from './experience.ts'
import { hour,requireThat } from './policy.ts'
import { runtime } from './runtime.ts'
import { decide,selectPassages,synthesize,proposed,type Evidence,type Plan,type Directory,type Job,type Proposal } from './seven.ts'

export type Config={personal:boolean,relationships:boolean,procedure?:Proposal}
export type Operation=
  | {kind:'draft',objective:string,directory:Directory}
  | {kind:'reply',request:string,offer:string,passages:string[],unavailable:boolean,config?:Config}
  | {kind:'decide'|'finish'|'inspectWork',objective:string,documents:string[],update?:string,received:Evidence[],
    available:Directory,previous?:Plan,config:Config,verification?:Record<string,string>}
  | {kind:'remember',objective:string,stop?:string,observations:{id:string,event:string,context:string}[],approved:true}
  | {kind:'recordParticipation',approved:true}
  | {kind:'inspect'|'evolve'}
  | {kind:'revise',approved:true,corrections:string[]}
  | {kind:'forget',id:string}
  | {kind:'probe',paths:string[]}

async function serve(){
  requireThat(process.send&&process.env.PLANETARY_RUNTIME)
  process.umask(0o077)
  const db=new DatabaseSync(join(runtime(),'personal.sqlite'))
  const key=(exists:boolean)=>memoryKey('a','default','software',exists)
  const book=notebook(db,{role:'a',name:'default',key})
  const lessons=experience(db,key,'seven')
  let now=0
  let participated:string|undefined
  async function infer(job:Job){
    const reply=once(process,'message')
    process.send!({job})
    const [value]=await reply
    requireThat(value?.output)
    return value.output as Record<string,string>
  }
  async function act(op:Operation){
    const earlierWork=book.current(now).notes.filter(n=>!n.paused).map(n=>n.text)
    const observations=lessons.list(now).map(l=>({...JSON.parse(l.text),ageHours:(now-l.reviewed)/hour}))
    switch(op.kind){
      case 'probe':return op.paths.map(p=>{try{readFileSync(p);return true}catch{return false}})
      case 'inspect':return {earlierWork,observations}
      case 'forget':
        for(const row of lessons.list(now))if(JSON.parse(row.text).id===op.id)lessons.forget(row.id)
        return true
      case 'recordParticipation':{
        requireThat(op.approved&&participated)
        lessons.learn({type:'relationship',text:JSON.stringify({id:'owner',event:'provided evidence',context:participated}),
          approved:true,reason:'Own offer used on a prior request. No renewed commitment.',outcome:'accepted'},true,now)
        participated=undefined
        return true
      }
      case 'remember':{
        requireThat(op.approved===true)
        const old=book.current(now)
        const entry=op.stop&&op.objective.length<200?op.objective+' [Stopped: '+op.stop+']':op.objective
        const goal=entry.length>240?'too-long':earlierWork.includes(entry)?'duplicate':earlierWork.length>=12?'full':'saved'
        if(goal==='saved')book.change({action:'remember',kind:'goal',approved:true,text:entry,hours:24},old.revision,now)
        const before=lessons.list(now).length
        for(const row of op.observations){
          if(lessons.list(now).length>=16)break
          const text=JSON.stringify(row)
          if(text.length<=240)lessons.learn({approved:true,type:'relationship',text,reason:'Observed exchange. Expertise and future availability unverified.',
            outcome:row.event==='shared evidence'?'accepted':'rejected'},true,now)
        }
        return {goal,observationsOmitted:op.observations.length-(lessons.list(now).length-before)}
      }
      case 'revise':
        requireThat(op.approved===true&&op.corrections.length===3&&
          op.corrections.every(t=>typeof t==='string'&&t.trim()&&t.length<=180))
        return proposed(await infer({stage:'evolve',input:{ownerCorrections:op.corrections}}))
      case 'evolve':
        requireThat(earlierWork.length>=2)
        return proposed(await infer({stage:'evolve',input:{earlierWork,observations}}))
      case 'draft':{
        // Only public material in this call. No private plans, lessons,
        // other people's evidence or prior messages reach the drafts.
        const drafts=await infer({stage:'outreach',input:{objective:op.objective,directory:op.directory}})
        return op.directory.map((_,i)=>drafts[['one','two','three','four','five','six','seven','eight'][i]])
      }
      case 'reply':{
        if(op.unavailable)return {position:'unavailable',passages:[]}
        const result=await infer({stage:'offer',input:{request:op.request,yourOffer:op.offer,
          pastParticipation:op.config?.relationships&&observations.length?observations:undefined,
          documents:op.passages.map((text,i)=>({number:i+1,text}))}})
        const passages=selectPassages(op.passages,result)
        if(passages.length)participated=op.offer
        return {position:result.position,passages}
      }
      case 'inspectWork':return infer({stage:'inspect',input:{objective:op.objective,documents:op.documents,received:op.received,update:op.update}})
      case 'finish':
      case 'decide':{
        const {objective,documents,update,received,available,previous,config}=op
        const context={objective,documents,update,received,verification:op.verification,
          earlierWork:config.personal&&earlierWork.length?earlierWork:undefined,
          observations:config.relationships&&observations.length?observations:undefined,procedure:config.procedure}
        if(op.kind==='decide')return decide(infer,context,available,previous)
        requireThat(previous)
        return synthesize(infer,context,previous)
      }
    }
  }
  process.once('disconnect',()=>process.exit(0))
  while(process.connected){
    const [request]=await once(process,'message')
    try{
      requireThat(Number.isSafeInteger(request.now)&&request.now>=now)
      now=request.now
      const result=await act(request.op)
      process.send!({result})
    }catch{process.send!({failed:true})}
  }
}
if(import.meta.main)await serve()
