// A second fictional owner process. Only this test process sees its launcher.
// The browser driver acts as the person who reviews and copies the suggestion.
import assert from 'node:assert/strict'
import {firstOwner} from '../scripts/first-owner.ts'
import type {Command,Setup} from '../src/eight/assistant.ts'

const brief='Offer a calibrated replay on Wednesday in 30 minutes or Friday in 15.'
const answer='Replay with calibration: Wednesday 30 minutes or Friday 15 minutes.'
const calls:string[]=[]
const setup:Setup={
  device:{arch:'mock',os:'mock',cpu:'mock',accelerator:'none',ram:16,free:10,local:['gemma']},
  async local(model,text){
    calls.push(model)
    if(calls.length===1)return {text:'{"answer":"Please reserve 7 pads.","evidence":["A","B"]}',input:0,output:0}
    assert.equal(text.split('Owner brief\n').at(-1),brief)
    return {text:answer,input:0,output:0}
  }
}
const open=()=>firstOwner(undefined,true,{},undefined,{},undefined,setup)
let node=await open()
const role='drafting'
async function state(){
  const url=new URL(node.url)
  const headers={authorization:'Bearer '+url.hash.slice(1),origin:url.origin,'content-type':'application/json'}
  async function send(command?:object){
    const res=await fetch(url.origin+(command&&'request' in command?'/api/assist':'/api/objectives'),{
      headers,method:command?'POST':'GET',body:command?JSON.stringify({command,revision:data.revision,expires:data.view.expires??null}):undefined})
    assert.equal(res.status,200)
    return res.json()
  }
  let data:any=await send()
  return {get:()=>data,async change(command:object){data=await send(command)},
    async assist(request:Command){data=await send({kind:'assist',request});return data.reply}}
}
try{
  let owner=await state()
  const id=owner.get().eight.resources[0].id
  const screen=await owner.assist({op:'preview',role,id,phase:'onboarding'})
  await owner.assist({op:'approve',ticket:screen.preview.ticket,approved:true})
  await owner.assist({op:'select',role,id})
  await owner.change({kind:'new',goal:'Support acoustic demonstrations',criterion:'Estimate the required setup time'})
  await node.close()
  node=await open()
  owner=await state()
  assert.equal(owner.get().eight.config.routes.drafting.id,id)
  assert.equal(owner.get().eight.config.prefs.share,'nothing')
  assert.equal(owner.get().view.current.goal,'Support acoustic demonstrations')
  const job=await owner.assist({op:'preview',role,id,phase:'project',brief})
  const result=await owner.assist({op:'approve',ticket:job.preview.ticket,approved:true,own:true})
  assert.deepEqual(calls,['gemma','gemma'])
  assert.equal(result.result.text,answer)
  assert.equal(owner.get().eight.config.log.length,2)
  process.stdout.write(result.result.text)
}finally{await node.close()}
