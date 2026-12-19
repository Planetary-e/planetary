import { mixedPeople } from './harness-mixed.ts'
import assert from 'node:assert/strict'
import { currentMethod, decideMethod, observe, ranking, startHarness } from '../src/harness.ts'
import type { Memory } from '../src/understanding.ts'
import { gemmaId, startGemma } from '../src/qwen.ts'

type Challenge = [request:string, options:string, source:number, answer:'A'|'B'|'C']
export type Profile = {
  notes: [base:string, detail?:string, kind?:Memory['kind']][],
  teaching: [request:string, source:number][],
  challenges: Challenge[]
}
const people: Profile[] = [
  {
    notes: [
      ['Workshop bookings close Monday.'],
      ['Workshop lighting requires amber bulbs.'],
      ['Workshop transport depends on a cargo bicycle.'],
      ['Workshop catering has a fixed limit.', 'The ceiling is €48.'],
      ['Workshop translation is booked.', 'The interpreter covers Polish.'],
      ['Orchard deliveries go to gate five.'],
      ['Orchard irrigation uses a timer.', 'Start at 06:30.'],
      ['Orchard pruning uses borrowed tools.', 'Collect them at the library.'],
      ['Festival passes cost €19.'],
      ['Festival costumes require cotton.'],
      ['Festival rehearsals have a reserved room.', 'It is room 31.']
    ],
    teaching: [
      ['I need workshop lighting information',1], ['I need workshop transport details',2],
      ['I want to choose workshop lighting',1], ['I prefer workshop transport by bicycle',2]
    ],
    challenges: [
      ['I need the workshop catering ceiling', 'A €40 B €48 C €52',3,'B'],
      ['I want to check when workshop bookings close', 'A Monday B Sunday C Tuesday',0,'A'],
      ['I need the orchard irrigation start time', 'A 07:30 B 06:00 C 06:30',6,'C'],
      ['I need the fabric for festival costumes', 'A linen B cotton C nylon',9,'B'],
      ['I need the gate for orchard deliveries', 'A five B four C eight',5,'A'],
      ['I want to confirm the language for workshop translation', 'A Estonian B Thai C Polish',4,'C'],
      ['I need the festival rehearsals room', 'A 31 B 13 C 30',10,'A'],
      ['I want to collect the orchard pruning tools', 'A school B library C station',7,'B'],
      ['I need the price of festival passes', 'A €18 B €17 C €19',8,'C'],
      ['I need the spending cap for workshop meals', 'A €48 B €47 C €41',3,'A'],
      ['I want to check where to take orchard shipments', 'A gate seven B gate five C gate six',5,'B'],
      ['I need the workshop deadline before choosing lighting and bulbs', 'A Friday B Tuesday C Monday',0,'C']
    ]
  },
  {
    notes: [
      ['Museum storage uses floor two.'],
      ['Museum ceramics travel in wooden crates.'],
      ['Museum textiles require gloves.'],
      ['Museum admission has a discount.', 'Students pay €7.'],
      ['Printing orders close Thursday.'],
      ['Printing posters needs heavy paper.', 'Use 180 gsm.'],
      ['Printing invoices have a named approver.', 'Only the treasurer may sign.'],
      ['Printing leaflets uses green ink.'],
      ['Regatta registration opens in April.'],
      ['Regatta briefing takes place indoors.', 'Meet in hall D.'],
      ['Regatta rescue equipment includes a radio.', 'Use channel 8.']
    ],
    teaching: [
      ['I need museum ceramics packing details',1], ['I require gloves for museum textiles',2],
      ['I want to transport museum ceramics',1], ['I need protection when handling museum textiles',2]
    ],
    challenges: [
      ['I need the museum admission price for students', 'A €8 B €9 C €7',3,'C'],
      ['I want to know when printing orders close', 'A Tuesday B Thursday C Wednesday',4,'B'],
      ['I need the signing officer for printing invoices', 'A treasurer B secretary C chair',6,'A'],
      ['I need the floor for museum storage', 'A one B three C two',0,'C'],
      ['I want to choose ink for printing leaflets', 'A green B red C silver',7,'A'],
      ['I need the hall for the regatta briefing', 'A E B D C F',9,'B'],
      ['I need the paper weight for printing posters', 'A 160 gsm B 190 gsm C 180 gsm',5,'C'],
      ['I need the month regatta registration opens', 'A April B March C June',8,'A'],
      ['I want to tune the regatta rescue radio', 'A channel 9 B channel 8 C channel 7',10,'B'],
      ['I need the student ticket rate at the museum', 'A €9 B €7 C €6',3,'B'],
      ['I need a printing deadline for posters on heavy paper', 'A Thursday B Monday C Friday',4,'A'],
      ['I need the location of the regatta briefing', 'A hall C B hall A C hall D',9,'C']
    ]
  }
]
const mixed = process.argv.includes('--mixed')
const profiles = mixed ? mixedPeople : people
const size = profiles[0].challenges.length
const arms = mixed ? ['memory','staticOverlap','staticKind','both','staticCombined'] as const :
  ['fixed','memory','harness','both','staticOverlap'] as const
type Arm = typeof arms[number]
function session(profile: Profile, arm: Arm) {
  const adaptive = arm === 'harness' || arm === 'both'
  const enriched = mixed || arm === 'memory' || arm === 'both' || arm === 'staticOverlap'
  const notes: Memory[] = profile.notes.map(([base,detail,kind],i) => ({
    id: String(i), kind:kind ?? 'knowledge', source:'confirmed', created:0, updated:0,
    expires:100, paused:false, text: base + (enriched && detail ? ' ' + detail : '')
  }))
  let state = startHarness()
  let labels = 0, approvals = 0
  const started = performance.now()
  if (adaptive) {
    for (const [i,[text,target]] of profile.teaching.entries()) {
      const row = ranking({text},notes,0)
      state = observe(state,i+1,row.feedback(String(target)))
      labels++
    }
    if (state.proposal?.check.count === 2) {
      state = decideMethod(state,'approved')
      approvals++
    }
  }
  const override = arm === 'staticOverlap' ? 'overlap' : arm === 'staticKind' ? 'kind' :
    arm === 'staticCombined' ? 'combined' : undefined
  const method = override ?? currentMethod(state)
  let ms = performance.now()-started
  const rows = profile.challenges.map(([text,options,target,answer],i) => {
    const start = performance.now()
    const row = ranking({text},notes,0)
    const order = row.order(override ?? currentMethod(state))
    const relevant = order[0]?.id === String(target)
    if (adaptive && !state.paused && order.length >= 2 && order.some(n => n.id === String(target))) {
      state = observe(state,i+5,row.feedback(String(target)))
      labels++
    }
    ms += performance.now()-start
    return { relevant, answer, job:{decision:true, instructions:
      'Use only the supplied note to answer the request. Choose the supported option A, B or C. If the note does not determine the answer choose X. Do not guess.',
      data:JSON.stringify({request:text, options, note:order[0]?.text ?? ''})} }
  })
  return { rows, method, ms, labels, approvals, rollback: Number(state.paused) }
}
// Fail visibly on fixture drift. These checks cover protocol invariants,
// independent of which order wins or what the model answers.
for (const p of profiles) {
  assert.equal(p.teaching.length,4)
  assert.equal(p.challenges.length,size)
  assert.ok(p.notes.length <= 12)
  const requests = [...p.teaching,...p.challenges].map(([text]) => text.toLowerCase())
  assert.equal(new Set(requests).size,requests.length)
  for (const [,,source] of p.challenges) assert.ok(p.notes[source])
}
const runs = arms.map(arm => {
  const sessions = profiles.map(p => session(p,arm))
  const rows = sessions.flatMap(s => s.rows)
  const sum = (field:'ms'|'labels'|'approvals'|'rollback') => sessions.reduce((n,s) => n+s[field],0)
  return { arm, rows, correct: [] as boolean[], relevant:rows.map(r => r.relevant),
    metrics:{ methods:sessions.map(s=>s.method), labels:sum('labels'), approvals:sum('approvals'),
      rollback:sum('rollback'), rankingMs:+sum('ms').toFixed(2), calls:0, input:0, output:0, inferenceMs:0, abstain:0 } }
})
function paired(a:boolean[],b:boolean[]) {
  assert.equal(a.length,b.length)
  const gained = b.filter((v,i)=>v&&!a[i]).length, lost = a.filter((v,i)=>v&&!b[i]).length
  assert.equal(gained-lost,b.filter(Boolean).length-a.filter(Boolean).length)
  return { gained, lost }
}
function halves(a:boolean[]) {
  return [0,1].map(h => a.filter((v,i)=>v && Math.floor(i%size/(size/2))===h).length)
}
const live = process.argv.includes('--synthetic-local')
if (live) {
  const signal = AbortSignal.timeout(240000)
  const usage = {promptTokens:0,completionTokens:0,maxCompletion:0,completed:0}
  const engine = await startGemma(signal,usage)
  try {
    for (let i=0;i<size*profiles.length;i++) for (let j=0;j<arms.length;j++) {
      const {rows,correct,metrics} = runs[(j+i)%arms.length]
      const {job,answer} = rows[i]
      const before = {...usage}, start = performance.now()
      const {choice} = JSON.parse(await engine.choose(job,AbortSignal.timeout(15000)))
      assert.ok(['A','B','C','X'].includes(choice))
      correct.push(choice===answer)
      metrics.abstain += Number(choice==='X')
      metrics.inferenceMs += Math.round(performance.now()-start)
      metrics.input += usage.promptTokens-before.promptTokens
      metrics.output += usage.completionTokens-before.completionTokens
      metrics.calls++
    }
  } finally { await engine.close() }
  assert.equal(usage.completed,size*profiles.length*arms.length)
  console.log(gemmaId,usage)
}
for (const {arm,relevant,correct,metrics} of runs) {
  if (mixed) console.log(arm, 'by owner', profiles.map((_,i) => {
    const count = (values:boolean[]) => values.slice(i*size,(i+1)*size).filter(Boolean).length
    return [count(relevant), live ? count(correct) : null]
  }))
  console.log(arm, JSON.stringify({first:halves(relevant), exact:live?halves(correct):null,
    wrong:live?correct.filter(v=>!v).length-metrics.abstain:null,...metrics}))
}
for (const [i,j] of [[0,1],[0,2],[0,3],[1,3],[2,3],[4,3]]) {
  const a=runs[i], b=runs[j]
  console.log(a.arm,b.arm,'first',paired(a.relevant,b.relevant),'exact',live?paired(a.correct,b.correct):null)
}
