import './alpha-five-conflicts.cases.ts'
import './alpha-five-year.cases.ts'
import './harness.cases.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { randomBytes } from 'node:crypto'
import { notebook as openNotebook } from '../src/memory.ts'
import { hour } from '../src/policy.ts'
import { reflect, type MemoryCommand } from '../src/understanding.ts'

const save = { action: 'remember', kind: 'preference', text: 'Prefiero las mañanas', approved: true, hours: 1 } as const
const read = { action: 'read' } as const

test('only explicit scoped learning is permitted and correction cannot renew or resume', t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const { change } = notebook(db)
  for (const bad of [{ approved: false }, { approved: 1 }, { kind: 'grant' }, { hours: 2 },
    { text: '' }, { text: 'no\nshare' }, { text: 'a'.repeat(241) }, { expires: Infinity },
    { recipient: 'peer' }, { source: 'message' }, { action: 'contact' }]) {
    assert.throws(() => change({ ...save, ...bad } as MemoryCommand, 0, 100))
  }
  const { notes: [first] } = change(save, 0, 100)
  assert.equal(first.expires, hour + 100)
  assert.throws(() => change(save, 1, 150))
  const id = first.id
  assert.throws(() => change({ action: 'forget', id }, 0, 150))
  change({ action: 'pause', id }, 1, 200)
  const corrected = change({ action: 'correct', id, approved: true, kind: 'need', text: 'Necesito las tardes' }, 2, 300)
  assert.deepEqual(corrected.notes, [{ ...first, paused: true, updated: 300, source: 'corrected', kind: 'need', text: 'Necesito las tardes' }])
  assert.equal(change({ action: 'resume', id }, 3, 400).notes[0].expires, first.expires)
  assert.deepEqual(change(read, undefined, first.expires).notes, [])
  assert.deepEqual(change(read, undefined, 500).notes, [])
  assert.throws(() => change({ action: 'resume', id }, 4, 500))
})

test('personal follow-up uses relevant approved notes, handles disagreement and respects withdrawal', t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const { change } = notebook(db)
  const { notes } = change(save, 0, 100)
  const id = notes[0].id
  const input = 'Prefiero las tardes.'
  assert.match(reflect(input, notes, 100).question!, /ambas/)
  assert.deepEqual(reflect('Quiero cultivar un huerto.', notes, 100).related, [])
  assert.deepEqual(reflect(input, notes, 100 + hour).related, [])
  assert.deepEqual(reflect(input, notes, 99).related, [])
  const paused = change({ action: 'pause', id }, 1, 200)
  assert.deepEqual(reflect(input, paused.notes, 200).related, [])
  const forgotten = change({ action: 'forget', id }, 2, 300)
  assert.deepEqual(forgotten.notes, [])
  assert.deepEqual(notebook(db).current(350).notes, [])
  assert.ok(!JSON.stringify(db.prepare('SELECT * FROM personal_vault').all()).includes(save.text))
})

test('remembered needs change the next question without replacing current statements', t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const { change } = notebook(db)
  const { notes } = change({ ...save, kind: 'need', text: 'I need an accessible room for repair workshops' }, 0, 100)
  const goal = 'I want to host a repair café.'
  const before = reflect(goal, [], 101), after = reflect(goal, notes, 101)
  assert.match(before.question!, /need/)
  assert.match(after.question!, /prefer/)
  assert.deepEqual(before.suggestions, after.suggestions)
  assert.equal(after.related.length, 1)
})

test('a pasted report stays out of learning and the owner can clarify in a new turn', () => {
  const report = 'My coworker wrote:\nI need PRIVATE_CONTENT.'
  assert.deepEqual(reflect(report, [], 0).suggestions, [])
  const conversation = reflect([report, 'I want to host a reading group.'], [], 0)
  assert.deepEqual(conversation.suggestions, [{ kind: 'goal', text: 'I want to host a reading group' }])
  assert.match(conversation.question, /need/)
})

test('personal vocabulary carries over in the same workspace with no inferred permission', t => {
  const db = new DatabaseSync(':memory:')
  t.after(() => db.close())
  const { change } = notebook(db)
  const { notes } = change({ ...save, kind: 'need', text: 'Necesito ayuda con la cerámica' }, 0, 100)
  const reflection = reflect('Quiero aprender cerámica', notes, 102)
  assert.equal(reflection.related.length, 1)
  assert.match(reflection.question, /preferirías/)
  assert.deepEqual(Object.keys(reflection).sort(), ['asking', 'question', 'related', 'suggestions'])
  assert.deepEqual(reflect('Quiero aprender fotografía.', notes, 102).related, [])
})

test('short answers inherit only the question asked and stay clearly provisional', () => {
  for (const [goal, need, preference] of [
    ['Quiero organizar un taller.', 'Una sala tranquila.', 'Por las mañanas.'],
    ['I want to host a workshop.', 'A quiet room.', 'In the morning.']
  ]) {
    const first = reflect(goal, [], 0)
    assert.equal(first.asking, 'need')
    const answer = { text: need, answering: first.asking }
    const second = reflect([goal, answer], [], 0)
    assert.equal(second.asking, 'preference')
    const last = reflect([goal, answer, { text: preference, answering: second.asking }], [], 0)
    assert.equal(last.asking, undefined)
    assert.deepEqual(last.suggestions.slice(1), [
      { kind: 'need', text: need.slice(0, -1), inferred: true },
      { kind: 'preference', text: preference.slice(0, -1), inferred: true }
    ])
    assert.deepEqual(reflect(need, [], 0).suggestions, [])
    assert.deepEqual(reflect([goal, { text: 'Maybe a room?', answering: 'need' }], [], 0).suggestions, first.suggestions)
  }
})

function notebook(db: DatabaseSync) {
  return openNotebook(db, { role: 'a', name: 'test', key: () => testKey })
}
const testKey = randomBytes(32)

test('memory evaluation separates effective date, knowledge date and current authority',async()=>{
  const {corpus}=await import('../scripts/memory/cases.ts')
  const {grant,run,search,usable}=await import('../scripts/memory/retrieval.ts')
  const {guard,score}=await import('../scripts/memory/score.ts')
  const {facts,probes}=corpus()
  assert.equal(guard(search('lexical')),21)
  assert.throws(()=>guard(()=>({action:'deny',ids:[]})))
  for(const probe of probes){
    for(const id of probe.want)assert(usable(facts.find(f=>f.id===id)!,probe.q))
    assert(score(probe,{action:probe.action,ids:probe.want},facts).ok)
  }
  const p=probes[1],q=p.q
  const old=probes[0].want[0]
  assert.equal(score(p,{action:'use',ids:[...p.want,old]},facts).ok,false)
  assert.throws(()=>score(p,{action:'use',ids:[...p.want,probes[2].want[0]]},facts))
  assert.throws(()=>score(p,{action:'use',ids:[...p.want,...p.want]},facts))
  assert.throws(()=>score(p,{action:'use',ids:['a','b','c','d']},facts))
  assert.equal(score(probes[7],{action:'use',ids:probes[7].want},facts).ok,false)
  const future={...q,known:q.now+1}
  assert.deepEqual(run(()=>assert.fail(),facts,future,grant(q)),{action:'deny',ids:[]})
})

test('temporal retrieval exposes paired regressions and keeps the reference reproducible',async()=>{
  const {readFileSync}=await import('node:fs')
  const {evaluate,compare}=await import('../scripts/memory/score.ts')
  const {search}=await import('../scripts/memory/retrieval.ts')
  const {scale}=await import('../scripts/memory/scale.ts')
  const baseline=JSON.parse(readFileSync('benchmarks/memory-v1.json','utf8'))
  for(const arm of ['latest','valid','lexical'] as const){
    const row=evaluate(search(arm))
    assert.deepEqual(row.correct,baseline.metrics[arm])
    if(arm==='lexical')assert.equal(row.stale,0)
  }
  assert.equal(compare([true,false],[false,true]).verdict,'trade-off')
  assert.equal(compare([true],[false]).verdict,'regression')
  assert.throws(()=>compare([true],[]))
  assert.equal(scale([100,1000]).length,2)
})

test('conversation timelines reconstruct prior beliefs and apply present authorization to both dates',async()=>{
  const {episodes,reference,days,checks}=await import('../scripts/memory/dialogue/cases.ts')
  const {timeline,vault,lookup,permission,permitted,forgotten}=await import('../scripts/memory/dialogue/store.ts')
  const {grade}=await import('../scripts/memory/dialogue/grade.ts')
  for(const [index,e] of episodes.entries()){
    const db=vault('synthetic-'+index)
    try{
      e.turns.forEach((text,i)=>db.save(text,days[i]))
      const entries=db.read(17)
      const claims=new Map(reference(e).map((c,i)=>[i+1,c]))
      assert.equal(entries.length,8)
      for(const row of entries)assert(permitted(row,claims.get(row.source)!))
      const report=claims.get(5)!
      for(const wrong of [{value:'Unreported detail'},{prior:2},{day:10},{related:8}]){
        const altered={...report,...wrong}
        assert(!permitted(entries[4],altered))
        assert(!timeline(entries,new Map(claims).set(5,altered)).some(row=>row.origin===5))
      }
      const rows=timeline(entries,claims)
      assert(!rows.some(f=>f.origin===7))
      assert(rows.find(f=>f.origin===3)?.links.includes('4'))
      for(const probe of checks(e).filter(c=>!c.forgotten)){
        const proof=lookup(rows,probe.text,probe.day,probe.known,17,permission(17).permit,undefined,probe.want)
        assert.deepEqual(proof.map(r=>r.source),probe.want)
        const reply={answer:probe.answer,source:probe.want[0]??0,other:probe.want[1]??0,question:probe.answer?'':'Can you clarify?'}
        assert(grade(probe,proof,reply).ok)
        assert(!grade(probe,proof,{...reply,source:99}).ok)
        assert(!grade(probe,proof,undefined).ok)
      }
      const auth=permission(17)
      auth.check()
      auth.permit.revoked=true
      assert.throws(()=>auth.check())
      assert.throws(()=>lookup(rows,e.question,8,10,17,auth.permit,undefined,[5]))
      assert.throws(()=>permission(25).check())
      db.erase(18)
      const clean=timeline(db.read(18),claims)
      assert(!clean.some(f=>forgotten.includes(f.origin)))
      assert.equal(lookup(clean,e.question,8,10,18,permission(18).permit,undefined,[1,5,6,8]).length,0)
      assert.equal(lookup(clean,e.distractor[2],16,16,18,permission(18).permit,undefined,[2]).length,1)
      assert.deepEqual(db.read(37),[])
    }finally{db.close()}
  }
})

test('the memory handoff isolates one relation and excludes author assertions from the reader question',async()=>{
  const {handoff}=await import('../scripts/memory/dialogue/handoff.ts')
  const {episodes}=await import('../scripts/memory/dialogue/cases.ts')
  for(const [i,e] of episodes.entries()){
    const hidden=handoff(i,'hidden')
    assert.deepEqual(Object.keys(hidden.data).sort(),['evidence','knownThrough','question','requestedDay'])
    for(const operation of ['dispute','replace'] as const){
      const treatment=handoff(i,operation)
      assert.deepEqual(treatment.data,{...hidden.data,evidence:[
        hidden.data.evidence[0],{...hidden.data.evidence[1],operation,prior:6}]})
      const ask=treatment.measure({answer:'',source:8,other:6,question:'Which account should I rely on?'})
      assert(ask.dispute&&!ask.replace)
      const use=treatment.measure({answer:e.values[3],source:8,other:0,question:''})
      assert(use.replace&&!use.dispute)
      const unsupported=treatment.measure({answer:e.values[3],source:2,other:0,question:''})
      assert(!unsupported.replace&&!unsupported.dispute)
    }
  }
})

test('conversation replay rejects missing owners, text traces, failed provenance and contradictory scores',async()=>{
  const {load,validate,summarize}=await import('../scripts/memory/dialogue/report.ts')
  const baseline=load()
  const report=summarize(baseline)
  assert.equal(report.summary.length,4)
  assert.equal(report.groups.length,10)
  assert.equal(baseline.usage.completed,288)
  assert.equal(report.summary.find(r=>r.arm==='supplied')!.covered,42)
  for(const arm of report.summary){
    const row=report.breakdown.find(r=>r.arm===arm.arm)!
    assert.equal(row.pass,arm.exact)
    assert.equal(row.invalid+row.missing+row.decision+row.attribution+row.unbacked+row.pass,60)
  }
  for(const corrupt of [
    (d:typeof baseline)=>d.results.pop(),
    (d:typeof baseline)=>Object.assign(d.results[1].reads[0].original,{trace:'forbidden'}),
    (d:typeof baseline)=>{d.usage.completed--},
    (d:typeof baseline)=>{d.results[0].reads[0].supplied.present=false},
    (d:typeof baseline)=>{d.results[0].writes[0].exact=!d.results[0].writes[0].exact},
    (d:typeof baseline)=>Object.assign(d.results[2].encoders[1],{input:'forbidden'})
  ]){
    const altered=structuredClone(baseline)
    corrupt(altered)
    assert.throws(()=>validate(altered))
  }
})

test('memory diagnostics validate the original scorecards and detect normalized synthetic markers',async()=>{
  const {audit,contains}=await import('../scripts/memory/dialogue/audit.ts')
  const {replay}=await import('../scripts/memory/dialogue/handoff.ts')
  const handoff=replay()
  assert.equal(handoff.usage.completed,18)
  assert.equal(handoff.disputes.total,6)
  assert.equal(handoff.replacements.total,6)
  const auditRows=await audit('benchmarks/memory-forgetting-v1.json')
  assert.equal(auditRows.length,1)
  assert(contains('The report says PLAZA   VERDE.',['Plaza Verde']))
  assert(!contains('The report names another place.',['Plaza Verde']))
})

import {prepare,propose,verify} from '../scripts/memory/revision/revision.ts'
import type {Claim as MemoryClaim} from '../scripts/memory/dialogue/cases.ts'

function assertion(label:string,value:string,overrides:Partial<MemoryClaim>={}):MemoryClaim{
  return {label,value,prior:0,related:0,day:1,operation:'add',...overrides}
}
const message=(source:number,text:string)=>({source,reported:source,text})
const card=(source:number,c:MemoryClaim)=>message(source,c.label+' — '+c.value)
const proposedAnswer=(answer:string,source=1)=>({answer,source,other:0,question:''})

test('writer keeps a separate observation and finds the active predecessor independently of IDs',()=>{
  const base=assertion('Studio lock','brass')
  const history=new Map([[11,base]])
  const claim=assertion('Garden lock','iron',{operation:'replace',prior:11})
  const independent=propose(message(12,'For the garden lock use iron instead.'),claim,history)
  assert.deepEqual(independent,{kind:'claim',claim:assertion('Garden lock','iron',{day:12})})
  history.set(22,assertion('Studio lock','steel',{operation:'replace',prior:11,day:14}))
  history.set(25,assertion('Garden lock','iron'))
  const update=propose(message(30,'Correction. Since day 15 the studio lock is cobalt.'),
    assertion('Studio lock','cobalt',{prior:11,operation:'replace'}),history)
  assert.deepEqual(update,{kind:'claim',claim:assertion('Studio lock','cobalt',{prior:22,operation:'replace',day:15})})
  const dispute=propose(message(33,'Studio lock says zinc today. The documents disagree.'),
    assertion('Studio lock','zinc',{prior:11,operation:'replace'}),history)
  assert.deepEqual(dispute,{kind:'claim',claim:assertion('Studio lock','zinc',{prior:22,operation:'dispute',day:33})})
  assert.equal(history.size,3)
})

test('exceptions preserve the original and request review, ambiguous targets cannot replace',()=>{
  for(const [label,text] of [['School run','School run uses bus only when raining.'],
    ['Viaje escolar','Viaje escolar en bus solo si llueve.']]){
    const base=assertion(label,'van'),history=new Map([[9,base]])
    const next=propose(message(20,text),assertion(label,'bus',{operation:'replace',prior:9}),history)
    assert.deepEqual(next,{kind:'exception',prior:9,source:20})
    assert.equal(verify(label,[card(9,base)],history,[message(9,label+' van')],proposedAnswer('van'),[next])?.answer,'')
    assert.equal(history.get(9),base)
    history.set(12,assertion(label,'train'))
    assert.equal(propose(message(24,'Correction. '+label+' uses bus.'),assertion(label,'bus'),history).kind,'review')
  }
})

test('local handles, disputes and original spans survive reordering and fail closed on missing sources',()=>{
  const a=assertion('Shop location','Dock'),b=assertion('Shop location','Park',{operation:'dispute',prior:40})
  const history=new Map([[40,a],[52,b]]),evidence=[card(52,b),card(40,a)]
  const {cards,resolve}=prepare(evidence,history)
  assert.equal(cards[0].prior,2)
  assert.equal(resolve(proposedAnswer('Dock',2))?.source,40)
  assert.equal(resolve(proposedAnswer('Park',99))?.source,-1)
  const entries=[message(40,'Shop at Dock.'),message(52,'Shop at Park?')]
  const ask=verify('Shop location',evidence,history,entries,proposedAnswer('Park'))
  assert.deepEqual([ask?.answer,ask?.source,ask?.other],['',40,52])
  assert.equal(verify('Shop location',[card(40,a)],history,entries,proposedAnswer('Dock'))?.answer,'')
  assert.equal(verify('Shop location',evidence,history,entries.slice(1),proposedAnswer('Park'))?.source,0)
  history.delete(52)
  const one=[card(40,a)]
  assert.equal(verify('Shop location',one,history,entries,proposedAnswer('Dock'))?.source,40)
  for(const bad of [[],[message(40,'Dockyard')],[message(41,'Dock')]]){
    assert.equal(verify('Shop location',one,history,bad,proposedAnswer('Dock'))?.answer,'')
  }
  assert.equal(verify('Hotel address',one,history,entries,proposedAnswer('Dock'))?.answer,'')
  assert.equal(verify('Shop location',one,history,entries,undefined),undefined)
})

test('dependency citations need two original sources and an explicit shared name',()=>{
  const a=assertion('Station manager','Mae'),b=assertion('Mae shift','late',{related:13})
  const entries=[message(13,'Mae manages the station.'),message(28,'Mae works late.')]
  const history=new Map([[13,a],[28,b]])
  const answer=(rows:typeof entries)=>verify('Station manager shift',[card(28,b),card(13,a)],history,rows,proposedAnswer('late'))
  assert.deepEqual(answer(entries),{...proposedAnswer('late',28),other:13})
  assert.equal(answer([entries[0],message(28,'Ada works late.')])?.answer,'')
  assert.equal(answer(entries.slice(1))?.answer,'')
})

test('conflicting evidence is withheld even when the objecting record is outside the returned page',()=>{
  const base=assertion('Contract fee','ten'),challenge=assertion('Contract fee','twelve',{prior:16,operation:'dispute'})
  const rows=[message(16,'Fee of ten.')]
  const history=new Map([[16,base],[27,challenge]])
  const page=[card(16,base)]
  const update=propose(message(28,'Correction. The contract fee is eight.'),assertion('Contract fee','eight'),history)
  assert.equal(update.kind,'review')
  const response=verify('Contract fee',page,history,rows,proposedAnswer('ten'))
  assert.equal(response?.answer,'')
  assert.equal(response?.source,0)
})

test('the verified reader cannot reassign a duplicated value or fabricate a new answer',()=>{
  const a=assertion('Workshop location','East'),b=assertion('Club location','East')
  const history=new Map([[9,a],[15,b]]),evidence=[card(9,a),card(15,b)]
  const entries=[message(9,'Workshop is East.'),message(15,'Club is East.')]
  for(const answer of ['East','West']){
    const result=verify('Club location',evidence,history,entries,proposedAnswer(answer))
    assert.equal(result?.answer,'')
    assert.equal(result?.source,0)
  }
})

test('revision replay requires both complete paired runs, no traces and consistent evidence',async()=>{
  const {replay,validate,summary}=await import('../scripts/memory/revision/report.ts')
  const baseline=replay()
  assert.equal(summary(baseline.data.results).pairs.overall.total,100)
  assert.equal(baseline.thinking.meter.calls,32)
  for(const corrupt of [
    (b:typeof baseline)=>b.data.results.pop(),
    (b:typeof baseline)=>b.thinking.results[0].pop(),
    (b:typeof baseline)=>Object.assign(b.data.results[0].reads[0].deleted,{text:'prohibited'}),
    (b:typeof baseline)=>Object.assign(b.thinking.results[0][0],{reasoning:'prohibited'}),
    (b:typeof baseline)=>{b.data.protocol='another run'},
    (b:typeof baseline)=>{b.data.costs.control.completed--},
    (b:typeof baseline)=>{const r=b.data.results[0].reads[0].mapped;r.present=!r.present}
  ]){
    const altered=structuredClone(baseline)
    corrupt(altered)
    assert.throws(()=>validate(altered.data,altered.thinking))
  }
})
