import type {Work} from './collaboration.ts'

// Local presentation only. A reviewed reply is not proof of goal completion.
// Keep owner assessments tied to the exact set of live workspace revisions.
type Row={peer:string,scope:string,revision:number,view:{work?:Work}}
export function teamProgress(rows:Row[],now:number){
  const live=rows.flatMap(row=>{
    const w=row.view.work
    return w&&!w.closed&&w.expires>now?[{row,w}]:[]
  })
  const goal=live[0]?.w
  const mixed=live.some(({w})=>w.objective!==goal.objective||w.criteria!==goal.criteria)
  if(!goal||mixed)return {mixed}
  const replies=live.filter(({w})=>w.response&&!w.declined&&w.decision==='accepted'&&!w.human)
  return {mixed,goal,key:JSON.stringify(live.map(({row,w})=>[row.peer,row.scope,row.revision,w.id])),
    replies:replies.length,reviewed:replies.filter(({w})=>w.outcome).length,
    declined:live.filter(({w})=>w.decision==='declined'||w.declined||w.human?.link.status==='declined').length,
    mail:live.filter(({w})=>w.human).length}
}
