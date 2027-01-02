import {computer} from './desktop.ts'
import {libraryQuestion,reportMatch} from '../src/tools/skill-query.ts'
import {useEffect,useState} from 'react'
import {matchRoutine,matchRange} from '../src/tools/repeat.ts'
import type {SoftwareBook} from '../src/eight/software.ts'
import type {NodeSession} from './mac-agent.tsx'

export type Choices={project:string,token:string,software:SoftwareBook}
export function localChoice(choices:Choices|undefined,project:string,text:string){
  if(!choices||choices.project!==project||!text.trim())return
  if(libraryQuestion(text))return {tool:{id:'library',program:{name:'Tools & apps'},until:Date.now()+60000,reportUntil:undefined},
    token:choices.token,project,kind:'libraryAnswer'}
  const book=choices.software
  const tools=[book,...book.others??[]].flatMap(s=>s.active&&!s.active.disabled&&!s.active.restored&&
    s.active.until>Date.now()?[s.active]:[])
  const report=reportMatch(tools,text,Date.now())
  if(report)return {tool:report,token:choices.token,project,kind:report.personal?'report':'readSkill'}
  const routes=tools.flatMap(t=>t.automatic&&t.routine?[{id:t.id,name:t.program.name,pattern:t.routine.pattern,until:t.until}]:[])
  const match=matchRoutine(routes,text,Date.now())
  const ranges=tools.filter(t=>matchRange(t.program,text))
  const tool=match?tools.find(t=>t.id===match.id):ranges.length===1?ranges[0]:undefined
  if(!tool)return
  return {tool,token:choices.token,project,kind:match?'repeat':'range'}
}

// A local result is not a conversation turn. Never put it in a provider's history.
export function useRepeat(node:NodeSession|undefined,key:string){
  const [choices,show]=useState<Choices>()
  const [pending,wait]=useState(false)
  const [answer,set]=useState<{project:string,id:string,name:string,until:number,text:string,reportToken?:string,outside?:boolean}>()
  const [error,warn]=useState('')
  useEffect(()=>{set(undefined);warn('')},[key])
  useEffect(()=>{
    if(!answer)return
    const timer=setTimeout(()=>set(undefined),Math.min(600000,Math.max(0,answer.until-Date.now())))
    return ()=>clearTimeout(timer)
  },[answer])
  async function run(choice:NonNullable<ReturnType<typeof localChoice>>,message:string,clear:()=>void){
    if(!node||pending||key!==choice.project)return
    const {tool,kind,token,project}=choice
    wait(true);warn('');set(undefined)
    try{
      const response=await fetch('/api/execution',{method:'POST',credentials:'omit',cache:'no-store',redirect:'error',
        signal:AbortSignal.timeout(6000),headers:{authorization:'Bearer '+node.token,'content-type':'application/json'},
        body:JSON.stringify({revision:node.revision,command:{project,token,op:'software',approved:true,software:{kind,id:tool.id,message}}})})
      if(!response.ok)throw Error()
      const result=await response.json()
      if(result.project!==project||typeof result.localResult!=='string')throw Error()
      show({project,token:result.token,software:result.software})
      set({project,id:tool.id,name:tool.program.name,reportToken:kind==='report'||kind==='readSkill'||kind==='libraryAnswer'?result.token:undefined,until:tool.reportUntil??tool.until,text:result.localResult,outside:result.outside})
      clear()
    }catch{warn('Couldn’t run this tool. Check its inputs and status. Nothing was sent to AI.')}
    finally{wait(false)}
  }
  const visible=answer&&answer.project===key&&choices?.project===key&&(!answer.reportToken||answer.reportToken===choices.token)&&(answer.id==='library'||[choices.software,...choices.software.others??[]]
    .some(s=>s.active?.id===answer.id&&!s.active.disabled))
  return {choices,show,run,pending,result:visible?<section className="repeat-result" role="status">
    <button className="quiet" onClick={()=>set(undefined)}>Dismiss</button>
    <small>{answer.name} · On this {computer}</small><p>{answer.text}</p>
    {answer.outside&&<strong>Outside the examples used to learn this rule. Check the result.</strong>}
  </section>:error?<p role="alert">{error}</p>:null}
}
