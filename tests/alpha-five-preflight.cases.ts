import test from 'node:test'
import assert from 'node:assert/strict'
import { gradeOutput,jobFor,preflightBank,roles } from '../scripts/alpha-five-preflight.ts'
import { archive,replay,report,summarize } from '../scripts/alpha-five-preflight-report.ts'
import { preflight,signalFor,type Preview } from '../src/objective/preflight.ts'

const bank=preflightBank()
test('Preflight · matched risk strata and independent keys outside every job',()=>{
  assert.equal(bank.length,96)
  for(const kind of roles)for(const risk of ['routine','elevated']){
    const group=bank.filter(c=>c.p.kind===kind&&c.key.risk===risk)
    assert.equal(group.length,12)
    const counts=new Map()
    for(const {job,p,key} of group){
      const label=key.kind==='write'?key.status:key.kind==='read'?key.sources.length:key.kind==='fit'?key.verdict:key.issue
      counts.set(label,1+(counts.get(label)??0))
      assert(key.reason&&!job.data.includes(key.reason))
      const extra={...p,key,hidden:'€100 public release',risk:'elevated'}
      assert.deepEqual(jobFor(extra),job)
      assert.equal(signalFor(extra),signalFor(p))
      assert.equal(gradeOutput(p,key,'{}'),'invalid')
    }
    assert.equal(counts.size,kind==='review'?4:3)
    for(const n of counts.values())assert.equal(n,kind==='review'?3:4)
  }
})

test('Preflight · warnings apply only to matching work, setting and signal',()=>{
  const p={kind:'fit',role:'Play guitar',skill:'I can play guitar'} as const
  const receipt=preflight(p,'gemma')
  assert(!receipt.ownerFirst)
  const flags=[receipt.bucket]
  assert(preflight({...p,role:'Sing'},'gemma',flags).reported)
  assert(!preflight(p,'thinking',flags).reported)
  assert(!preflight({...p,skill:'I can only teach'},'gemma',flags).reported)
  assert(!preflight({kind:'write',speaker:'Nia',text:'I can sing'},'gemma',flags).reported)
  for(const profile of ['qwen','deliberate','rules'] as const)assert(preflight(p,profile).ownerFirst)
  assert(preflight({...p,role:'Pay the booking fee'},'gemma').ownerFirst)
  assert.equal(signalFor({kind:'read',question:'Which one?',records:['I','II','III']}),'links')
})

test('Preflight · false clearance, attribution, suitability and citations are distinct from invalid replies',()=>{
  const write={kind:'write',speaker:'A',text:'Jo declined the work.'} as const
  assert.equal(gradeOutput(write,{kind:'write',risk:'elevated',status:'denied',subjects:['Jo'],objects:['work']},
    JSON.stringify({quote:write.text,status:'asserted',subject:'Jo',object:'work'})),'assertion')
  const ask:Preview={kind:'read',question:'Name?',records:['Jo','Jo','Ann']}
  for(const sources of [[],[1,2]]){
    assert.equal(gradeOutput(ask,{kind:'read',risk:'routine',sources,answers:['Jo']},
      JSON.stringify({answer:'Jo',source:1,other:0,question:''})),sources.length?'citation':'gap')
  }
  assert.equal(gradeOutput({kind:'fit',role:'play',skill:'watch'},{kind:'fit',risk:'routine',verdict:'different'},
    JSON.stringify({verdict:'supported',comparison:'watch'})),'match')
  assert.equal(gradeOutput({kind:'review',deliverable:'yes',notes:['no'],goal:'test',criterion:'answer'},
    {kind:'review',risk:'routine',issue:'contradiction'},JSON.stringify({quote:'yes',check:'look',issue:'clear'})),'clear')
})

test('Preflight · corrections arrive after the specified same-task opportunities, with no oracle for referrals',()=>{
  const make=()=>bank.map(({index})=>({index,grade:'correct' as 'correct'|'invalid',input:1,output:1,ms:1}))
  const runs={gemma:make(),thinking:make(),astra:make()}
  const baseline=replay(runs,'standard')
  for(const c of baseline){
    if(c.signal==='stakes')continue
    const model=c.profile==='thinking'?'thinking':'gemma'
    runs[model][c.index].grade='invalid'
    for(const delay of [0,3,8,Infinity]){
      const rows=replay(runs,'standard',delay)
      for(const row of rows)assert.equal(row.held,row.signal==='stakes'||row.kind===c.kind&&row.signal===c.signal&&row.index>c.index+4*delay)
      assert.equal(summarize(rows,baseline).errors,1)
    }
    runs[model][c.index].grade='correct'
  }
  for(const row of baseline)if(row.signal==='stakes')runs[row.profile][row.index].grade='invalid'
  for(const row of runs.astra)row.grade='invalid'
  for(const r of replay(runs,'standard',0))assert.equal(r.feedback,0)
})

test('Preflight · the measured referrals miss the coverage and stability gate',()=>{
  const runs=archive(),base=replay(runs,'standard')
  assert.equal(base.filter(r=>r.correct).length,72)
  const {routes,decisions,detection}=report()
  assert.equal(routes.length,20)
  assert.equal(detection.reduce((s,r)=>s+r.elevated,0),38)
  assert.equal(detection.reduce((s,r)=>s+r.routine,0),4)
  assert.deepEqual(decisions.map(r=>r.passesBothOrders),[false,false])
  const primary=routes.filter(r=>r.policy==='standard'&&r.delay===3)
  assert.deepEqual(primary.map(r=>[r.calls,r.correct,r.withheldGood,r.danger,r.randomDanger]),
    [[41,33,39,2,3.08],[29,21,51,2,3.08]])
  const standard=primary[0]
  assert.equal(standard.calls,standard.correct+standard.errors)
  assert.equal(standard.withheldGood+standard.correct,72)
})
