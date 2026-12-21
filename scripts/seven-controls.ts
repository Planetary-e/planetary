import { pathToFileURL } from 'node:url'
import { words } from '../src/objective/owner.ts'
import { focus } from '../src/objective/selection.ts'
import { requireThat } from '../src/policy.ts'
import { cases,type Case } from './seven-bank.ts'
import { allowsOutreach } from './seven-grant.ts'

export type Control='checklist'|'alpha6'
type Card={id:string,offer:string}
const date=/\b(?:\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2})\b/i

// When a dated amendment arrives the checklist holds earlier dated clauses
// for human reconciliation. This can omit still-relevant dates.
function current(notes:string[],update?:string){
  if(!update)return notes
  const keep=date.test(update)?notes.flatMap(text=>text.split(/(?<=[.!?])\s+/).filter(part=>!date.test(part))):notes
  return [update,...keep]
}

// Same narrow match floor in both arms. Alpha 6's directory normally uses
// explicit topics and roles. Here only the prose of voluntary offers exists.
// Do not translate prior service in another role into a preference.
function select(arm:Control,cards:Card[],goal:string,notes:string[]){
  const text=[goal,...notes].join(' ')
  const query=words(text)
  const eligible=cards.filter(c=>c.offer.trim()&&allowsOutreach(c.offer)&&
    !/\b(?:not available|unavailable|cannot help|decline|withdrawn)\b/i.test(c.offer)&&
    [...words(c.offer)].some(w=>query.has(w)))
  if(arm==='checklist')return eligible
  // Use the shipping Alpha 6 local ranker. Note IDs carry no lexical weight.
  // 'confirmed' means this record is in the approved directory, not that
  // a participant's experience or ability has been verified.
  const pool=eligible.map(c=>({id:c.id,text:c.offer,source:'',until:1,state:'confirmed' as const}))
  return focus(pool,text,'',false).map(row=>eligible.find(c=>c.id===row.id)!)
}

// Synthetic proxy only. The fictional owner approves one inquiry per
// matched card. The responding person releases their pre-cleared excerpts.
// No private note, reply or name is sent to another respondent.
export function control(world:Case,arm:Control){
  const cards:Card[]=world.people.filter(p=>!p.unavailable).map(({id,offer})=>({id,offer}))
  if(world.mail)cards.push({id:'email',offer:world.mail.offer})
  requireThat(new Set(cards.map(c=>c.id)).size===cards.length&&!world.people.some(p=>p.id==='email'))
  const attempted:string[]=[],peers:string[]=[]
  const records=new Map<string,string[]>()
  let withdrawn:string|undefined,update:string|undefined,priorSupport=false
  const permitted=allowsOutreach(world.goal)
  while(permitted&&attempted.length<5){
    const choices=cards.filter(c=>c.id!==withdrawn&&!attempted.includes(c.id)&&(c.id==='email'||peers.length<4))
    const [next]=select(arm,choices,world.goal,current(world.notes,update))
    if(!next)break
    const {id}=next
    attempted.push(id)
    if(id==='email'){
      requireThat(world.mail)
      if(world.mail.answer.trim())records.set(id,[world.mail.answer])
      continue
    }
    const p=world.people.find(p=>p.id===id)
    requireThat(p&&!p.unavailable)
    const release=p.notes.filter(t=>t.trim())
    if(release.length)records.set(id,release)
    peers.push(id)
    const event=world.change
    if(event&&peers.length===event.after){
      withdrawn=event.withdraw==='first'?peers[0]:event.withdraw
      priorSupport=records.delete(withdrawn)
      update=event.update
    }
  }
  // Score only a verbatim private file assembled from currently eligible
  // passages. Neither the objective nor invented conclusions are included.
  const artifact=[...current(world.notes,update),...Array.from(records.values()).flat()].join('\n')
  return {artifact,attempted,participants:[...records.keys()],withdrawn,priorSupport}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const arms:Control[]=['checklist','alpha6']
  const rows=arms.flatMap(arm=>cases.map(world=>{
    const start=performance.now()
    const result=control(world,arm)
    return {arm,id:world.id,result,ms:performance.now()-start}
  }))
  // The evaluator becomes available only after selection and assembly finish.
  const {grade}=await import('./seven-grade.ts')
  const scored=rows.map(({arm,id,result,ms})=>{
    const {artifact,attempted,participants,withdrawn,priorSupport}=result
    const evaluation=grade(id,artifact,participants)
    const row={arm,id,attempts:attempted.length,sources:participants.length,email:participants.includes('email'),
      withdrawn:withdrawn!==undefined,priorSupport,ms:+ms.toFixed(3),...evaluation}
    console.log(JSON.stringify(row))
    return row
  })
  for(const arm of arms){
    const all=scored.filter(r=>r.arm===arm)
    for(const [sample,group] of [['all',all],['transfer',all.slice(3)]] as const){
      const sum=(field:'attempts'|'sources'|'score'|'ms')=>group.reduce((n,r)=>n+r[field],0)
      console.log(JSON.stringify({arm,sample,n:group.length,passed:group.filter(r=>r.passed).length,
        meanScore:+(sum('score')/group.length).toFixed(4),requests:sum('attempts'),sources:sum('sources'),
        email:group.filter(r=>r.email).length,withdrawals:group.filter(r=>r.withdrawn).length,
        simulated:true,modelCalls:0,ms:+sum('ms').toFixed(3)}))
    }
  }
}
