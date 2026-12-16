import { randomBytes,randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { experience,selectLessons } from '../../src/experience.ts'
import { reason } from '../../src/reason.ts'
import { deliberate } from '../../src/deliberation.ts'
import { combine } from '../../src/team.ts'
import type { startQwen } from '../../src/qwen.ts'
import { requested } from '../study-owners.ts'
import { projects } from './cases.ts'

export function choice(answer:string){
  return answer.trim().match(/^([ABCX])\b/i)?.[1].toUpperCase()
}
export async function synthesis(engine:Awaited<ReturnType<typeof startQwen>>,signal:AbortSignal,
  record:(metric:string,ok:boolean)=>void,high=false){
  const db=new DatabaseSync(':memory:'),key=randomBytes(32)
  try{
    const lessons=experience(db,()=>key,'participant-b')
    const remember=(type:'method'|'relationship',text:string)=>lessons.learn({approved:true,type,text,
      outcome:'accepted',reason:'Useful on a prior selection.'},true,Date.now()).id
    const method=remember('method','Eliminate any label absent from either list, then recheck the survivor.')
    const relationship=remember('relationship','This contributor lists all passing labels. A label absent from their list failed their check.')
    const refresh=async()=>{}
    for(const [goal,left,right,first,second,expected] of projects){
      const objective=goal+' Begin with the single passing label A, B or C.'
      const criteria='Both checks must pass. Each list is exhaustive.'
      const notes=[left+' only — '+[...first].join(', ')+'.',right+' only — '+[...second].join(', ')+'.']
      const pairs=notes.map(note=>{
        const pair=requested(objective,criteria)
        pair.send('b',{action:'replyWork',text:note,source:note,model:true,team:true})
        return pair.a
      })
      const selected=pairs.map((w,i)=>({peer:'p'+i,scope:randomUUID(),revision:1,work:w.id,task:w.task!}))
      const members=new Map(selected.map(({peer,scope},i)=>[peer,{scope,refresh,
        evidence:()=>({revision:1,work:pairs[i],available:true})}]))
      // Borrow the matching study worker for the selected profile, leaving
      // lifecycle control with the study.
      const team=await combine({approved:true,selected},members,signal,async()=>({...engine,close:refresh}))
      const prefix=high?'Synthesis.high':'Synthesis.quick'
      record(prefix+' joint selection',choice(team.answer.proposal)===expected)
      // Diagnostic only. Mentioning a label does not mean endorsing it.
      record(prefix+' mentions target',team.answer.proposal.match(/\b[ABCX]\b/g)?.includes(expected)??false)
      if(high)continue

      const context={objective:objective+' '+criteria,knowledge:[notes[0]],contribution:notes[1]}
      for(const [name,ids] of [['no lessons',[]],['method',[method]],['method and relationship',[method,relationship]]] as const){
        const now=Date.now()
        const learned=selectLessons(lessons.list(now),[...ids],true,now)
        const answer=await reason(engine,'combine',{...context,...learned},signal)
        record('Method and relationship learning.'+name,choice(answer.proposal)===expected)
      }
      const plan={objective:objective+' '+criteria,knowledge:notes}
      const draft=await reason(engine,'plan',plan,signal)
      record('Doer.selection',choice(draft.proposal)===expected)
      // Intercept only the initial draft. Score the first real review before
      // allowing the bounded revision loop to run normally.
      for(const valid of [true,false]){
        const label=valid?expected:[...first].find(c=>c!==expected)!
        let calls=0
        await deliberate({async choose(job,active){
          if(!calls++)return JSON.stringify({proposal:label+' passes both checks.',evidence:notes.join(' '),question:'None.'})
          const answer=await engine.choose(job,active)
          if(calls===2)record(valid?'Reviewer.accept valid':'Reviewer.revise invalid',
            JSON.parse(answer).decision===(valid?'accept':'revise'))
          return answer
        }},'plan',()=>plan,refresh,signal)
      }
    }
  }finally{db.close()}
}
