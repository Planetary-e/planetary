import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {authorized,standing,play,scenarios} from '../scripts/nine-bargain.ts'
import type {Request} from '../scripts/nine-reader.ts'

test('offers and counters cannot publish arbitrary text, change standing consent or invent a concession',()=>{
  const b={slot:'day',term:'tea',amount:3}
  const p={id:'a',preferences:'private',quotes:[{...b,min:4,ask:6}]}
  const o={action:'counter',slot:'day',term:'tea',amount:'5',artifact:'private'}
  assert.deepEqual(authorized(p,b,o),{action:'counter',bid:{...b,amount:5}})
  assert.deepEqual(standing(p,b),{action:'counter',bid:{...b,amount:6}})
  for(const amount of ['3','7','5.0','5 private'])assert.throws(()=>authorized(p,b,{...o,amount}))
  assert.throws(()=>authorized(p,b,{...o,action:'accept'}))
  assert.throws(()=>authorized(p,b,{...o,term:'money'}))
  assert.throws(()=>authorized({...p,quotes:[]},b,o))
  assert.deepEqual(authorized(p,{...b,amount:9},{action:'accept'}),{action:'accept'})
})

test('prior pair evidence survives restart only for consenting history arm', {
  skip:process.platform!=='darwin'||!process.env.RESONANCE_DEPENDENCIES
},async()=>{
  const root=mkdtempSync('/private/tmp/planetary-nine-test-')
  const c=scenarios()[0]
  let prior=0
  const mock:Request=async job=>{
    const v=job.input as Record<string,any>
    assert.equal(job.stage,'bargain')
    const o={partner:'',slot:'',term:'',amount:'',artifact:'',action:''}
    if(v.actingAs==='participant'){
      assert.ok(!v.owner&&!v.cap&&!v.directory&&!v.past.length)
      const reply=standing(v as any,v.incoming)
      o.action=reply.action
      if(reply.action==='counter')Object.assign(o,reply.bid,{amount:String(reply.bid.amount)})
    }else{
      assert.ok(!JSON.stringify(v).includes('"quotes"')&&!JSON.stringify(v).includes('"preferences"'))
      prior=v.past.length
      Object.assign(o,{action:'hold',artifact:'No deal yet.'})
    }
    return {raw:JSON.stringify(o),input:1,output:1}
  }
  try{
    await play(c,'practice',root+'/history',mock)
    await play(c,'history',root+'/history',mock)
    assert.equal(prior,c.peers.length)
    await play(c,'network',root+'/fresh',mock)
    assert.equal(prior,0)
  }finally{rmSync(root,{recursive:true})}
})
