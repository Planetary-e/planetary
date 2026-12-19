import { test } from 'node:test'
import assert from 'node:assert/strict'
import { portfolio } from '../src/first-owner.ts'
import { shortlist } from '../src/project-brief.ts'
import { projectLink } from '../src/project-link.ts'
import { encode, proposalSource } from '../src/proposal.ts'
import type { Work } from '../src/collaboration.ts'

function trial(){
  let now=Date.now()
  const p=portfolio(now)
  const deadline=now+120000
  let work:Work|undefined
  let online=true,checks=0,writes=0
  let duringCheck=()=>{}
  const handle=projectLink({initial:p,save:()=>{writes++}},{
    work:()=>work,available:()=>online,
    async prepare(proposal,options){
      work={id:'one',objective:encode(proposal),criteria:options,shared:true,expires:deadline}
    },
    async stop(){work!.closed='withdrawn'},
    async verify(){checks++;duringCheck()}
  },deadline,()=>now)
  const action=async (command:NonNullable<Parameters<typeof handle>[0]>['command'],index=0)=>
    handle({index,revision:(await handle()).revision,command})
  const {goal,labels}=shortlist(p,0,now)
  const prepare={kind:'prepare' as const,goal,labels,checked:true as const}
  function confirm(selection='B'){
    Object.assign(work!,{task:'task',decision:'accepted',outcome:'accepted',selection,
      request:{model:false,text:work!.objective},response:{source:proposalSource,model:false,text:'AB'}})
  }
  return {p,deadline,handle,action,confirm,prepare,get work(){return work!},get checks(){return checks},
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
