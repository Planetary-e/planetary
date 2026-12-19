import { exact } from './connection.ts'
import type { Command, ChannelView } from './contracts.ts'
import type { Work } from './collaboration.ts'
import { requireThat } from './policy.ts'

type Route = {work?:Work,channel:ChannelView}
export type RouteView = {
  criteria?:string
  current?:string
  choices:{name:string,status:string}[]
}
export function displayName(name:string) {
  return name==='default'?'Lee':name.charAt(0).toUpperCase()+name.slice(1)
}

export function contactWindow(cmd:Command,deadline:number,now:number) {
  exact(cmd,'action,minutes,roster,tools')
  requireThat(cmd.action==='openWindow' && cmd.roster===true && cmd.tools===true &&
    [1,5,10].includes(cmd.minutes) && now<deadline)
  return Math.min(deadline,now+cmd.minutes*60_000)
}

// A disposable organizer session. Only local snapshots can release a turn.
// No mail, answers, grants or reasons for declining are copied to other routes.
export function workshopRouting(deadline:number) {
  const routes=new Map<string,()=>Route>()
  const used=new Set<string>()
  let criteria:string|undefined, selected:string|undefined
  function current(){
    if(!selected)return
    const w=routes.get(selected)!().work
    if(w?.shared && !w.closed && !w.response && !w.outcome &&
        (w.decision==='declined'||w.declined)) selected=undefined
    return selected
  }
  function status(name:string,{work,channel}:Route) {
    if(work?.closed || Date.now()>=deadline)return 'Closed'
    if(work?.decision==='declined'||work?.declined)return 'Declined'
    if(work?.selection)return 'Decision approved'
    if(used.has(name))return 'Contacted'
    if(channel.matchUntil && channel.matchUntil<=Date.now())return 'Match expired'
    if(channel.stage==='matched'&&!channel.pending&&!channel.unavailable)return 'Match to review'
    return channel.stage==='listing'?'No confirmed match':'Not searched'
  }
  return {
    add(name:string,read:()=>Route) {
      requireThat(!routes.has(name))
      routes.set(name,read)
    },
    view():RouteView {
      return {criteria,current:current(),choices:Array.from(routes,([name,read])=>({name,status:status(name,read())}))}
    },
    // Synchronous reservation across otherwise independent peer queues.
    // Once an effect is uncertain only that original route can retry.
    authorize(name:string,cmd:Command){
      const read=routes.get(name)
      requireThat(read)
      if(['closeWork','pauseSync','resumeSync','retryChannel'].includes(cmd.action))return
      requireThat(Date.now()<deadline)
      const {work,channel}=read()
      if(cmd.action==='objective'||cmd.action==='findWork'){
        requireThat(!current(),'Resolve the current invitation before starting another search.')
      }
      if(cmd.action==='objective'){
        requireThat(!work && (!criteria || criteria===cmd.criteria),'Keep the same private checks for this goal.')
        criteria=cmd.criteria
        return
      }
      requireThat(work?.shared && criteria && work.criteria===criteria && !work.closed && work.expires>Date.now())
      if(cmd.action==='findWork')return
      if(cmd.action==='requestChannel') {
        requireThat(!current() && !used.has(name) && channel.stage==='matched' &&
          channel.matchUntil && channel.matchUntil>Date.now() && !channel.pending && !channel.unavailable,
          'Review one live match at a time. Wait for a decision before contacting anyone else.')
        selected=name
        used.add(name)
        return
      }
      requireThat(current()===name,'This is not the selected contribution.')
    }
  }
}
