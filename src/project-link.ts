import { skip } from './outcome-learning.ts'
import { randomUUID } from 'node:crypto'
import { exact } from './connection.ts'
import type { Work } from './collaboration.ts'
import { current, edit, type Edit, type Portfolio } from './first-owner.ts'
import { requireThat } from './policy.ts'
import { encode, inspectProposal, type Proposal } from './proposal.ts'
import { shortlist, type Outcome, type BriefAction, type BriefView } from './project-brief.ts'

type ProjectAccess={
  work:()=>Work|undefined
  prepare:(proposal:Proposal,options:string)=>Promise<void>
  stop:()=>Promise<void>
  available:()=>boolean
  verify:()=>Promise<number|void>
}
type Change={index:number,revision:string,command:Edit|BriefAction}

// Runs in the organizer workspace's existing queue, together with all channel
// and mailbox commands. One temporary session, one immutable list, one work ID.
export function projectLink(book:{
    initial:Portfolio,save:(p:Portfolio,kind:Edit['kind'],index:number)=>void,
    keep?:(note:Outcome)=>void,forget?:(index:number,saved:number)=>void,outcomes?:()=>Outcome[]
  },access:ProjectAccess,
    deadline:number,clock=Date.now){
  let p=book.initial,revision:string=randomUUID()
  let binding:{id:string,index:number,objective:string,slots:number[]}|undefined
  let shown:BriefView['result']
  let used=false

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
      const {project,rows}=current(p,index,now)
      const state=status(now)
      shown=undefined
      if(command.kind==='forgetGroup'){
        exact(command,'kind,saved')
        requireThat(book.forget)
        book.forget(index,command.saved)
      }else if(command.kind==='prepare'){
        exact(command,'checked,goal,kind,labels')
        requireThat(!binding&&!access.work()&&command.checked===true&&!state.closed)
        const {goal,labels,slots}=shortlist(p,index,now)
        requireThat(slots.every(i=>rows[i].evidence.until>=deadline),
          'A private check expires during this session. Renew it before sharing.')
        requireThat(project.deadline>=deadline&&(!p.reserve||p.reserve.expires<=now||p.reserve.expires>=deadline),
          'A deadline or reserve changes during this session. Review the deadline or wait for the change.')
        requireThat(command.goal===goal&&JSON.stringify(command.labels)===JSON.stringify(labels),
          'Verify the current shortlist first.')
        const objective=encode({goal,labels})
        // Sharing never supplies training evidence. End a private attempt
        // before any disclosure, even if the transport subsequently fails.
        if(p.comparison?.pending?.index===index){
          const next=structuredClone(p)
          skip(next.comparison!)
          book.save(next,'skipProcedure',index)
          p=next
        }
        await access.prepare({goal,labels},'ABC'.slice(0,labels.length))
        const work=access.work()
        requireThat(work?.shared&&work.objective===objective&&work.expires<=deadline)
        binding={index,id:work.id,objective,slots}
      }else if(command.kind==='endGroup'||command.kind==='checkGroup'||command.kind==='keepGroup'){
        if(command.kind==='keepGroup'){
          exact(command,'approved,expires,kind,slot')
          requireThat(!used&&command.approved===true&&state.result?.keepUntil&&state.result.slot===command.slot&&
            state.result.keepUntil===command.expires,'Review the current choice and its permissions first.')
        }else exact(command,'kind')
        requireThat(binding&&index===binding.index&&!state.closed)
        if(command.kind==='endGroup')await access.stop()
        else{
          requireThat(state.ready,'No confirmed choice available. Check the shared goal.')
          const {task,selection,expires}=access.work()!
          const permission=await access.verify()
          const after=access.work()
          const at=clock()
          requireThat(status(at).ready&&after?.task===task&&after?.selection===selection&&after?.expires===expires)
          const slot=binding.slots['ABC'.indexOf(selection!)]
          const row=current(p,index,at).rows[slot]
          requireThat(row&&!row.pending&&!row.issues.length)
          // Copy authority is distinct from the communication deadline.
          // Creation must still occur during the live, reviewed decision.
          const keepUntil=!used&&typeof permission==='number'?Math.min(permission,project.deadline,row.evidence.until,
            p.reserve&&p.reserve.expires>at?p.reserve.expires:Infinity):undefined
          if(command.kind==='keepGroup'){
            requireThat(book.keep&&keepUntil&&keepUntil===command.expires&&slot===command.slot&&
              at<state.result!.until&&at<keepUntil,'Permission changed or expired. No copy was saved.')
            book.keep({index,slot,saved:at,expires:keepUntil})
            used=true
          }else shown={slot,until:Math.min(at+30000,expires,deadline),keepUntil}
        }
      }else{
        requireThat(!binding||state.closed,'Withdraw the shared goal before changing the private record.')
        requireThat(!['enableLearning','stopLearning','restorePattern'].includes(command.kind)&&!('lesson' in command),
          'Manage private learning in the standalone owner workspace.')
        const next=edit(p,index,command as Edit,now,false)
        book.save(next,command.kind,index)
        p=next
      }
      revision=randomUUID()
    }
    const now=clock()
    const {learning,guidance,comparison,evolution,preparation,...projectView}=p
    return {revision,p:projectView,now,link:status(now),outcomes:book.outcomes?.()}
  }
  return handle
}
