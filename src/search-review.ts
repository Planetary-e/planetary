import type {ChannelView,Organizer} from './contracts.ts'
import {precontact} from './match-priority.ts'
import {recommendRetry} from './availability.ts'

// Search review v1. Guidance only. Channel eligibility stays separate.
export function hasCandidate(values:Iterable<string|undefined>){
  for(const value of values)if(value==='review'||value==='tentative')return true
  return false
}
export function canWithdrawSearch(w:Organizer['work'],c:ChannelView,now:number){
  return !!(w&&w.expires>now&&!w.closed&&!w.human&&!w.invitation&&!w.offer&&
    c.team&&c.expires===w.expires&&!c.closing&&!c.pending&&
    (c.stage==='listing'||c.stage==='matched'))
}
type Row={peer:string,scope:string,view:Organizer,channel:ChannelView}
export type Search={work:string,scope:string,need:string,group?:string}
// A random handle links simultaneous alternatives in this tab. Once invited,
// the original phrase is erased and cannot seed any new group by itself.
export function trackSearch(searches:Record<string,Search>,peer:string,search:Search){
  const group=Object.values(searches).find(s=>s.need===search.need)?.group??crypto.randomUUID()
  searches[peer]={...search,group}
}
export function reviewSearches(rows:Row[],searches:Record<string,Search>,now:number){
  const groups=new Map<string,string[]>()
  const attempts=rows.flatMap(({peer,scope,view,channel:c})=>{
    const w=view.work,s=searches[peer]
    if(!w||!s?.group||s.scope!==scope||s.work!==w.id||w.closed||w.human||
      w.expires<=now||c.team!==peer||!c.expires||c.expires<=now||c.unavailable||
      c.paused||c.closing||!['requested','active'].includes(c.stage))return []
    return [{group:s.group,w,score:c.fit,declined:!c.pending&&(w.declined||w.decision==='declined')}]
  })
  const caution=new Set<string>()
  const candidates=rows.flatMap(({peer,scope,view,channel:c})=>{
    const search=searches[peer],w=view.work
    if(!search||!w||search.scope!==scope||search.work!==w.id||w.closed||w.human||
      w.expires<=now||c.expires===undefined||c.expires<=now||c.team!==peer||
      w.declined||w.decision==='declined'||w.outcome==='rejected'||!search.need.trim()||
      !['listing','matched','requested','active'].includes(c.stage))return []
    // Keep comparisons within the same goal and approved wording.
    const need=JSON.stringify([w.objective,w.criteria,search.need])
    groups.set(need,[...(groups.get(need)??[]),peer])
    if(c.stage==='listing'||c.fit===undefined||c.unavailable||c.paused||c.closing||c.pending)return []
    if(c.stage==='matched'&&!c.reserve&&search.group){
      const current=attempts.filter(a=>a.w.objective===w.objective&&a.w.criteria===w.criteria)
      const first=current.find(a=>a.group===search.group&&a.declined)
      if(first?.score!==undefined&&!recommendRetry(c.fit,first.score,current.length,
        (Math.min(w.expires,c.expires)-now)/60000))caution.add(peer)
    }
    return [{id:peer,need,score:c.fit}]
  })
  const advice=precontact(candidates)
  // Conservative proxy for a single-role request. Never infer the number
  // of required skills from a shared phrase across multiple workspaces.
  const live=rows.filter(({view:{work:w}})=>w&&!w.closed&&w.expires>now)
  const sole=live.length===1?live[0]:undefined
  const refine=sole&&!sole.channel.reserve&&canWithdrawSearch(sole.view.work,sole.channel,now)&&
    !sole.channel.unavailable&&!sole.channel.paused&&sole.channel.stage==='matched'&&
    advice.has(sole.peer)&&(sole.channel.fit??1)<.8?sole.peer:undefined
  const missing=[...groups.values()].filter(peers=>!hasCandidate(peers.map(peer=>advice.get(peer))))
  return {advice,caution,refine,missing:missing.flat(),distinct:groups.size}
}
