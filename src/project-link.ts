import { randomUUID } from 'node:crypto'
import { exact } from './connection.ts'
import type { Work } from './collaboration.ts'
import { current, edit, type Edit, type Portfolio } from './first-owner.ts'
import { requireThat } from './policy.ts'
import { encode, inspectProposal, type Proposal } from './proposal.ts'
import { shortlist, type BriefAction, type BriefView } from './project-brief.ts'

type ProjectAccess={
  work:()=>Work|undefined
  prepare:(proposal:Proposal,options:string)=>Promise<void>
  stop:()=>Promise<void>
  available:()=>boolean
  verify:()=>Promise<void>
}
type Change={index:number,revision:string,command:Edit|BriefAction}

// Runs in the organizer workspace's existing queue, together with all channel
// and mailbox commands. One temporary session, one immutable list, one work ID.
export function projectLink(book:{initial:Portfolio,save:(p:Portfolio)=>void},access:ProjectAccess,
    deadline:number,clock=Date.now){
  let p=book.initial,revision:string=randomUUID()
  let binding:{id:string,index:number,objective:string,slots:number[]}|undefined
  let shown:BriefView['result']

  function status(now:number):BriefView{
    const w=access.work()
    const closed=now>=deadline||!!(binding&&(!w||w.id!==binding.id||w.closed||now>=w.expires))
    const ready=!!(binding&&!closed&&w?.shared&&w.objective===binding.objective&&
      !w.clarification&&!w.declined&&w.decision==='accepted'&&w.outcome==='accepted'&&
      w.task&&w.selection&&/^[ABC]$/.test(w.selection)&&inspectProposal(w).overlap?.includes(w.selection)&&access.available())
    if(!ready||shown&&now>=shown.until)shown=undefined
    return {deadline,index:binding?.index,closed,ready,result:shown}
  }
  async function handle(change?:Change){
    if(change){
      const {index,command}=change
      requireThat(change.revision===revision,'This project changed. Reload before continuing.')
      const now=clock()
      const {project}=current(p,index,now)
      const state=status(now)
      shown=undefined
      if(command.kind==='prepare'){
        exact(command,'checked,goal,kind,labels')
        requireThat(!binding&&!access.work()&&command.checked===true&&!state.closed)
        const {goal,labels,slots}=shortlist(p,index,now)
        requireThat(project.deadline>=deadline&&(!p.reserve||p.reserve.expires<=now||p.reserve.expires>=deadline),
          'A deadline or reserve changes during this session. Review the deadline or wait for the change.')
        requireThat(command.goal===goal&&JSON.stringify(command.labels)===JSON.stringify(labels),
          'Verify the current shortlist first.')
        const objective=encode({goal,labels})
        await access.prepare({goal,labels},'ABC'.slice(0,labels.length))
        const work=access.work()
        requireThat(work?.shared&&work.objective===objective&&work.expires<=deadline)
        binding={index,id:work.id,objective,slots}
      }else if(command.kind==='endGroup'||command.kind==='checkGroup'){
        exact(command,'kind')
        requireThat(binding&&index===binding.index&&!state.closed)
        if(command.kind==='endGroup')await access.stop()
        else{
          requireThat(state.ready,'No confirmed choice available. Check the shared goal.')
          const {task,selection,expires}=access.work()!
          await access.verify()
          const after=access.work()
          const at=clock()
          requireThat(status(at).ready&&after?.task===task&&after?.selection===selection&&after?.expires===expires)
          const slot=binding.slots['ABC'.indexOf(selection!)]
          const row=current(p,index,at).rows[slot]
          requireThat(row&&!row.pending&&!row.issues.length)
          shown={slot,until:Math.min(at+30000,expires,deadline)}
        }
      }else{
        requireThat(!binding||state.closed,'Withdraw the shared goal before changing the private record.')
        const next=edit(p,index,command as Edit,now)
        book.save(next)
        p=next
      }
      revision=randomUUID()
    }
    const now=clock()
    return {revision,p,now,link:status(now)}
  }
  return handle
}
