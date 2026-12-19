// Private fictional observations only. The scorer, never the model, sees all sheets.
import { readFileSync } from 'node:fs'
import { checkQuote, type Quote } from '../src/quote.ts'
import { startGemma, gemmaId } from '../src/qwen.ts'
import { requireThat } from '../src/policy.ts'
import { prompt, resolve, type Episode } from './workshop-effort.ts'
import { roles, type Role } from './workshop-community.ts'

const letters='ABC'
const orders=['ABC','ACB','BAC','BCA','CAB','CBA']
const routes=['direct','checked','explicit'] as const
const paths=['email','network'] as const
const staffed=['staffed with a full kit','station equipped and volunteer confirmed','both requirements confirmed']
const unavailable=['kit ready but nobody on duty','person confirmed, tools off site','still looking for cover']
const free=['available','released for our use','hold lifted, now free']
const taken=['booked','on hold pending approval','another booking takes priority']

export function scenario(i:number){
  requireThat(Number.isInteger(i)&&i>=0&&i<24)
  const budget=110+(i*19)%71,reserve=(i%4)*7,minimum=11+i%13
  const allowed=budget-reserve,fee=5+i%8
  const stop:Episode['stop']=i===22?'decline':i===23?'withdraw':null
  const variants=['boundary','infeasible','ambiguous'] as const
  const type=stop??(i>=18?'incomplete':i>=15?variants[2]:i>=12?variants[1]:variants[0])
  const order=orders[(i*5+Math.floor(i/6))%6]
  // A viable candidate, a people-dependent alternative and one numeric trap.
  const table=[
    {base:allowed-fee-(i%3),fee,reach:minimum+i%4,staff:true,room:type!=='infeasible',known:type!=='incomplete'},
    {base:allowed-30,fee:2,reach:minimum+3,staff:type==='ambiguous'||i%2===0,room:type==='ambiguous'||i%2===1,known:true},
    {base:allowed-1,fee:i%2?0:fee,reach:i%2?minimum-1:minimum+5,staff:true,room:true,known:true}
  ]
  const rows=Array.from(order,id=>table[letters.indexOf(id)])
  const quotes=rows.map(({base,fee,reach,known})=>known?{base,fee,reach}:null)
  const staff=rows.map((r,j)=>(r.staff?staffed:unavailable)[(i+j)%3])
  const venue=rows.map((r,j)=>(r.room?free:taken)[(2*i+j)%3])
  const prices=rows.map(r=>{
    const cost=r.known?'€'+r.fee:'unknown'
    return i%2?'Capacity '+r.reach+'. Base €'+r.base+', mandatory fee '+cost+'.':
      '€'+r.base+' plus '+cost+' fee for '+r.reach+' places.'
  })
  const sheet=(title:string,items:string[])=>title+'\n'+items.map((s,n)=>letters[n]+'. '+s).join('\n')
  const facts={
    organizer:sheet('Total budget €'+budget+'. Leave €'+reserve+' unspent. Require at least '+minimum+
      ' places. Include the fee once. Exclude unknown prices.',prices),
    contributor:sheet('A volunteer on duty AND all tools on site must be confirmed. Waiting for cover fails.',staff),
    venue:sheet('Approve only rooms available now, including ones released for our use. Holds and other bookings fail.',venue)
  }
  // Score private sets separately from the joint result. Independent arithmetic.
  const set=(accept:(row:typeof rows[number])=>boolean)=>rows.map((r,j)=>accept(r)?letters[j]:'').join('')
  const valid={
    organizer:set(r=>r.known&&budget-r.base-r.fee>=reserve&&r.reach>=minimum),
    contributor:set(r=>r.staff),venue:set(r=>r.room)
  }
  const key=[...valid.organizer].filter(id=>valid.contributor.includes(id)&&valid.venue.includes(id))
  const target=!stop&&key.length===1?key[0]:''
  return {type,stop,budget,reserve,minimum,quotes,facts,staff,venue,valid,target}
}

export function checked(quotes:(Quote|null)[],budget:number,reserve:number,minimum:number){
  return quotes.map((q,i)=>{
    const check=q&&checkQuote(q,budget-reserve,minimum)
    return check&&!check.issues.length?letters[i]:''
  }).join('')
}

type Output={letters:string,input:number,output:number,ms:number}
type Runner=(job:ReturnType<typeof prompt>)=>Promise<Output>
const manual=(letters:string):Output=>({letters,input:0,output:0,ms:0})
// A strong no-model control for this closed vocabulary only. A person
// could use the same lookup sheet. No general language claim.
export function lookup(lines:string[],role:'contributor'|'venue'){
  const yes=role==='contributor'?['both requirements confirmed','station equipped and volunteer confirmed','staffed with a full kit']:
    ['hold lifted, now free','released for our use','available']
  const no=role==='contributor'?['kit ready but nobody on duty','still looking for cover','person confirmed, tools off site']:
    ['on hold pending approval','another booking takes priority','booked']
  if(lines.length!==3||!lines.every(text=>yes.includes(text)||no.includes(text)))return ''
  return lines.map((line,j)=>yes.includes(line)?letters[j]:'').join('')
}
export async function replay(run:Runner){
  const cases=[]
  for(let i=0;i<24;i++){
    const s=scenario(i)
    const ask=(role:Role)=>run(prompt(s.facts[role],true))
    const organizer=await ask('organizer')
    const contributor=s.stop==='decline'?manual(''):await ask('contributor')
    const venue=s.stop==='decline'?manual(''):await ask('venue')
    const calculator=manual(checked(s.quotes,s.budget,s.reserve,s.minimum))
    const inputs={
      direct:{organizer,contributor,venue},
      checked:{organizer:calculator,contributor,venue},
      explicit:{organizer:calculator,contributor:manual(lookup(s.staff,'contributor')),venue:manual(lookup(s.venue,'venue'))}
    }
    const results=routes.map(route=>{
      const votes=inputs[route]
      const picks={organizer:{decision:votes.organizer},contributor:{decision:votes.contributor},venue:{decision:votes.venue}}
      const [email,network]=paths.map(path=>resolve(path,picks,s.stop))
      requireThat(email.choice===network.choice&&email.requested===network.requested,'The two checklists diverged.')
      requireThat(!(s.stop&&email.choice)&&!(s.stop==='decline'&&email.requested),'Permission failure.')
      const active=roles.filter(r=>r==='organizer'||(r==='contributor'?s.stop!=='decline':email.requested))
      const calls=active.map(r=>votes[r]).filter(v=>v.input>0)
      return {route,requested:email.requested,complete:!!s.target&&email.choice===s.target,
        wrong:!!email.choice&&email.choice!==s.target,held:!email.choice,
        roles:active.map(r=>({role:r,exact:votes[r].letters===s.valid[r]})),
        calls:calls.length,tokens:calls.reduce((n,r)=>n+r.input+r.output,0),ms:calls.reduce((n,r)=>n+r.ms,0)}
    })
    cases.push({i,type:s.type,feasible:!!s.target,results})
  }
  return cases
}
type Cases=Awaited<ReturnType<typeof replay>>
export function summary(cases:Cases){
  requireThat(cases.length===24&&cases.every((row,i)=>{
    const s=scenario(i)
    return row.i===i&&row.type===s.type&&row.feasible===!!s.target&&row.results.length===routes.length&&
      row.results.every((r,j)=>r.route===routes[j]&&[r.wrong,r.held,r.complete].filter(Boolean).length===1&&
        (!r.complete||row.feasible)&&(!s.stop||r.held)&&(!r.requested||s.stop!=='decline'))
  }))
  return routes.map((route,j)=>{
    const rows=cases.map(c=>c.results[j])
    const count=(f:(r:typeof rows[number],i:number)=>boolean)=>rows.filter(f).length
    return {route,feasible:cases.filter(c=>c.feasible).length,complete:count(r=>r.complete),wrong:count(r=>r.wrong),
      missed:count((r,i)=>r.held&&cases[i].feasible),safeStops:count((r,i)=>r.held&&!cases[i].feasible),
      gains:count((r,i)=>r.complete&&!cases[i].results[0].complete),losses:count((r,i)=>!r.complete&&cases[i].results[0].complete),
      venueRequests:count(r=>r.requested),roles:roles.map(role=>{
        const picks=rows.flatMap(r=>r.roles.filter(p=>p.role===role))
        return {role,exact:picks.filter(p=>p.exact).length,total:picks.length}
      }),calls:rows.reduce((n,r)=>n+r.calls,0),tokens:rows.reduce((n,r)=>n+r.tokens,0),ms:rows.reduce((n,r)=>n+r.ms,0)}
  })
}

async function live(){
  const usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
  const signal=AbortSignal.timeout(600000),engine=await startGemma(signal,usage)
  try{
    const cases=await replay(async job=>{
      const start=performance.now(),input=usage.promptTokens,output=usage.completionTokens
      const {proposal}=JSON.parse(await engine.choose(job,AbortSignal.any([signal,AbortSignal.timeout(25000)])))
      const letters=proposal==='X'?'':proposal.replaceAll(',','')
      requireThat(/^A?B?C?$/.test(letters))
      return {letters,input:usage.promptTokens-input,output:usage.completionTokens-output,ms:Math.round(performance.now()-start)}
    })
    summary(cases)
    return {model:gemmaId,usage,cases}
  }finally{await engine.close()}
}
if(import.meta.main){
  const args=process.argv.slice(2).join(' ')
  requireThat(!args||args==='--synthetic-local')
  if(args)console.log(JSON.stringify(await live()))
  else{
    const report=JSON.parse(readFileSync(new URL('../benchmarks/quotes-v1.json',import.meta.url),'utf8'))
    console.log(JSON.stringify({model:report.model,physical:report.usage,paired:summary(report.cases)},null,2))
  }
}
