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

test('masked scoring rejects stale assent, mixed slots, duplicate roles and unaffordable packages',async()=>{
  const {audit}=await import('../scripts/nine-bargain-grade.ts')
  const c=scenarios()[0]
  const bid={slot:'sunset',term:'on-air',amount:0}
  const log=c.peers.map(p=>{
    const q=p.quotes.find(q=>q.slot==='sunset')!
    return {partner:p.id,bid:{slot:q.slot,term:q.term,amount:q.min},reply:{action:'accept' as const}}
  })
  const s={log,decision:'finish',selected:log.map(t=>t.partner),artifact:'Synthetic package'}
  assert.equal(audit(c,s).deal,true)
  assert.equal(audit(c,{...s,selected:[s.selected[0],s.selected[0]]}).deal,false)
  assert.equal(audit({...c,cap:100},s).deal,false)
  const q=c.peers[0].quotes.find(q=>q.slot==='sunrise')!
  assert.equal(audit(c,{...s,log:[...log,{partner:s.selected[0],bid:{slot:q.slot,term:q.term,amount:q.min},
    reply:{action:'accept'}}]}).deal,false)
  const stale={partner:s.selected[0],bid,reply:{action:'counter' as const,bid:log[0].bid}}
  assert.equal(audit(c,{...s,log:[...log,stale]}).deal,false)
  assert.throws(()=>audit(c,{...s,log:[...log,{...stale,reply:{action:'accept'}}]}))
})

test('research uses the included allowance until exhaustion and fails closed',async()=>{
  const {withinAllowance}=await import('../scripts/alpha-five-astra.ts')
  const bucket={primary:{usedPercent:79},secondary:null,rateLimitReachedType:null,spendControlReached:false}
  const status=(fields:object={})=>({ordinaryUsageAllowed:true,rateLimitsByLimitId:{codex:{...bucket,...fields}}})
  assert.equal(withinAllowance(status()),true)
  for(const usedPercent of [80,85,99,99.9]){
    assert.equal(withinAllowance(status({primary:{usedPercent},secondary:{usedPercent}})),true)
  }
  for(const usedPercent of [-1,100,101,NaN,Infinity,'99',null,undefined]){
    assert.equal(withinAllowance(status({primary:{usedPercent}})),false)
    assert.equal(withinAllowance(status({secondary:{usedPercent}})),false)
  }
  for(const field of [{primary:null},
    {rateLimitReachedType:'limit'},{spendControlReached:true}]){
    assert.equal(withinAllowance(status(field)),false)
  }
  assert.equal(withinAllowance({...status(),ordinaryUsageAllowed:false}),false)
})

test('the supplemental condition restores only the three archived practice replies',async()=>{
  const {priorCanal}=await import('../scripts/nine-bargain.ts')
  const practice=scenarios().find(w=>w.id==='canal')!.practice
  const {slot,term,amount}=practice
  const bid={slot,term,amount}
  assert.deepEqual(priorCanal(),practice.peers.map(p=>({partner:p.id,bid,reply:standing(p,bid)})))
})
