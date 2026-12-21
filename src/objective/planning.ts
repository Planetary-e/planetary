import type { Draft } from './reasoning.ts'
import type { Note,Reply } from './contract.ts'
import { compareNeed } from '../feasibility.ts'
import { related,words } from './owner.ts'

// Structured fields on the fictional documents. They describe the evidence,
// never the goal, desired recommendation or sequence of work.
const terms:Record<string,{upfront?:number,minimum?:number,unitPrice?:number}>={
  annex:{upfront:4000},call:{upfront:0},purchase:{minimum:12,unitPrice:38}
}
const demand:Record<string,number>={power:9}
const short=(s:string,n=160)=>s.length<=n?s:s.slice(0,n-1)+'…'
const denied=/\b(?:cancel(?:led)?|withdraw(?:n)?|abandon|do not proceed|stop (?:this|the project)|never proceed|(?:drop|scrap|shelve|abandon|call off) (?:it|this|the (?:idea|project|plan))|let (?:it|this|the (?:whole )?(?:idea|plan|project)) go|no longer (?:want|wish|intend) to (?:proceed|continue|pursue)|stop here)\b/i
const privateOnly=/\b(?:alone|solo|on my own|privately|without (?:asking|contacting|others|reaching out|sending|involving|sharing)|no (?:contact|outreach|messages?|invitations?|emails?|calls?|sharing)|(?:keep|leave) (?:it|this|everything|the [\w-]+) private|(?:no one|nobody) (?:should|may|can|is to) be contacted|(?:do not|don['’]t|never) (?:ever )?(?:ask|contact|share|invite|send|reach out|message|email|call|involve|consent to outreach))\b/i
export function conflictingInterest(replies:Reply[],value:number){
  return replies.some(r=>r.status==='committed'&&Object.hasOwn(demand,r.id)&&value!==demand[r.id])
}
export function interestThreshold(notes:Note[]){
  return notes.some(n=>n.id==='purchase'&&n.state==='confirmed')?terms.purchase.minimum:undefined
}
export function canConsult(text:string){return !denied.test(text)&&!privateOnly.test(text)}
export function matchPeople(text:string){
  return canConsult(text)?related(text):[]
}
export function calculations(text:string,notes:Note[],replies:Reply[]){
  // The account balance is not the owner's permission to spend. A date,
  // matched grant or unfamiliar amount cannot silently raise a project cap.
  // Compare only a narrow, positive assertion of an upfront requirement.
  // Never treat an amount in a request or quote as available funds.
  // Statements about another person's position cannot supply owner funds
  // or establish an advance. Only the original typed budget inputs apply.
  notes=notes.filter(n=>!n.claim)
  const advances=new Map<string,number>()
  for(const n of notes){
    if(n.state!=='confirmed'||n.category!=='fact')continue
    const m=/^[\p{L} -]{1,60} requires €(\d{1,6}) in advance\.?$/iu.exec(n.text)
    if(m&&!/\b(?:never|not|no|unless|if|perhaps|formerly|previously|neither|unlikely)\b/i.test(n.text))
      advances.set(n.id,Number(m[1]))
  }
  const statements=[text,...notes.filter(n=>!advances.has(n.id)&&n.state==='confirmed'&&(n.source==='Owner note'||n.category==='fact'||n.category==='preference')).map(n=>n.text)].join(' ')
  const money=statements.match(/€|\bEUR\b|\beuros?\b/gi)??[]
  const budget=statements.match(/\b(?:budget(?: of)?|at most|limit(?: of)?|no more than|never spend more than|cap(?: of)?)\s*€\s*(\d{1,3},\d{3}|\d{1,6})(?![\d.,]\d)(?!\d)/i)
  const ledger=notes.some(n=>n.id==='ledger')
  const unclear=money.length>1||money.length===1&&!budget||/\b(?:no spending|spend nothing|no cash|without spending|no upfront|no financial exposure)\b/i.test(statements)
  const cap=unclear?undefined:budget?Math.min(Number(budget[1].replace(',','')),ledger?1200:Infinity):ledger?1200:undefined
  const lines:string[]=unclear?['Clarify the available budget and currency before comparing costs.']:[]
  for(const n of notes){
    const t=advances.has(n.id)?{upfront:advances.get(n.id)}:terms[n.id]
    if(!t||n.state!=='confirmed')continue
    if(t.upfront!==undefined&&cap!==undefined){
      const diff=cap-t.upfront
      lines.push(n.source+' · '+(compareNeed('max',String(t.upfront),String(cap))==='conflict'?
        'Hold. €'+(-diff)+' above the €'+cap+' ceiling.':'€'+diff+' remaining after the stated advance. Other costs and eligibility still need review.'))
    }
    if(t.minimum&&t.unitPrice){
      lines.push(n.source+' · '+t.minimum+' × €'+t.unitPrice+' = €'+(t.minimum*t.unitPrice)+' minimum group total. No funds committed.')
      for(const r of replies)if(r.status==='committed'&&Object.hasOwn(demand,r.id)){
        const missing=Math.max(0,t.minimum-demand[r.id])
        lines.push(r.name+' · '+missing+' more expressions of interest needed just to reach the minimum. Verify actual orders separately.')
      }
    }
  }
  return lines
}

export function outline(goal:string,criterion:string,notes:Note[],seek=true):Draft{
  const text=goal+' '+criterion
  const clauses=goal.split(/[.!?;]+|\b(?:so that|in order to)\b/i).map(x=>x.trim()).filter(Boolean)
  const focus=short(clauses[0]??goal)
  const intended=criterion||short(clauses.find(x=>/\b(?:success|most important|priority|prefer|prioriti[sz]e|aim|must|without|avoid|by)\b/i.test(x))??focus,200)
  const leads=seek?matchPeople(text):[]
  const records=notes.filter(x=>!['ledger','values'].includes(x.id))
  const facts=records.filter(x=>x.state==='confirmed')
  const uncertain=records.find(x=>x.state==='disputed'||x.state==='unverified')
  const insufficient=words(goal).size<3&&!criterion
  if(denied.test(text))return {criterion:intended,mode:'reconsider',strategy:'Put the objective on hold. Start a new objective if your intent changes.',gap:'No further action authorized.',question:'',tasks:[]}
  const gap=uncertain?'Verify '+uncertain.source+' against a current primary source.':
    leads.length?'No agreement yet for '+leads[0].skill+'.':
      !facts.length?'No matching confirmed source. Identify a source or add a private note.':''
  const tasks:string[]=[]
  if(uncertain)tasks.push('Resolve the open claim in '+uncertain.source+' before relying on it.')
  // Ask the owner to check an explicit prerequisite. Quote their own record
  // intact so that negations and exceptions cannot turn into instructions.
  for(const n of facts.filter(n=>!n.claim&&n.project&&n.category==='fact'&&/\bbefore\b/i.test(n.text)).slice(0,3))
    tasks.push('Check the prerequisite in '+n.source+' against the plan. Owner record · “'+n.text+'”')
  const checks=calculations(text,notes,[])
  for(const result of checks.slice(0,2))tasks.push('Verify the inputs for '+result)
  if(facts.length)tasks.push('Extract the usable evidence from '+facts.slice(0,2).map(n=>n.source).join(' and ')+'.')
  if(leads.length)tasks.push('Compare the available skills with the missing evidence. Keep an alternative if a contributor declines.')
  for(const clause of clauses.slice(1,3))tasks.push('Document how the proposal addresses “'+short(clause)+'”.')
  tasks.push('Create a first private draft for “'+focus+'”.','Check it against “'+short(intended)+'” and record any unmet condition.')
  return {criterion:intended,mode:insufficient?'clarify':gap?'investigate':'proceed',
    strategy:insufficient?'Specify the result before choosing a method.':
      (facts.length?'Build a working brief from '+facts[0].source:'Start with a reversible private draft')+' and test it against “'+short(intended,112)+'”.',
    gap,question:insufficient?'What concrete result would make this worthwhile?':'',tasks:[...new Set(tasks)]}
}
