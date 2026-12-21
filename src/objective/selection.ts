import type { Note } from './contract.ts'
import { words } from './owner.ts'

// Only rank the server-approved pool. Narrowing a scope cannot import
// neighbors or term frequencies from other projects.
export function focus(pool:Note[],question:string,objective:string,projectOnly:boolean){
  const notes=pool.filter(n=>n.state==='confirmed'&&(!projectOnly||n.project))
  const query=words(question),background=words(objective)
  const rows=notes.map(note=>({note,terms:words([note.topic,note.text,note.source].join(' '))}))
  const frequency=new Map<string,number>()
  for(const row of rows)for(const term of row.terms)frequency.set(term,(frequency.get(term)??0)+1)
  const idf=(term:string)=>Math.log(1+(rows.length+.5)/frequency.get(term)!)
  const scored=rows.map(({terms,note})=>{
    const matched=[...terms].filter(term=>query.has(term))
    const direct=matched.reduce((n,t)=>n+idf(t),0)
    const support=[...terms].reduce((n,t)=>n+(background.has(t)?idf(t):0),0)
    return {note,terms,direct,score:direct+.3*support+(note.project?0.15:0)}
  }).sort((a,b)=>b.score-a.score)
  if(!scored.some(x=>x.direct))return []
  const best=scored[0].score
  // One bounded connection through a distinctive term in a high ranking
  // match. No recursive expansion, hidden material or concatenated summaries.
  const anchors=scored.filter(x=>x.direct&&x.score>=best*.5).slice(0,2)
  const bridge=new Set(anchors.flatMap(x=>[...x.terms]).filter(t=>t.length>=4&&!query.has(t)&&
    !background.has(t)&&frequency.get(t)===2))
  const chosen=scored.filter(x=>x.score>=best*.27||[...bridge].some(t=>x.terms.has(t)))
    .slice(0,4)
  // Never let repeated background terms crowd out every question match.
  if(!chosen.some(x=>x.direct))chosen.splice(3,1,scored.find(x=>x.direct)!)
  return chosen.map(x=>x.note)
}
// Memory lookup v1. The model never sees ranking features, source labels
// or other projects. This list is a proposal until the owner approves it.
export const fields=['subject','item','source label','passage'] as const
export type Weights=[number,number,number,number]
export function signals(note:Note,question:string):Weights{
  const query=words(question)
  const match=(s:string)=>Math.min(3,[...words(s)].filter(t=>query.has(t)).length)
  return [match(note.claim?.subject??''),match(note.claim?.object??note.topic??''),
    match(note.source),match(note.claim?.quote??note.text)]
}
export function lookupNotes(pool:Note[],question:string,project:string,broader:boolean,weights?:Weights){
  const eligible=pool.filter(n=>n.state==='confirmed'&&(!n.claim||n.claim.use==='evidence'&&n.claim.status!=='uncertain')&&
    (n.project===project||broader&&!n.project))
  const matches=focus(eligible,question,'',false)
  const order=[...matches,...eligible.filter(n=>!matches.includes(n)&&
    (eligible.length<=4||signals(n,question).some(Boolean)))]
  // On small projects keep all the evidence, including related records
  // with no shared terms. A larger pool needs at least one match.
  if(!matches.length&&order.length>4)return []
  if(weights&&!broader){
    const score=(n:Note)=>signals(n,question).reduce((sum,x,i)=>sum+x*weights[i],0)
    order.sort((a,b)=>score(b)-score(a))
  }
  return order.slice(0,4)
}
export function lookupContext(notes:Note[],labels=false){
  return notes.map(n=>labels?'Source: '+n.source+' · '+n.text:n.text)
}
