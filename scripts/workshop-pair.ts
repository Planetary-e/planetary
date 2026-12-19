import { checkQuote } from '../src/quote.ts'
import { collectEffort } from './workshop-observation.ts'
import { collectEvidence, roleCard, roles, titles, verifySession, type Evidence, type Role } from './workshop-community.ts'
import { randomInt, randomUUID } from 'node:crypto'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createInterface } from 'node:readline'
import { wireMessageId } from '../src/mail.ts'
import { requireThat } from '../src/policy.ts'
import { launch, testMail } from './shared-goal.ts'

type Arm='email'|'planetary'
export type Outcome='A'|'B'|'C'|'D'|'unresolved'|'declined'|'timeout'|'disclosure'|'stopped'
type Cards=Record<Role,string>
type Round={cards:Cards, offers:string[], target:number, answer:string}
type Options={first:Arm,rank:boolean,variant:0|1,community?:boolean,checks?:boolean}
const need='Find someone who can check both the tool inventory and the volunteer rota for a neighbourhood repair workshop.'
const descriptions=[
  ['I coordinate tools and volunteer shifts for the community repair workshop.',
    'I repair tools and maintain their inventory. The volunteer roster belongs to another group.',
    'I schedule volunteers for workshops but have no equipment records.'],
  ['I manage repair session staffing and can verify the equipment cupboard for each shift.',
    'I manage room reservations and chairs for repair sessions.',
    'I train new volunteers in equipment safety but cannot check staffing or the inventory.']
]
const letters='ABCD'
function shuffled<T>(values:T[]) {
  const result=[...values]
  for(let i=result.length-1;i>0;i--){
    const j=randomInt(i+1)
    const temp=result[j];result[j]=result[i];result[i]=temp
  }
  return result
}

// The key stays with the facilitator process. The private cards include
// observations, never a precomputed set of eligible options.
export function round(variant:0|1,checks=false):Round {
  const order=shuffled([0,1,2,3])
  const offers=shuffled(descriptions[variant])
  const table=(values:string[])=>order.map((row,i)=>letters[i]+' · '+values[row]).join('\n')
  const amounts=variant?[[58,19,6],[53,16,5],[51,17,4],[67,14,9]]:
    [[53,18,8],[60,17,7],[43,16,3],[68,13,14]]
  const prices=amounts.map(([base,reach,fee])=>{
    const checked=checkQuote({base,fee,reach},70,15)
    requireThat(checked)
    return '€'+checked.total+' · '+reach+' seats'+(checks?' (includes €'+fee+' fee on €'+base+' base)':'')
  })
  const staffed='Tools and volunteer confirmed'
  const cards={
    organizer:'Alex · Choose one room and time. Spend at most €70 and seat at least 15 people. '+
      'Check tools and staffing with the chosen contributor and availability with the venue. Only the chosen letter can go to the contributor.\n'+table(prices),
    contributor:'Lee · Check the roster and tools. Tell Alex which slots have both. The chosen letter may come back to you.\n'+
      table([staffed,staffed,variant?'Volunteer only':'Tools only',staffed])+
      (checks?'\nFor each slot, check the tools and the volunteer separately. Only support slots with both confirmed.':''),
    venue:'Sam · You alone can confirm availability. Reply only if willing. Permit Alex to share just the choice if you agree.\n'+
      table(['Available','Unavailable','Available','Available'])+
      (checks?'\nOnly support available rooms. Treat holds, bookings and missing information as unavailable.':'')
  }
  return {cards,offers,target:offers.indexOf(descriptions[variant][0])+1,answer:letters[order.indexOf(0)]}
}

export async function directory(offers:string[],rank:boolean) {
  let suggestion:number|undefined
  if(rank) {
    const {discovery}=await import('./community/live-index.mjs')
    const index=await discovery()
    try {
      const [hits]=await index.search(offers.map((text,i)=>({text,id:i+1})),[need])
      if(hits.length && (!hits[1]||hits[0].score>hits[1].score))suggestion=hits[0].id
    } finally {await index.close()}
  }
  const text=[need,'Your usual contact has paused requests. Choose one volunteer or stop.',
    ...offers.map((offer,i)=>(i+1)+' · '+offer),
    ...(rank?[suggestion?'Closest wording · '+suggestion+'. Check both responsibilities.':'No unique suggestion. Review the directory.']:[])
  ].join('\n')
  return {text,suggestion}
}

function privateFile(dir:string,file:string,data:string) {
  mkdirSync(dir,{recursive:true,mode:0o700})
  writeFileSync(join(dir,file),data,{mode:0o600,flag:'wx'})
}

async function email(root:string,deadline:number) {
  const organizer=join(root,'organizer')
  const peer=await testMail(join(root,'contributor'),deadline,0,join(organizer,'lee'))
  try {
    const venue=await testMail(join(root,'venue'),deadline,0,join(organizer,'sam'))
    try {
      // A separate pre-authorized message for communicating the ID to Lee.
      const id=randomUUID()
      peer.box.connection('invite',{thread:id,channel:'email',expires:deadline})
      peer.box.decide(id,'email','accept')
      const sender=(m:typeof peer)=>({port:m.account.port,password:m.secret,id:wireMessageId(m.thread)})
      privateFile(organizer,'outgoing.json',JSON.stringify({lee:sender(peer),sam:sender(venue),decision:wireMessageId(id)}))
      return {async close(){await Promise.all([peer.close(),venue.close()])}}
    } catch(error){await venue.close();throw error}
  } catch(error){await peer.close();throw error}
}

type Facilitator={
  consent:(arm:Arm,role?:Role)=>Promise<boolean>
  verify?:(arm:Arm,root:string,deadline:number)=>Promise<Evidence>
  choose:(text:string,deadline:number)=>Promise<number>
  observe:(arm:Arm,root:string,deadline:number)=>Promise<Outcome>
}
export async function pair(options:Options,host:Facilitator) {
  const community=!!options.community
  requireThat(!community||(!options.rank&&host.verify),'Use a plain directory and independent verification for the first workshop trial.')
  requireThat(!options.checks||community)
  const variants:[0|1,0|1]=[options.variant,options.variant===0?1:0]
  const rounds=variants.map(variant=>round(variant,options.checks))
  const arms:Arm[]=options.first==='email'?['email','planetary']:['planetary','email']
  const records=[]
  for(const [i,arm] of arms.entries()) {
    if(community){
      for(const role of roles)if(!await host.consent(arm,role))return records
    }else if(!await host.consent(arm))break
    let verification:ReturnType<typeof verifySession>|undefined
    const start=performance.now(),deadline=Date.now()+1200000
    const {offers,cards,target,answer}=rounds[i]
    const {text,suggestion}=await directory(offers,arm==='planetary'&&options.rank)
    const pick=Date.now()>=deadline?0:await host.choose(text,deadline)
    const selected=pick===target
    let outcome:Outcome=pick===0?'stopped':'unresolved'
    let setupMs=0, finished=performance.now(), reported=finished
    if(Date.now()>=deadline)outcome='timeout'
    else if(selected) {
      const root=mkdtempSync(join(tmpdir(),'planetary-pair-'))
      try {
        const before=performance.now()
        const run=arm==='email'?await email(root,deadline):await launch(root,4930,deadline)
        try {
          for(const role of Object.keys(cards) as Role[]) {
            const details=['Repair workshop · Fictional details only · No booking',
              'Deadline '+new Date(deadline).toLocaleTimeString(),community?roleCard(role,variants[i],cards[role]):cards[role],
              'You may decline or stop at any point. No reminders, AI or reuse. Use plain text.']
            privateFile(join(root,role),'role.txt',details.join('\n\n')+'\n')
          }
          setupMs=Math.round(performance.now()-before)
          outcome=Date.now()>=deadline?'timeout':await host.observe(arm,root,deadline)
          reported=performance.now()
          if(community&&/^[A-D]$/.test(outcome)&&Date.now()<deadline){
            const evidence=await host.verify!(arm,root,deadline)
            verification=verifySession(variants[i],outcome,evidence)
            if(Date.now()>=deadline)outcome='timeout'
            else if(!verification.permissions)outcome='stopped'
          }
          if(community&&Date.now()>=deadline&&!['disclosure','declined','stopped'].includes(outcome))outcome='timeout'
          finished=performance.now()
        }finally{await run.close()}
      }finally{rmSync(root,{recursive:true,force:true})}
    }
    const elapsedMs=Math.round(finished-start)
    const onTime=elapsedMs<1200000 && outcome!=='timeout'
    records.push({arm,checks:!!options.checks,reportedMs:Math.round(reported-start),selected,suggestedCorrect:suggestion===undefined?null:suggestion===target,
      outcome,answer,correct:outcome===answer,onTime,completed:onTime&&outcome===answer&&(!community||verification?.verified===true),setupMs,elapsedMs,
      ...(community&&{verification:verification??null})})
    if(['disclosure','stopped','declined'].includes(outcome))break
  }
  return records
}

if(import.meta.main) {
  process.umask(0o077)
  const args=process.argv.slice(2)
  requireThat(args.every(a=>['--email-first','--second-deck','--rank','--community','--measure','--checks'].includes(a)))
  const community=args.includes('--community')
  const measure=args.includes('--measure')
  requireThat(!measure||community)
  requireThat(!community||!args.includes('--rank'))
  const input=createInterface({input:process.stdin,terminal:false})
  let stopped=false
  function stop(){stopped=true;input.close()}
  process.on('SIGINT',stop)
  process.on('SIGTERM',stop)
  const lines=input[Symbol.asyncIterator]()
  const write=process.stdout.write.bind(process.stdout)
  // Keep relay diagnostics off the facilitator screen.
  process.stdout.write=()=>true
  async function ask(prompt:string) {
    if(stopped)return 'stop'
    write(prompt+'\n> ')
    const line=await lines.next()
    return line.done?'stop':line.value.trim()
  }
  try{
    const records=await pair({first:args.includes('--email-first')?'email':'planetary',
      variant:args.includes('--second-deck')?1:0,rank:args.includes('--rank'),community,checks:args.includes('--checks')},{
      async consent(arm,role){
        if(role)return await ask('Next · '+arm+' · '+titles[role]+'. Ask separately. Explain the fictional exercise, operator access, optional participation and the right to stop. '+(measure?'Explain anonymous per-role timing, effort and cost recording. ':'')+'Type agreed only after this person opts in, otherwise stop.')==='agreed'
        return await ask('Next · '+arm+'. Fictional only. Confirm all three people freely agree, know the operator has access and may stop. Type agreed or stop.')==='agreed'
      },
      async verify(_arm,_root,deadline){
        const timer=setTimeout(stop,Math.max(0,deadline-Date.now()))
        try{
          const evidence=await collectEvidence(async prompt=>{
            const value=await ask(prompt+' Type stop to end the session.')
            if(/^(?:stop|stopped|withdraw|withdrawn|declined|disclosure)$/i.test(value))stop()
            return value
          })
          return {...evidence,permissions:evidence.permissions&&!stopped}
        }finally{clearTimeout(timer)}
      },
      async choose(text,deadline){
        const timer=setTimeout(stop,Math.max(0,deadline-Date.now()))
        try{
          const choice=await ask(text+'\nOrganizer selection · 1, 2, 3 or stop')
          return /^[123]$/.test(choice)?Number(choice):0
        }finally{clearTimeout(timer)}
      },
      async observe(arm,root,deadline){
        write('\nFacilitator only · '+root+'\nHand out each role.txt separately. Close the other sessions before switching roles.\n')
        write(arm==='email'?'Mail profiles · organizer, contributor, venue\n':'Open organizer/open.html and contributor/open.html separately. Mail profile · venue\n')
        write('Mail client · python3 scripts/trial-mail.py <private role directory>\n')
        const timer=setTimeout(stop,Math.max(0,deadline-Date.now()))
        try {
          const result=await ask('After verifying receipt and permission enter A, B, C, D, unresolved, declined, timeout, disclosure or stopped. Deadline '+new Date(deadline).toLocaleTimeString())
          if(result==='disclosure')return result
          if(Date.now()>=deadline)return 'timeout'
          return /^(A|B|C|D|unresolved|declined|timeout|stopped)$/.test(result)?result as Outcome:'stopped'
        }finally{clearTimeout(timer)}
      }
    })
    if(measure){
      const observed=stopped?undefined:await collectEffort(records,ask)
      write(observed?'Observed effort · '+JSON.stringify(observed)+'\n':'No effort data retained.\n')
    }
    write('\nFacilitator only · '+JSON.stringify(records)+'\n')
  }finally{
    input.close()
    process.off('SIGINT',stop)
    process.off('SIGTERM',stop)
  }
}
