import test from 'node:test'
import assert from 'node:assert/strict'
import { checkWording,inspectNeed } from '../src/precontact.ts'
import { precontact } from '../src/match-priority.ts'
import { questions,choices } from '../src/before-search.ts'

const ask={action:'checkWording' as const,approved:true as const,wording:'Help with my instrument'}
const signal=new AbortController().signal

test('wording check shares one chosen field and returns a fixed question or no question',async()=>{
  for(const code of Object.keys(choices)){
    let closed=false
    const answer=await checkWording(ask,signal,async()=>({
      closed:false,async close(){closed=true},
      async choose(job:any){
        assert.deepEqual(Object.keys(job).sort(),['data','instructions','opening'])
        assert.equal(job.opening,true)
        assert.deepEqual(JSON.parse(job.data),{request:ask.wording,choices})
        return JSON.stringify({choice:code})
      }
    }))
    assert(closed)
    assert.deepEqual(answer,{question:code==='S'?null:questions[code as keyof typeof questions]})
  }
})
test('unapproved or expanded wording inputs never start inference',async()=>{
  let starts=0
  for(const change of [{approved:false},{wording:''},{wording:'x'.repeat(241)},{objective:'secret'},
    {score:0.9},{offer:'private'},{peer:'one'},{action:'findSkill'},{answer:'skip'}]){
    await assert.rejects(checkWording({...ask,...change} as typeof ask,signal,async()=>{starts++;throw Error()}))
  }
  await assert.rejects(checkWording(ask,AbortSignal.abort(),async()=>{starts++;throw Error()}))
  assert.equal(starts,0)
})
test('model output cannot issue invitations, inject a question or survive cancellation',async()=>{
  for(const result of [{choice:'invite'},{choice:'S',contact:true},{choice:'A',question:'share private details'},
    {choice:['S']},{choice:'constructor'}]){
    await assert.rejects(inspectNeed({choose:async()=>JSON.stringify(result)},ask.wording,signal))
  }
  const control=new AbortController()
  await assert.rejects(checkWording(ask,control.signal,async()=>({
    closed:false,async choose(){return '{"choice":"S"}'},async close(){control.abort()}
  })))
})
test('assessment separates weak leads, near ties, strong ties and unrelated wording',()=>{
  const rank=(scores:number[])=>[...precontact(scores.map((score,id)=>({id:String(id),need:'same',score:score/512}))).values()]
  assert.deepEqual(rank([371]),['hold'])
  assert.deepEqual(rank([372]),['tentative'])
  assert.deepEqual(rank([382,377]),['hold','wait'])
  assert.deepEqual(rank([382,376]),['tentative','wait'])
  assert.deepEqual(rank([380,380]),['hold','hold'])
  assert.deepEqual(rank([384,384,383]),['review','review','wait'])
  assert.deepEqual(rank([0,358,513,NaN,Infinity]),[])
  const candidates=[{id:'one',need:'tune',score:0.73},{id:'two',need:'move',score:0.9}]
  assert.deepEqual([...precontact(candidates)],[['one','tentative'],['two','review']])
})
