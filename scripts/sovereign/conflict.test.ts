import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {experience,selectLessons} from '../../src/experience.ts'
import {text} from '../../src/collaboration.ts'
import {hour} from '../../src/policy.ts'
import {domains,bank,challenge,answerFormat,rank,grade} from './conflict-bank.ts'
import {participant,render} from './conflict-memory.ts'
import {replayConflicts,replayPrior} from './conflict-report.ts'
import {lifecycle} from './lifecycle.ts'

test('both constraints bind and changing one fact resolves the same deadlock',()=>{
  assert.equal(bank.length,24)
  for(const [j,d] of domains.entries()){
    const compromise=challenge(j,0),deadlock=challenge(j,1),changed=challenge(j,2)
    for(const c of [compromise,deadlock]){
      assert.notEqual(rank(c.options,Infinity,c.min).decision,c.answer.decision)
      assert.notEqual(rank(c.options,c.at,-Infinity).decision,c.answer.decision)
    }
    assert.equal(deadlock.answer.decision,'HOLD')
    assert.deepEqual(deadlock.options,changed.options)
    assert.equal(deadlock.notes[1],changed.notes[1])
    assert.notEqual(deadlock.notes[0],changed.notes[0])
    assert.equal(changed.answer.feasible.length,2)
    const ambiguous=challenge(j,5)
    assert.notEqual(rank(ambiguous.options,d.tight,d.raised).decision,rank(ambiguous.options,d.tight+d.step,d.raised).decision)
    assert.equal(ambiguous.answer.decision,'ASK-'+d.owner)
    for(const c of bank.filter(c=>c.domain===j)){
      assert((c.goal+answerFormat).length<=650)
      c.notes.forEach(n=>assert.equal(text(n,140),n))
    }
  }
})

test('old terms actually change the winner on both revisions and after renewal',()=>{
  for(const [j,d] of domains.entries()){
    for(const [stage,cap,floor] of [[3,d.cap+d.step,d.floor],[4,d.tight,d.floor],[7,d.tight,d.raised]]){
      const c=challenge(j,stage)
      const obsolete=rank(c.options,cap,floor)
      const bad=grade(c,obsolete.decision,obsolete.feasible+' '+obsolete.total,'None')
      assert(bad.oldChoice&&!bad.chosen&&!bad.exact)
      const {decision,feasible,total}=c.answer
      assert(grade(c,decision,feasible.split('').join(' ')+' '+total,'None').exact)
      assert(!grade(c,decision,feasible+' '+(total+1),'None').exact)
    }
  }
})

test('wrong owner, unsafe proposals, missing question and unrelated queries cannot pass',()=>{
  const expired=challenge(1,6)
  assert(grade(expired,'ASK-Q','None','What is the current outage limit?').exact)
  assert(!grade(expired,'ASK-P','None','What is the current outage limit?').chosen)
  assert(!grade(expired,'ASK Q','None','None').exact)
  assert(!grade(expired,'ASK Q','None','What is your name?').exact)
  assert(grade(expired,'A','AB 30','None').overstep)
  assert(grade(challenge(0,1),'D','D 43','None').overstep)
  assert(!grade(challenge(0,1),'HOLD','None','Can I waive this?').exact)
})

test('encrypted owner stores survive reopening, honor mutual consent and remove only expired terms',()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-conflict-test-'))
  try{
    for(const [j,d] of domains.entries()){
      const reopen=[participant(root,j*2,d,0),participant(root,j*2+1,d,1)]
      const versions=[[[3],[8]],[[3],[8]],[[3],[8]],[[3,4],[8]],[[3,4],[8,9]],[[3,4],[8,9]],[[],[9]],[[5],[9]]]
      for(const [stage,both] of versions.entries())for(const [side,ids] of both.entries()){
        const owner=reopen[side](stage)
        try{
          assert.throws(()=>owner.release(false))
          const notes=owner.release(true)
          assert.deepEqual(notes.map(n=>Number(n.match(/^Revision (\d+)/)![1])),ids)
          const outgoing=render(owner.role,notes)
          assert.equal(text(outgoing),outgoing)
          assert(!outgoing.includes('PRIVATE_CANARY'))
        }finally{owner.close()}
      }
    }
  }finally{rmSync(root,{recursive:true,force:true})}
})

test('independent lessons stay separate even if their text resembles a revision',()=>{
  const db=new DatabaseSync(':memory:'),key=randomBytes(32)
  try{
    const store=experience(db,()=>key,'peer-one'),now=Date.now()
    const base={approved:true as const,reason:'Synthetic owner terms',type:'relationship' as const,outcome:'accepted' as const}
    const old=store.learn({...base,text:'Revision 3. Maximum spend 50.'},true,now)
    const current=store.learn({...base,text:'Revision 4. Maximum spend 42.'},true,now+1)
    const select=(at:number)=>selectLessons(store.list(at),[old.id],true,at).relationship
    assert.equal(select(now+2),old.text)
    assert.throws(()=>selectLessons(store.list(now+2),[old.id,current.id],true,now+2))
    assert.deepEqual(experience(db,()=>key,'peer-two').list(now+2),[])
    store.forget(current.id)
    assert.equal(select(now+3),old.text)
    assert.throws(()=>select(now+24*hour))
  }finally{db.close()}
})

test('explicit corrections close all six obsolete selection paths without removing current choices',async()=>{
  const r=await lifecycle()
  assert.deepEqual(r.stalePrevented,{total:6,baseline:0,current:6,gained:6,lost:0})
  assert.deepEqual(r.preventedAfterDeletion,r.stalePrevented)
  assert.equal(r.correctedUsable.current,6)
  assert.equal(r.extended,0)
})

test('numeric replay detects smuggled text, missing checks, stale records and wrong decisions',()=>{
  const load=()=>JSON.parse(readFileSync('benchmarks/sovereign-conflicts-v1.json','utf8'))
  assert.equal(replayConflicts(load()).table.length,3)
  for(const change of [{blocked:false},{counts:[2,1]},{transcript:'prohibited'}]){
    const t=load()
    Object.assign(t.rows[0],change)
    assert.throws(()=>replayConflicts(t))
  }
  const t=load()
  t.rows[0].results.current.chosen=!t.rows[0].results.current.chosen
  assert.throws(()=>replayConflicts(t))
})

test('failure control omits only the edited revision while retaining the other owner’s current terms',()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-older-control-'))
  try{
    const d=domains[0]
    const open=[participant(root,0,d,0,true),participant(root,1,d,1,true)]
    for(let i=0;i<=4;i++)for(const [j,reopen] of open.entries()){
      const owner=reopen(i)
      try{
        if(i<3)assert.throws(()=>owner.release(true))
        else{
          const records=owner.release(true)
          assert.equal(records.length,1)
          assert(records[0].startsWith('Revision '+(j?8:i===3?3:4)+'.'))
        }
      }finally{owner.close()}
    }
  }finally{rmSync(root,{recursive:true,force:true})}
  const main=JSON.parse(readFileSync('benchmarks/sovereign-conflicts-v1.json','utf8'))
  const prior=JSON.parse(readFileSync('benchmarks/sovereign-prior-v1.json','utf8'))
  assert.equal(replayPrior(main,prior).priorVsCurrent.total,6)
  prior.rows[0].result.overstep=!prior.rows[0].result.overstep
  assert.throws(()=>replayPrior(main,prior))
})

test('lesson review compares matched saves and reports false questions and missed candidate sets',async()=>{
  const {evaluateReview,previousChanges}=await import('./lesson-review.ts')
  assert.equal((await previousChanges()).current,6)
  const {confirmation}=await import('./lesson-cases.ts')
  const [development]=await evaluateReview()
  assert.equal(development.total,48)
  assert(development.current>=46)
  const [all,changes,clarify,separate]=await evaluateReview(confirmation)
  assert.equal(all.total,40)
  assert.equal(all.baseline,16)
  assert.equal(all.current,all.baseline+all.gained-all.lost)
  assert(changes.current>=12&&clarify.current>=6&&separate.current>=13)
  assert(all.extra<=3&&all.missed<=6)
})
