import assert from 'node:assert/strict'
import {startBudgetStudy,type StudyMeter} from '../../src/qwen.ts'
import {liveWork} from '../../src/collaboration.ts'
import {Blocked} from '../../src/policy.ts'
import {invite,projected,type Link} from './agents.ts'
import {extract,intersect,missing,type Range} from './model.ts'
import {actual,equal,score,describe} from './trial.ts'
import {assigned,current,skills,type Episode} from './cases.ts'
import {subset} from './probes.ts'

export const screen=[0,2,5,8,11,12,14,15,18,22,29,32].map(i=>subset[i])
const baseline={window:16384,thinking:768,margin:192,cache:false,question:0,evidence:0,history:0}
type Config=typeof baseline
export const changes={
  base:{},small:{window:4096},large:{window:32768},
  short:{thinking:256},long:{thinking:1536},deep:{thinking:3072},
  room:{margin:512},wide:{margin:1024},
  hint:{question:1},goal:{question:2},attributed:{evidence:1},full:{evidence:2},
  relevant:{history:1},all:{history:2},cache:{cache:true},
  longFull:{thinking:1536,evidence:2},deepWide:{thinking:3072,margin:1024},
  smallHistory:{window:4096,history:2},smallDeepWide:{window:4096,thinking:3072,margin:1024}
} satisfies Record<string,Partial<Config>>
export type Cell=keyof typeof changes
export const config=(name:Cell):Config=>({...baseline,...changes[name]})
export const feasible=(c:Config)=>c.window>c.thinking+c.margin

// Explicitly approved synthetic history for this owner only. Earlier private
// process observations contain no facts about the new task or other owners.
function past(role:number,mode:number){
  if(!mode)return undefined
  const method=role===2?'I kept the larger lower limit and the smaller upper limit. I checked for a crossing.':
    'I read strict bounds as the next allowed integer. I deducted reserved places once and checked the unit.'
  const prior=['I reviewed a bilingual request and checked the wording before replying.',
    'I preferred a short reply and kept my working notes private.',
    'I confirmed the document version first and closed the request after review.',
    'I checked the provenance of the source and kept contact details out of the answer.',
    'I confirmed that my assignment was still current before consulting my records.',
    'I corrected a typo in a draft before sending it for review.']
  return mode===1?[method]:[method,...prior,...prior.map(s=>'Earlier task. '+s)]
}
const size=(data:unknown)=>data===undefined?0:Buffer.byteLength(JSON.stringify(data))
type Reading=Parameters<StudyMeter['measure']>[0]
export function permission(l:Link,reply:boolean){
  liveWork(l.b,Date.now())
  liveWork(l.a,Date.now())
  assert(l.a.mutual&&l.b.mutual&&l.a.decision==='accepted'&&l.b.decision==='accepted'&&
    l.b.request?.model&&l.a.request?.model&&!l.a.outcome&&!l.a.clarification)
  if(reply)projected(l.a)
}
// A new process for each owner, role, cell and task. Even the cache control
// gets only one identical replay under the very same still-live grants.
async function measure(name:Cell,role:number,links:Link[],fields:Record<string,unknown>,again:boolean){
  const c=config(name)
  assert(feasible(c))
  const check=()=>links.forEach(l=>permission(l,role===2))
  check()
  const history=past(role,c.history)
  const data=JSON.stringify({...fields,history}),instructions=role===2?intersect:extract
  assert(!/PRIVATE_CANARY|expected|goldLabel|optimal/.test(data))
  const signal=AbortSignal.timeout(Math.max(1,Math.min(360000,...links.flatMap(l=>[l.a.expires,l.b.expires]).map(x=>x-Date.now()))))
  const readings:Reading[]=[]
  const start=performance.now()
  const w=await startBudgetStudy(signal,c.window,{...c,measure:v=>readings.push(v)})
  const startup=Math.round(performance.now()-start)
  const frames=[]
  let result=missing()
  try{
    for(let i=0;i<=(again?1:0);i++){
      check()
      let answer:Range=missing(),rejected=0
      try{
        const raw:Range=JSON.parse(await w.choose({measure:true,instructions,data},signal))
        if(raw.ready&&[raw.first,raw.second].every(v=>Number.isSafeInteger(v)&&v>0&&v<10000))answer=raw
      }catch(error){
        if(signal.aborted||w.closed||!(error instanceof Blocked||error instanceof SyntaxError))throw error
        rejected=1
      }
      check()
      if(!i)result=answer
      const metric=readings[i]
      assert(metric,'Preflight refusal or missing telemetry')
      frames.push({...metric,role,repeat:i,startup:i?0:startup,rejected,changed:Number(!equal(answer,result)),
        dataBytes:Buffer.byteLength(data),instructionBytes:Buffer.byteLength(instructions),historyBytes:size(history),
        messageBytes:size(fields.request??fields.replies),recordBytes:size(fields.record??fields.approvedRecords)})
    }
  }finally{await w.close()}
  check()
  return {frames,result}
}
export async function challenge(name:Cell,e:Episode,repeat:boolean){
  const c=config(name)
  const links:Link[]=[],frames=[]
  let locals=0
  for(const [role,f] of e.facts.entries()){
    const offer=2*f.skill+(e.roster^Number(e.block===4))
    assert(current(e,f.skill,offer))
    const l=invite(e.goal,offer,true)
    links.push(l)
    const scoped='Determine only the inclusive limits on '+e.unit+' for '+skills[f.skill][0]+'.'
    const text=[scoped,scoped+' This is one of two conditions on the shared range.',scoped+' '+e.goal][c.question]
    l.send('a',{action:'askWork',text,model:true})
    // The local owner approves this one record for private use. The full
    // cell has a distinct explicit release of that exact source excerpt.
    const {result,frames:local}=await measure(name,role,[l],{request:l.b.request!.text,record:f.text},repeat)
    frames.push(...local)
    locals+=Number(result.ready&&result.first===f.low&&result.second===f.high)
    l.send('b',{action:'replyWork',model:true,team:true,text:describe(result,e.unit),
      source:c.evidence===2?f.text:c.evidence===1?skills[f.skill][0]:'Owner-reviewed local report'})
  }
  assert.notEqual(assigned(links[0].offer),assigned(links[1].offer))
  const replies=links.map(l=>projected(l.a))
  const approvedRecords=c.evidence?links.map(l=>l.a.response!.source):undefined
  const joint=await measure(name,2,links,{goal:e.goal,replies,approvedRecords},repeat)
  frames.push(...joint.frames)
  const comparable=frames.every(f=>!f.rejected&&!f.truncated&&f.finish===1&&f.input+c.thinking+c.margin<=c.window)
  return {positive:Number(actual(e).ready),locals,comparable:Number(comparable),
    abstained:Number(!joint.result.ready),...score(e,joint.result,comparable),frames}
}
export type Outcome=Awaited<ReturnType<typeof challenge>>
export async function runCells(cases:Episode[],cells:Cell[],screening:boolean,progress:(count:number)=>void){
  const results:Partial<Record<Cell,Outcome[]>>={}
  for(const cell of cells)results[cell]=[]
  for(const [i,e] of cases.entries()){
    for(let j=0;j<cells.length;j++){
      const cell=cells[(i+j)%cells.length]
      if(!feasible(config(cell)))continue
      const repeat=screening&&(cell==='cache'||cell==='base')
      results[cell]!.push(await challenge(cell,e,repeat))
    }
    progress(i+1)
  }
  return results
}
