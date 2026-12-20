import { roles, titles, type Role } from './workshop-community.ts'
import { requireThat } from '../src/policy.ts'

type Arm='email'|'planetary'
type Round={arm:Arm,completed:boolean,outcome:string,elapsedMs:number,reportedMs:number}
const fields=['setup','active','thinkingAndReplying','waiting','interruptions','messagesSent','help','cents'] as const
type Reading=Record<typeof fields[number],number|null>
type Sheet=Record<Role,Reading>

// No text fields or identifiers. A blank sheet is not zero effort.
export function reading(line:string,elapsedMs:number):Reading{
  const parts=line.trim()?line.trim().split(/\s+/):fields.map(()=>'?')
  requireThat(parts.length===fields.length&&parts.every(v=>/^(?:\?|[0-9]{1,6})$/.test(v)))
  const result=Object.fromEntries(fields.map((f,i)=>[f,parts[i]==='?'?null:Number(parts[i])])) as Reading
  const {setup,active,thinkingAndReplying,waiting}=result
  requireThat(active===null||thinkingAndReplying===null||thinkingAndReplying<=active)
  // Three durations rounded to whole seconds. Thinking is already in active.
  requireThat((setup??0)+(active??thinkingAndReplying??0)+(waiting??0)<=Math.ceil(elapsedMs/1000)+1)
  return result
}

export function effort(rows:(Round&{sheet?:Sheet})[]){
  return (['email','planetary'] as const).map(arm=>{
    const rounds=rows.filter(r=>r.arm===arm)
    const completed=rounds.filter(r=>r.completed).length
    const sum=(values:(number|null|undefined)[])=>values.length&&values.every(v=>typeof v==='number')
      ?values.reduce<number>((total,v)=>total+v!,0):null
    const byRole=roles.map(role=>{
      const readings=rounds.map(r=>r.sheet?.[role])
      const seconds=sum(readings.flatMap(r=>[r?.setup,r?.active]))
      const totals=Object.fromEntries(fields.map(f=>[f,sum(readings.map(r=>r?.[f]))])) as Reading
      return {role,seconds,...totals}
    })
    const personSeconds=sum(byRole.map(r=>r.seconds))
    return {arm,attempts:rounds.length,completed,personSeconds,
      secondsPerCompletion:completed&&personSeconds!==null?personSeconds/completed:null,byRole}
  })
}

// Enter observer totals only after both clocks have stopped. Never prompt for
// more data after a refusal or disclosure. Abort discards the entire entry.
export async function collectEffort(rounds:Round[],ask:(prompt:string)=>Promise<string>){
  if(rounds.length!==2||rounds.some(r=>['declined','stopped','disclosure'].includes(r.outcome)))return
  const rows=[]
  for(const round of rounds){
    const sheet={} as Sheet
    for(const role of roles){
      const line=await ask(round.arm+' · '+titles[role]+
        ' · Seconds for setup, active work, thinking and replying within active work, waiting. Then counts of interruptions, messages sent, help interventions and cost in cents. Separate with spaces. Use ? for unknown, blank to skip or stop to discard.')
      if(/^(stop|withdraw|declined|disclosure)$/i.test(line))return
      try{sheet[role]=reading(line,round.reportedMs)}
      catch{return}
    }
    rows.push({...round,sheet})
  }
  return effort(rows)
}
