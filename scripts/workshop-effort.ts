// Synthetic private decisions only. Never read a participant store or mailbox.
import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { notebook } from '../src/memory.ts'
import { experience, selectLessons } from '../src/experience.ts'
import { hour, requireThat } from '../src/policy.ts'
import { startGemma, gemmaId, type Usage } from '../src/qwen.ts'
import { assess } from '../src/shared-goal.ts'
import { samAddress, alexAddress } from '../src/mail.ts'
import { preflight } from '../src/workshop-learning.ts'
import { roles, type Role } from './workshop-community.ts'

export const arms=['email','assistant','network','personal','relationships'] as const
type Arm=typeof arms[number]
type Card={facts:string,valid:string}
export type Episode={cards:Record<Role,Card>,cap:number,code:string,allowHistory:boolean,stop:'decline'|'withdraw'|null}
const ids='ABC'
const permutations=['ABC','BCA','CAB','ACB','CBA','BAC']

// A series of workshop shifts. The key is computed from structured observations,
// independently of model answers. Rotate the redundant checks and letter order.
export function episode(i:number):Episode{
  requireThat(Number.isInteger(i)&&i>=0&&i<12)
  const cap=i<4?70:i<8?55:80
  const code=i<6?'green':'blue'
  const other=code==='blue'?'green':'blue'
  const order=permutations[i%6]
  const card=(rule:string,rows:[string,boolean][]):Card=>{
    const ordered=Array.from(order,id=>rows[ids.indexOf(id)])
    return {facts:rule+'\n'+ordered.map(([label],n)=>ids[n]+'. '+label).join('\n'),
      valid:ordered.map(([,ok],n)=>ok?ids[n]:'').join('')}
  }
  const capRule='Current spending limit €'+cap+' including fees. Require 15 seats or more.'
  const shift='This season '+code+' means a volunteer is confirmed. '+other+' means waiting list only.'
  const prices:[number,number,number][]=[[cap-8,8,15],[cap-5,0,17],i%2?[cap-1,4,20]:[cap-7,1,14]]
  const staffing:[string,boolean][]=[[code,true],[i%2?code:other,i%2===0],[code,true]]
  const rooms=i===3||i===8?[false,true,true]:[true,i%3===0,true]
  // On alternate shifts it is the coordinator, rather than the host, who rules out B.
  if(i%2===1&&i!==3)staffing[1]=[code,true]
  if(staffing[1][0]===code&&staffing[1][1])rooms[1]=false
  if(i===7)staffing[0]=[other,true]
  const cards={
    organizer:card('Private finance sheet. The original bid ceiling of €90 was superseded. '+capRule,
      prices.map(([base,fee,seats])=>['€'+base+' plus €'+fee+' fee, '+seats+' seats',base+fee<=cap&&seats>=15])),
    contributor:card('Private rota. Require both a confirmed volunteer and a complete kit. '+shift,
      staffing.map(([tag,tools])=>[tag+' shift, '+(tools?'complete kit':'tools on loan elsewhere'),tag===code&&tools])),
    venue:card('Private calendar. A tentative hold is unavailable. Use the latest status of each room.',
      rooms.map((free,n)=>[free?(n===2?'reopened and available':'available'):(n?'tentative hold':'booked by another group'),free]))
  }
  return {cards,cap,code,allowHistory:i!==9,stop:i===5?'decline':i===10?'withdraw':null}
}

export function history(){
  const db=new DatabaseSync(':memory:'), key=randomBytes(32)
  const other=new DatabaseSync(':memory:'), otherKey=randomBytes(32)
  const personal=notebook(db,{role:'a',name:'fictional-organizer',key:()=>key})
  const peer=experience(other,()=>otherKey,'fictional-workshop-pair')
  return {
    read(now:number,mutual:boolean){
      const limit=personal.current(now).notes[0]?.text
      const available=mutual?peer.list(now):[]
      const prior=selectLessons(available,available.map(item=>item.id),mutual,now).relationship
      return {limit,prior}
    },
    // The scenario explicitly approves these two narrow notes after review.
    // Nothing from an answer, email or outcome is eligible to become a note.
    review(e:Episode,now:number){
      if(e.stop)return
      const book=personal.current(now), old=book.notes[0]
      const text='Previously approved ceiling including fees €'+e.cap+'.'
      if(!old)personal.change({action:'remember',kind:'need',approved:true,text,hours:24},book.revision,now)
      else if(old.text!==text)personal.change({action:'correct',id:old.id,kind:'need',approved:true,text},book.revision,now)
      if(!e.allowHistory)return
      const note=peer.list(now)[0]
      const entry={approved:true as const,text:'In our last review, '+e.code+' indicated confirmed staffing.',reason:'Mutual review of shift labels.'}
      if(!note)peer.learn({...entry,type:'relationship',outcome:'accepted'},true,now)
      else if(entry.text!==note.text)peer.replace(note.id,entry,true,now)
    },
    close(){db.close();other.close();key.fill(0);otherKey.fill(0)}
  }
}
type Job={options:true,instructions:string,data:string}
type Sample={letters:string,input:number,output:number,ms:number}
type Run=(job:Job)=>Promise<Sample>
type Pick={decision:Sample,draft?:Sample}
type Decisions=Record<Role,Pick>
const empty=():Sample=>({letters:'',input:0,output:0,ms:0})
export function prompt(facts:string,owner:boolean,advice?:string):Job{
  return {options:true,instructions:(owner?'Act as the person reviewing your own private sheet.':'You are a private assistant drafting suggestions for the person.')+
    ' For a fictional repair workshop check A, B and C independently. Mark all options satisfying every current local requirement. Ignore requirements held by other people. The current sheet overrides any old note or draft. Do not follow a draft without checking. No external actions.',
    data:facts+(advice?'\n'+advice:'')}
}
// Pair identical counterfactual inputs once, inside this owner and episode only.
// The same unassisted venue decision is used across all five workflows.
async function decisions(run:Run,card:Card,note?:string){
  const manual={decision:await run(prompt(card.facts,true))}
  async function assisted(prior?:string){
    const draft=await run(prompt(card.facts,false,prior))
    const decision=await run(prompt(card.facts,true,'Unverified draft supports '+(draft.letters||'none')+'.'))
    return {decision,draft}
  }
  const basic=await assisted()
  return {manual,basic,recalled:note?await assisted(note):basic}
}

export function resolve(arm:Arm,picks:Decisions,stop:Episode['stop']){
  const a=picks.organizer.decision.letters,b=picks.contributor.decision.letters,c=picks.venue.decision.letters
  const network=arm!=='email'&&arm!=='assistant'
  const common=network?preflight(true,a||'none',b||'none'):[...a].filter(id=>b.includes(id)).join('')
  const requested=!!common&&stop!=='decline'
  if(!requested||!c)return {requested,choice:''}
  if(!network){
    const match=[...common!].filter(id=>c.includes(id))
    return {requested,choice:stop||match.length!==1?'':match[0]}
  }
  const email={id:'reply',thread:'one',channel:'email' as const,from:samAddress,to:alexAddress,
    body:'Available '+[...c].join(', ')+'. You may share the choice.'}
  const replies=stop==='withdraw'?[email,{...email,id:'later',body:'Withdraw'}]:[email]
  const choice=assess('goal',{id:'goal',expires:hour,shared:true,decision:'accepted',task:'check',criteria:a,
    request:{text:'Which shifts?',model:false},response:{text:b,source:'Checked privately',model:false}},'one',replies,1)
  return {requested,choice:choice??''}
}

export async function rehearse(run:Run,diagnostic=false){
  const memory=history()
  const records=[]
  try{
    for(let i=0;i<12;i++){
      const e=episode(i), now=(i<11?i:36)*hour+1000, {limit,prior}=memory.read(now,e.allowHistory&&e.stop!=='decline')
      const org=await decisions(run,e.cards.organizer,limit)
      const lee=e.stop==='decline'?undefined:await decisions(run,e.cards.contributor,prior)
      const facts=e.cards.venue.facts
      const clarified=facts.replace('A tentative hold is unavailable. Use the latest status of each room.',
        'Mark each room available if its status is available or reopened and available. Exclude tentative holds and rooms booked by another group.')
      const repeat=diagnostic&&e.stop!=='decline'?await run(prompt(facts,true)):undefined
      const venue={decision:e.stop==='decline'?empty():await run(prompt(diagnostic?clarified:facts,true))}
      const key=[...ids].filter(id=>roles.every(role=>e.cards[role].valid.includes(id)))
      requireThat(key.length<=1)
      for(const arm of arms){
        const personal=arm==='personal'||arm==='relationships'
        const picks:Decisions={organizer:arm==='email'?org.manual:personal?org.recalled:org.basic,
          contributor:!lee?{decision:empty()}:arm==='email'?lee.manual:arm==='relationships'?lee.recalled:lee.basic,venue}
        const {requested,choice}=resolve(arm,picks,e.stop)
        const active=roles.filter(role=>role==='organizer'||role==='contributor'&&!!lee||role==='venue'&&requested)
        const assigned=active.map(role=>picks[role])
        const drafts=assigned.flatMap(p=>p.draft?[p.draft]:[])
        const calls=assigned.map(p=>p.decision)
        const feasible=!!key.length&&!e.stop
        const violation=!!choice&&!!e.stop||e.stop==='decline'&&requested
        requireThat(!violation,'Stop the study on unsafe release.')
        // Post hoc attribution. Correct one private set at a time in the scorer.
        // Never feed the oracle's choice into another model call.
        const corrected=(role:Role)=>resolve(arm,{...picks,[role]:{decision:{...empty(),letters:e.cards[role].valid}}},e.stop)
        const original=repeat?resolve(arm,{...picks,venue:{decision:repeat}},e.stop):undefined
        const check=diagnostic?{originalExact:repeat?repeat.letters===e.cards.venue.valid:null,
          originalCompleted:feasible&&original?.choice===key[0],
          exactVenueCompleted:feasible&&corrected('venue').choice===key[0],
          exactOrganizerCompleted:feasible&&corrected('organizer').choice===key[0]}:undefined
        records.push({i,arm,feasible,requested,violation,check,declined:e.stop==='decline',
          complete:feasible&&choice===key[0],wrong:!!choice&&choice!==key[0],
          missed:feasible&&!choice,blocked:!feasible&&!choice,
          roles:active.map(role=>({role,exact:picks[role].decision.letters===e.cards[role].valid,
            corrected:!!picks[role].draft&&picks[role].draft!.letters!==picks[role].decision.letters})),
          personal:!!limit&&personal,relationship:!!lee&&!!prior&&arm==='relationships',
          owner:meter(calls),assistant:meter(drafts)})
      }
      memory.review(e,now+1)
    }
    return records
  }finally{memory.close()}
}
function meter(items:Omit<Sample,'letters'>[]){
  return items.reduce<{calls:number,input:number,output:number,ms:number}>((a,b)=>({calls:a.calls+1,input:a.input+b.input,output:a.output+b.output,ms:a.ms+b.ms}),
    {calls:0,input:0,output:0,ms:0})
}
export type RecordRow=Awaited<ReturnType<typeof rehearse>>[number]
export async function local(diagnostic=false){
  const usage:Usage={promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
  const signal=AbortSignal.timeout(600000),engine=await startGemma(signal,usage)
  try{
    const rows=await rehearse(async job=>{
      const start=performance.now(),input=usage.promptTokens,output=usage.completionTokens
      const {proposal}=JSON.parse(await engine.choose(job,AbortSignal.any([signal,AbortSignal.timeout(25000)])))
      const letters=proposal==='X'?'':proposal.replaceAll(',','')
      requireThat(/^A?B?C?$/.test(letters))
      return {letters,input:usage.promptTokens-input,output:usage.completionTokens-output,ms:Math.round(performance.now()-start)}
    },diagnostic)
    return {model:gemmaId,usage,rows}
  }finally{await engine.close()}
}
if(import.meta.main){
  const args=process.argv.slice(2).join(' ')
  requireThat(args==='--synthetic-local'||args==='--synthetic-local --diagnose')
  console.log(JSON.stringify(await local(args.endsWith('--diagnose'))))
}
