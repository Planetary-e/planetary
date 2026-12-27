import {load,train,type Run} from './eleven-strategy.ts'

export const practice:Run=async(ask,record)=>{
  const input:string[]=load('./eleven-practice.json','6614a6b2193674aeb4354b5d84b38633b9f04b42479daa1e7da76f0f7713eacb')
  await train(input,ask,record)
}

import assert from 'node:assert/strict'
import {dispatch,type Role} from '../src/dispatch.ts'
import {decision,method,selectiveMethod,type Calibration,type Strategy} from '../src/eight/strategy.ts'
import {projectWork} from '../src/eight/work.ts'
import {meter} from './eleven-preserve.ts'
import type {Ask} from './eleven-discovery.ts'

type Call={request:string,reply:Awaited<ReturnType<Ask>>,ms:number}

// One isolated request. A second dispatcher can only reuse an identical
// prefix. Include the shared call time in each policy's cost.
export async function paired(ask:Ask,message:string,policy:Strategy){
  const calls:Call[]=[]
  let candidate:string|undefined,first:string|undefined
  async function run(strategy:Strategy){
    let index=0,ms=0
    const m=meter(async job=>{
      const request=JSON.stringify(job)
      if(!calls[index]){
        const start=performance.now()
        const reply=await ask(job)
        calls.push({request,reply,ms:performance.now()-start})
      }
      const c=calls[index++]
      assert.equal(c.request,request,'Divergent replay')
      ms+=c.ms
      return c.reply
    })
    const role=(name:Role)=>({choose:async(job:unknown)=>{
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
    return {...m.report(),ms:Math.round(ms),text,route}
  }
  const fixed=await run({...policy,policy:'fixed'})
  const selective=await run(policy)
  return {fixed,selective,first,candidate,requests:calls.length}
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
