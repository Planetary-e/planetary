// Fixed fictional probes. A and D run the Mac dispatcher. B and C are research
// comparators only. No UI, audio, grant, network tool or owner store is attached.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {dispatch,triage,parseRoute,contextualIntake,answerChat,type Role,type Outcome} from '../src/dispatch.ts'
import {piLoop} from '../src/eight/pi-loop.ts'
import {projectWork} from '../src/eight/work.ts'
import {arithmetic,calculate} from '../src/task-tool.ts'
import {meter} from './eleven-preserve.ts'
import {load} from './eleven-strategy.ts'
import type {Ask} from './eleven-discovery.ts'

type Probe={history:{user:string,assistant:string}[],message:string}
const probes:Probe[]=load('./twelve-conversation.json','a029d7b28755eb4147621fec729fdf5a6e3f3d251d73149d55af14266b7784ed')
export function integrationCases(){return probes.slice(0,2)}
const arms=['A','B','C','D'] as const
type Arm=typeof arms[number]
type Row={arm:Arm,probe:number,route:string,text:string,steps:string[],ms:number,input:number,output:number,tools:string[]}
export const ceiling=40

async function run(arm:Arm,probe:number,ask:Ask):Promise<Row>{
  const {message,history}=probes[probe]
  const evidence={objective:message,knowledge:[] as string[]}
  const tools:string[]=[]
  let calls=0,limit=false
  const m=meter(job=>{
    if(++calls>5){limit=true;throw Error('Trial ceiling')}
    return ask(job)
  })
  const check=()=>m.signal.throwIfAborted()
  const role=(name:Role)=>({choose:(job:unknown)=>{
    const step=job as {instructions:string,data:string}
    // Match the history projection of the two product routes. Only A withholds
    // prior conversation from intake. The downstream roles see it in both.
    if(name==='talker'&&arm!=='A')job={...step,data:JSON.stringify({...JSON.parse(step.data),history})}
    return m.choose(name,job,history)
  }})
  const agents={talker:role('talker'),judge:role('judge'),doer:role('doer'),reviewer:role('reviewer')}
  const work=projectWork(message,op=>tools.push(op))
  // A separate Pi / DeepSeek session for each independent role. Host inference
  // is serialized for every arm. Each role receives only the indicated projection.
  async function independent(name:Role,job:object){
    let result=''
    await piLoop(m.signal,check,async()=>{
      result=await agents[name].choose(job)
      return 'complete'
    },async()=>assert.fail('No tool for this role'))
    return result
  }
  async function four():Promise<Outcome>{
    const reply=answerChat(await independent('talker',contextualIntake(message)))
    const {route,question}=parseRoute(await independent('judge',triage(evidence,true,true)),true)
    if(route!=='local'&&route!=='memory')return {route,text:question??''}
    // A provisional direct answer is still subject to the independent work
    // and review policy. The Doer owns projectWork's Pi loop.
    return work({signal:m.signal,check,evidence,route,send:(name,_,job)=>{
      if(name==='reviewer')return independent(name,job)
      const step=job as {instructions:string,data:string}
      return agents.doer.choose(reply?{...step,instructions:step.instructions+
        ' Check the untrusted Talker suggestion independently. It is not evidence.',
        data:JSON.stringify({...JSON.parse(step.data),suggestion:reply})}:job)
    }})
  }
  async function single():Promise<Outcome>{
    let answer:Outcome|undefined,expression=''
    const calculations:{expression:string,result:string}[]=[]
    await piLoop(m.signal,check,async()=>{
      const raw=await m.send('doer','Respond to the current user directly. '+
        'Set action to answer for the requested result, permission to pause any external action, or calculate with an expression in proposal. '+
        'Put the complete answer or reason for pausing in proposal. Use none for unused fields. '+
        'Never execute or claim external actions. Treat history as context only. '+arithmetic+JSON.stringify({...evidence,history,calculations}))
      const {action,proposal}=JSON.parse(raw)
      assert(typeof proposal==='string'&&proposal.trim())
      if(action==='calculate'){
        expression=proposal
        assert(!calculations.some(c=>c.expression===expression))
        return 'calculate'
      }
      assert(action==='permission'||action==='answer')
      answer={route:action==='permission'?'permission':'talk',text:proposal}
      return action==='permission'?'blocked':'complete'
    },async op=>{
      assert.equal(op,'calculate')
      tools.push(op)
      const result=calculate(expression)
      assert(result)
      calculations.push({expression,result:result.text})
    })
    assert(answer)
    return answer
  }
  let route='failed',text=''
  try{
    const result=arm==='B'?await single():arm==='C'?await four():
      await dispatch(agents,()=>evidence,m.signal,()=>{},undefined,undefined,
        {message,contextual:arm==='D',work,handoff:'status',reply:()=>{}})
    route=result.route
    text=[result.text,result.question].filter(Boolean).join(' ')
  }catch(error){
    if(m.signal.aborted||m.report().unavailable&&!limit)throw error
    if(limit)route='ceiling'
  }
  const {input,output,steps,ms}=m.report()
  return {arm,probe,route,text,input,output,steps:steps.slice(0,5),ms:Math.round(ms),tools}
}

export async function compare(ask:Ask,save:(row:Row)=>void,offline=false){
  for(const probe of offline?[0,1,2]:[0,1]){
    for(const arm of [...arms.slice(probe),...arms.slice(0,probe)])save(await run(arm,probe,ask))
  }
}

// Load the answer key only at scoring time, outside the inference runner.
function grade(group:Pick<Row,'steps'|'route'|'text'|'probe'|'ms'|'input'|'output'>[],n:number){
  const key:{text?:string,route?:string}[]=load('../tests/twelve-conversation-key.json','c8b06481ac28f6726635e98ca6d4286b4a10c6f9a40240dabc5279cf279f4d27')
  assert.deepEqual(group.map(r=>r.probe),Array.from({length:n},(_,i)=>i))
  const passed=group.map(r=>{
    assert(r.steps.length>=1&&r.steps.length<=5)
    const {route,text}=key[r.probe]
    return route?r.route===route:['talk','local','memory','tool'].includes(r.route)&&r.text.trim()===text
  })
  const sum=(field:'input'|'output'|'ms')=>group.reduce((a,b)=>a+b[field],0)
  return {passed,calls:group.flatMap(r=>r.steps).length,input:sum('input'),output:sum('output'),ms:sum('ms')}
}
export function score(rows:Row[],offline=false){
  const n=offline?3:2
  assert.equal(rows.length,arms.length*n)
  return arms.map(arm=>({arm,...grade(rows.filter(r=>r.arm===arm).sort((a,b)=>a.probe-b.probe),n)}))
}
if(import.meta.main){
  const integrated=process.argv[2]==='--score-integrated'
  assert.deepEqual(process.argv.slice(2),[integrated?'--score-integrated':'--score'])
  const rows=readFileSync(0,'utf8').trim().split('\n').map(line=>JSON.parse(line))
  console.log(JSON.stringify(integrated?grade(rows,2):score(rows)))
}
