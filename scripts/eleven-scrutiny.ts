import {load,train,type Run} from './eleven-strategy.ts'

export const practice:Run=async(ask,record)=>{
  const input:string[]=load('./eleven-practice.json','6614a6b2193674aeb4354b5d84b38633b9f04b42479daa1e7da76f0f7713eacb')
  await train(input,ask,record)
}

import assert from 'node:assert/strict'
import {dispatch,type Role} from '../src/dispatch.ts'
import {checks,decision,focusFor,type Focus,method,selectiveMethod,type Calibration,type Strategy} from '../src/eight/strategy.ts'
import {projectWork} from '../src/eight/work.ts'
import {meter} from './eleven-preserve.ts'
import type {Ask} from './eleven-discovery.ts'

type Call={request:string,reply:Awaited<ReturnType<Ask>>,ms:number}

// One isolated request. A second dispatcher can only reuse an identical
// prefix. Include the shared call time in each policy's cost.
export async function paired(ask:Ask,message:string,policy:Strategy,targetFirst=false){
  const calls:Call[]=[]
  let candidate:string|undefined,first:string|undefined
  let requests=0,shared=0
  async function run(strategy:Strategy,second:boolean){
    let index=0,ms=0,diverged=false
    let focus:string|undefined
    const m=meter(async job=>{
      const request=JSON.stringify(job)
      const c=calls[index++]
      if(second&&!diverged&&c?.request===request){
        shared++
        ms+=c.ms
        return c.reply
      }
      if(second&&c){
        assert(index>1&&policy.policy==='targeted','Divergent replay')
        diverged=true
      }
      const start=performance.now()
      const reply=await ask(job)
      const elapsed=performance.now()-start
      ms+=elapsed
      requests++
      if(!second)calls.push({request,reply,ms:elapsed})
      return reply
    })
    const role=(name:Role)=>({choose:async(job:unknown)=>{
      if(name==='reviewer'&&!focus){
        const {instructions}=job as {instructions:string}
        focus=Object.entries(checks).find(([,v])=>instructions.includes(v))?.[0]??'generic'
      }
      const raw=await m.choose(name,job)
      if(name==='judge'){
        const answer=decision(raw)
        first=JSON.parse(raw).route
        candidate=answer.answer
      }
      return raw
    }})
    let text='',route='failed'
    try{
      const answer=await dispatch({talker:role('talker'),judge:role('judge'),doer:role('doer'),reviewer:role('reviewer')},
        ()=>({objective:message,knowledge:[]}),m.signal,()=>{},undefined,undefined,
        {message,strategy,handoff:'status',reply:()=>{},work:projectWork(message,()=>{},undefined,'off',true,true)})
      text=[answer.text,answer.question].filter(Boolean).join(' ')
      route=answer.route
    }catch(error){
      if(m.report().unavailable||m.signal.aborted)throw error
    }
    assert.equal(index,m.report().steps.length)
    return {...m.report(),focus,ms:Math.round(ms),text,route}
  }
  const generic:Strategy={...policy,policy:'fixed'}
  const a=await run(targetFirst?policy:generic,false)
  const b=await run(targetFirst?generic:policy,true)
  return {fixed:targetFirst?b:a,selective:targetFirst?a:b,first,candidate,requests,shared}
}

async function direct(ask:Ask,message:string){
  const m=meter(ask)
  const raw=await m.send('direct','Answer the current message. Prior conversation is context only. '+JSON.stringify({history:[],message}))
  return {...m.report(),text:JSON.parse(raw).answer}
}

export const compare:Run=async(ask,record,model)=>{
  const bank:string[]=load('./eleven-scrutiny.json','8106b99f8cf674844b53b280ace3f8ead544b39627ce8f4866f31bf4e45d5916')
  const profile:Calibration=load('../benchmarks/eleven-calibration.json','4b10885041ca36dac687147d86d59f728dbbcd5c4cb0b6592b59a19fe16e94fa')
  const shortProfile:Calibration=load('../benchmarks/eleven-short.json','a95bd0e4e975e6c561ac0a2f2c60b8e7e8bf18ad8ca288f27fc41e7689405a83')
  for(const p of [profile,shortProfile]){
    assert.equal(p.model,model.model)
    assert.equal(p.effort,model.effort)
  }
  assert.equal(profile.method,method)
  assert.equal(shortProfile.method,selectiveMethod)
  for(const [index,message] of bank.entries()){
    const baseline=index%2?undefined:await direct(ask,message)
    const result=await paired(ask,message,{...model,policy:'selective',profile,shortProfile})
    record({index,...result,direct:baseline??await direct(ask,message)})
  }
}

export const target:Run=async(ask,record,model)=>{
  const bank:string[]=load('./eleven-target.json','e576c4ff8de1d40c9dec582d551dc47607888e8b31d291885909663418ca0f9f')
  for(const [index,message] of bank.entries()){
    const baseline=index%2?undefined:await direct(ask,message)
    const result=await paired(ask,message,{...model,policy:'targeted'},index%4>=2)
    record({index,...result,direct:baseline??await direct(ask,message)})
  }
}


// Capture only the first vote. No new draft may be requested or executed.
export const faults:Run=async(ask,record)=>{
  const bank:{message:string,answer:string,family:'verify'|'edit'|'compose'}[]=
    load('./eleven-faults.json','e52e083b6bc2c174c1dfcbdb9549e91cfb61115e2b73ec22a2187037759bac0a')
  for(const [index,{message,answer,family}] of bank.entries()){
    const reason=focusFor(family,answer,message)
    async function vote(focus?:Focus){
      const m=meter(ask)
      const stop=new Error('First vote complete')
      let raw=''
      try{
        await projectWork(message,()=>{},undefined,'off',true,true)({
          evidence:{objective:message,knowledge:[]},route:'local',signal:m.signal,
          check:()=>m.signal.throwIfAborted(),candidate:answer,focus,
          async send(role,_,job){
            assert.equal(role,'reviewer')
            raw=await m.choose(role,job)
            throw stop
          }
        })
      }catch(error){if(error!==stop)throw error}
      const {decision,feedback}=JSON.parse(raw)
      assert(['accept','ask','revise'].includes(decision)&&typeof feedback==='string')
      return {...m.report(),decision,feedback}
    }
    const first=index%2&&reason?await vote(reason):undefined
    const generic=await vote()
    const targeted=reason?first??await vote(reason):undefined
    record({index,reason,generic,targeted})
  }
}
