import { edit, portfolio } from '../src/first-owner.ts'
import { propose, liveLearning } from '../src/evidence-learning.ts'
import { requireThat } from '../src/policy.ts'

// Later sequences use four different constructions and new subjects.
// Supply only the current owner's reviewed wording after scoring.
const forms=['Awaiting approval of *','* has not been verified','Still waiting on *','Please check * before delivery']
const terms=['is approved','is confirmed','is ready','is complete']
const subjects=['Checklist','Artwork','Diagram','Drywall','Handout','Dossier','Walkway','Survey',
  'Order','Switchboard','Briefing','Badge','Itinerary','Signage','Trailer','Invitation']
export function transfer(){
  const rows=[]
  for(let i=0;i<forms.length;i++){
    const start=1820000000000
    let p=edit(portfolio(start),0,{kind:'enableLearning',approved:true},start)
    let last=''
    for(let n=0;n<subjects.length;n++){
      const now=start+n+1
      // Stable, durable change, return to old usage, or repeated changes.
      const shift=i===0?0:i===1?Number(n>=6):i===2?Number(n===5):Number(n>=4)+Number(n>=11)
      const ending=terms[(i+shift)%terms.length]
      const subject=subjects[n]
      const text=forms[i].replace('*',subject)
      const claim=subject+' '+ending
      const before=liveLearning(p,now)!
      const proposal=propose(text,before)
      requireThat(proposal.items.length===1&&proposal.items[0].state==='unknown')
      const guess=proposal.items[0].claim
      const score=(g:string)=>g===claim?1:g?-1:0
      const noRetry=before.rules[0]?.prior?'':guess
      const first=n?subject+' '+terms[i]:''
      rows.push({i,n,latest:score(last?subject+' '+last:''),first:score(first),noRetry:score(noRetry),automatic:score(guess)})
      last=ending
      const item={claim,state:'unknown' as const}
      p=edit(p,Math.floor(n/4),{kind:'addEvidence',slot:0,items:[item],approved:true,lesson:proposal.lesson?.(item)},now)
    }
  }
  return rows
}
export function contrast(){
  const later=transfer().filter(r=>r.n>=4)
  return Object.fromEntries((['first','latest','noRetry','automatic'] as const).map(method=>{
    const count=(s:number)=>later.filter(r=>r[method]===s).length
    return [method,{n:later.length,exact:count(1),rewrite:count(0),wrong:count(-1)}]
  }))
}
if(import.meta.main)console.log(contrast())
