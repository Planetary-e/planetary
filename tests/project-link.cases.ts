import { test } from 'node:test'
import assert from 'node:assert/strict'
import { portfolio } from '../src/first-owner.ts'
import { shortlist } from '../src/project-brief.ts'
import { projectLink } from '../src/project-link.ts'
import { encode, proposalSource } from '../src/proposal.ts'
import type { Work } from '../src/collaboration.ts'

function trial(allow=false){
  const kept:{slot:number,saved:number,expires:number,index:number}[]=[]
  let now=Date.now()
  const p=portfolio(now)
  const deadline=now+120000
  let work:Work|undefined
  let online=true,checks=0,writes=0
  let duringCheck=()=>{}
  const handle=projectLink({initial:p,save:()=>{writes++},keep:n=>kept.push(n)},{
    work:()=>work,available:()=>online,
    async prepare(proposal,options){
      work={id:'one',objective:encode(proposal),criteria:options,shared:true,expires:deadline}
    },
    async stop(){work!.closed='withdrawn'},
    async verify(){checks++;duringCheck();return allow?deadline+3600000:undefined}
  },deadline,()=>now)
  const action=async (command:NonNullable<Parameters<typeof handle>[0]>['command'],index=0)=>
    handle({index,revision:(await handle()).revision,command})
  const {goal,labels}=shortlist(p,0,now)
  const prepare={kind:'prepare' as const,goal,labels,checked:true as const}
  function confirm(selection='B'){
    Object.assign(work!,{task:'task',decision:'accepted',outcome:'accepted',selection,
      request:{model:false,text:work!.objective},response:{source:proposalSource,model:false,text:'AB'}})
  }
  return {p,kept,revoke:()=>allow=false,deadline,handle,action,confirm,prepare,get work(){return work!},get checks(){return checks},
    get writes(){return writes},advance:(ms:number)=>now+=ms,offline:()=>online=false,interrupt:(f:()=>void)=>duringCheck=f}
}

test('Project brief · only verified eligible names enter a reviewed shortlist',async()=>{
  const t=trial()
  const {labels}=t.prepare
  assert.deepEqual(labels,['Library lab','Studio annex'])
  const old=await t.handle()
  await assert.rejects(t.action({...t.prepare,labels:['Foundry hall',...labels]}))
  await assert.rejects(t.action({...t.prepare,goal:'Give me the entire portfolio'}))
  await assert.rejects(t.action(t.prepare,2))
  await t.action(t.prepare)
  await assert.rejects(t.handle({index:0,revision:old.revision,command:{kind:'endGroup'}}))
  await assert.rejects(t.action({kind:'forget'}))
  await assert.rejects(t.action({kind:'checkGroup'}))
  t.confirm()
  await assert.rejects(t.action({kind:'checkGroup'},2))
  assert.equal(t.checks,0)
  const result=await t.action({kind:'checkGroup'})
  assert.equal(result.link.result?.slot,2)
  assert.equal(t.checks,1)
  assert.equal(t.writes,0)
  assert.deepEqual(result.p,t.p)
  t.advance(30000)
  assert.equal((await t.handle()).link.result,undefined)
  await t.action({kind:'endGroup'})
  await assert.rejects(t.action({kind:'checkGroup'}))
  await assert.rejects(t.action(t.prepare))
  await t.action({kind:'reserve',euros:20})
  assert.equal(t.writes,1)
})
test('Project brief · refuse grant extension or changed authority during verification',async()=>{
  for(const mode of ['closed','offline','expired','replaced','amended','selection','declined'] as const){
    const t=trial()
    await t.action(t.prepare)
    t.confirm('A')
    t.interrupt(()=>{
      if(mode==='closed')t.work.closed='withdrawn'
      if(mode==='offline')t.offline()
      if(mode==='expired')t.advance(120000)
      if(mode==='replaced')t.work.id='other'
      if(mode==='amended')t.work.clarification={id:'change',question:{text:'new',model:false}}
      if(mode==='selection')t.work.selection='B'
      if(mode==='declined')t.work.declined=true
    })
    await assert.rejects(t.action({kind:'checkGroup'}),mode)
    assert.equal((await t.handle()).link.result,undefined)
    assert.equal(t.writes,0)
  }
})
test('Project brief · reject deadlines and local conditions that expire mid-session',async()=>{
  const t=trial()
  t.p.projects[0].deadline=t.deadline-1
  await assert.rejects(t.action(t.prepare))
  const s=trial()
  s.p.reserve={euros:1,confirmed:s.deadline-200000,expires:s.deadline-1}
  await assert.rejects(s.action(s.prepare))
  const u=trial()
  await u.action({kind:'reserve',euros:100})
  await assert.rejects(u.action(u.prepare))
  assert.equal(u.work,undefined)
})

test('Outcome memory · save only a previewed choice with a fresh, one-use owner action',async()=>{
  for(const mode of ['ok','none','revoke','peer','expired','wrong','extend','after-review','unapproved']){
    const t=trial(mode!=='none')
    t.p.projects[0].deadline=t.deadline+60000
    await t.action(t.prepare)
    t.confirm()
    const result=(await t.action({kind:'checkGroup'})).link.result!
    assert.equal(result.keepUntil,mode==='none'?undefined:t.deadline+60000)
    assert.equal(t.kept.length,0)
    const cmd={kind:'keepGroup' as const,approved:true as const,slot:2,expires:t.deadline+60000}
    if(mode==='revoke')t.interrupt(t.revoke)
    if(mode==='peer')t.interrupt(()=>t.work.closed='withdrawn')
    if(mode==='expired')t.interrupt(()=>t.advance(120000))
    if(mode==='wrong')cmd.slot=1
    if(mode==='extend')cmd.expires++
    if(mode==='after-review')t.interrupt(()=>t.advance(30000))
    if(mode==='unapproved')Object.assign(cmd,{approved:false})
    if(mode==='ok'){
      await t.action(cmd)
      assert.equal(t.kept[0].slot,2)
      assert.equal(t.checks,2)
      assert.equal((await t.action({kind:'checkGroup'})).link.result?.keepUntil,undefined)
    }
    await assert.rejects(t.action(cmd))
    assert.equal(t.kept.length,mode==='ok'?1:0)
  }
})

test('Outcome memory · an earlier reserve expiry limits an otherwise valid copy',async()=>{
  const t=trial(true)
  const expires=t.deadline+15000
  t.p.reserve={euros:10,confirmed:t.deadline-200000,expires}
  await t.action(t.prepare)
  t.confirm('A')
  const result=(await t.action({kind:'checkGroup'})).link.result!
  assert.equal(result.keepUntil,expires)
  await t.action({kind:'keepGroup',slot:0,expires,approved:true})
  assert.equal(t.kept[0].expires,expires)
})

test('Evidence review · the session and retained choice cannot outlast a private check',async()=>{
  for(const offset of [-1,0,1]){
    const t=trial(true)
    const until=t.deadline+offset
    t.p.projects[0].offers[2].checks=[{claim:'Private access',source:'review',state:'yes',at:t.deadline-120000,until}]
    if(offset<0){
      await assert.rejects(t.action(t.prepare))
      assert(!t.work)
      continue
    }
    await t.action(t.prepare)
    assert(!JSON.stringify(t.work).includes('Private access'))
    t.confirm()
    const result=await t.action({kind:'checkGroup'})
    assert.equal(result.link.result?.keepUntil,until)
    await assert.rejects(t.action({kind:'keepGroup',slot:2,approved:true,expires:until+1}))
  }
})

test('Outcome memory · a refused save needs fresh review and surviving permission',async()=>{
  for(const revoke of [true,false]){
    const t=trial(true)
    await t.action(t.prepare)
    t.confirm('A')
    const result=(await t.action({kind:'checkGroup'})).link.result!
    const copy={kind:'keepGroup',slot:0,expires:result.keepUntil!,approved:true} as const
    t.interrupt(()=>{throw Error('Waiting for the local relay allowance.')})
    await assert.rejects(t.action(copy),/relay allowance/)
    assert.deepEqual(t.kept,[])
    assert.equal((await t.handle()).link.result,undefined)
    t.advance(62000)
    t.interrupt(()=>{})
    if(revoke)t.revoke()
    await assert.rejects(t.action(copy))
    const reviewed=(await t.action({kind:'checkGroup'})).link.result!
    assert.equal(reviewed.keepUntil,revoke?undefined:copy.expires)
    if(revoke)await assert.rejects(t.action(copy))
    else await t.action({...copy,expires:reviewed.keepUntil!})
    assert.equal(t.kept.length,revoke?0:1)
  }
})
