export const minimumFit=0.75
export function weakMatch(score:unknown){
  return typeof score==='number'&&score>=0.70&&score<minimumFit
}
export function strongMatch(score:unknown){
  return typeof score==='number'&&score>=minimumFit&&score<=1
}

type Candidate={id:string,need:string,score:number}
function valid(candidate:Candidate){
  return candidate.need.trim()&&(strongMatch(candidate.score)||weakMatch(candidate.score))
}

// Limit comparisons to the same approved wording. Ties stay visible and
// no route gains permission to contact another owner.
export function topMatches(candidates:Candidate[]){
  const best=new Map<string,number>()
  for(const c of candidates){
    if(valid(c))best.set(c.need,Math.max(c.score,best.get(c.need)??0))
  }
  return new Set(candidates.filter(c=>valid(c)&&best.get(c.need)===c.score).map(c=>c.id))
}

// Pre-contact assessment v1. Compare only the requester’s own same-wording
// results. Weak matches need both an absolute floor and a distinct lead.
type MatchAdvice='review'|'tentative'|'wait'|'hold'
export function precontact(candidates:Candidate[]){
  const top=topMatches(candidates)
  const result=new Map<string,MatchAdvice>()
  for(const {id,need,score} of candidates.filter(valid)){
    if(!top.has(id))result.set(id,'wait')
    else if(strongMatch(score))result.set(id,'review')
    else if(score<0.725||candidates.some(c=>c.id!==id&&c.need===need&&valid(c)&&score-c.score<0.01))result.set(id,'hold')
    else result.set(id,'tentative')
  }
  return result
}
