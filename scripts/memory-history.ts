// Retrospective only. No product imports, inference, writes or owner data.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { episodes, checks } from './memory/dialogue/cases.ts'
import { fresh } from './memory/revision/fresh.ts'
import { episodes as tasks, stages as blocks } from './collective/cases.ts'

const bank = <T>(name: string): T =>
  JSON.parse(readFileSync(new URL('../benchmarks/' + name + '.json', import.meta.url), 'utf8'))
function paired(before: boolean[], after: boolean[]) {
  assert.equal(before.length, after.length)
  const counts = { both: 0, gains: 0, losses: 0, neither: 0 }
  before.forEach((a,i) => counts[a ? (after[i] ? 'both' : 'losses') : (after[i] ? 'gains' : 'neither')]++)
  return counts
}

type Score = { present: boolean, ok: boolean, answer: boolean }
const fields = ['operation','value','effective','target','link'] as const
type Dialogue = {
  writes: ({exact: boolean, accepted: boolean} & Record<typeof fields[number],boolean>)[]
  reads: Record<'original'|'learned'|'reviewed'|'supplied',Score>[]
}
type Revision = {writes: {raw: {exact:boolean},candidate: {exact:boolean}}[], reads: Record<'control'|'mapped'|'verified',Score>[]}
const { metrics } = bank<{metrics: Record<string,boolean[]>}>('memory-v1')
const dialogue = bank<{results: Dialogue[]}>('memory-dialogue-v1').results
const revision = bank<{results: Revision[]}>('memory-revision-v1').results
assert.equal(dialogue.length, episodes.length)
assert.equal(revision.length, episodes.length + fresh.length)
const first = dialogue.flatMap(x=>x.reads)
const repeat = revision.slice(0,episodes.length).flatMap(x=>x.reads)
assert.deepEqual(first.map(x=>x.learned.ok),repeat.map(x=>x.control.ok))
const extra = revision.slice(episodes.length).flatMap(x=>x.reads)

// The first failing condition locates a visible loss, not its causal origin.
// In particular an eligible ID does not guarantee a faithful extracted value.
function stages(scores: Score[], histories: typeof episodes) {
  const keys = histories.flatMap(checks)
  assert.equal(scores.length,keys.length)
  const counts = { missingID: 0, answerOrQuestion: 0, attribution: 0, pass: 0 }
  scores.forEach(({present,ok,answer},i)=>{
    if (!keys[i].want.length) assert(present) // no ID required, excluded from ID recall
    if (ok) assert(present && answer)
    counts[ok ? 'pass' : !present ? 'missingID' : !answer ? 'answerOrQuestion' : 'attribution']++
  })
  return {...counts, requiresID: keys.filter(k=>k.want.length).length}
}
const writes = dialogue.flatMap(x=>x.writes)
const acceptedMismatches = Object.fromEntries(fields.map(key=>[
  key, writes.filter(w=>w.accepted && !w[key]).length
]))
function requiredWrites(histories: typeof episodes, records: {exact: boolean}[][], scores: Score[]) {
  const strata = {
    exact: { questions: 0, missingID: 0, pass: 0, excludingDisputes: 0, passOutsideDisputes: 0 },
    imperfect: { questions: 0, missingID: 0, pass: 0, excludingDisputes: 0, passOutsideDisputes: 0 }
  }
  let index = 0
  histories.forEach((history,i) => {
    assert.equal(history.turns.length, records[i].length)
    for (const q of checks(history)) {
      const row = scores[index++]
      if (!q.want.length) continue
      const exact = q.want.every(id=>records[i][id-1].exact)
      const group = exact ? strata.exact : strata.imperfect
      group.questions++
      if (!row.present) group.missingID++
      if (row.ok) group.pass++
      if (q.group !== 'conflict') {
        group.excludingDisputes++
        if (row.ok) group.passOutsideDisputes++
      }
    }
  })
  assert.equal(index, scores.length)
  return strata
}

// Secondary judgments recorded in docs/alpha-5-focus.md in zero-based case order.
type Focus = { i: number, arm: string, pass: boolean }
const focus = bank<{results: Focus[]}>('alpha-five-focus-results').results
function gradeShift(arm:string, blind:string) {
  const rows = focus.filter(x=>x.arm===arm).sort((a,b)=>a.i-b.i)
  rows.forEach((x,i)=>assert.equal(x.i,i))
  return paired(rows.map(x=>x.pass), [...blind].map(x=>x==='1'))
}
// Compare relationships-only against neither. Selection counts cover all
// tasks. The exact range endpoint excludes disjoint tasks, as in EXP-057.
type Role = {complete:number, positive:number, correct:number}
const {results:roles} = bank<{results:Record<'neither'|'relationships',Role[]>}>('collective-v1')
assert.deepEqual(roles.neither.map(x=>x.positive),roles.relationships.map(x=>x.positive))
assert.equal(roles.neither.length,tasks.length)
function contrast(block:number) {
  function flags(rows:Role[],feasible:boolean) {
    return rows.filter((x,i)=>tasks[i].block===block && (!feasible||x.positive))
      .map(x=>Boolean(feasible ? x.correct : x.complete))
  }
  return {
    bothCurrent: paired(flags(roles.neither,false),flags(roles.relationships,false)),
    exactRange: paired(flags(roles.neither,true),flags(roles.relationships,true))
  }
}
const report = {
  relationship057: Object.fromEntries(blocks.map((name,i)=>[name,contrast(i)])),
  retrieval065: {
    lexicalToSemantic: paired(metrics.lexical,metrics.semantic),
    lexicalToLink: paired(metrics.lexical,metrics.graph),
    postToPre: paired(metrics.post,metrics.fusion),
  },
  dialogue066: {
    acceptedMismatches,
    exactToAccepted: paired(writes.map(x=>x.exact),writes.map(x=>x.accepted)),
    byWrite: requiredWrites(episodes,dialogue.map(x=>x.writes),first.map(x=>x.learned)),
    original: stages(first.map(x=>x.original),episodes),
    learned: stages(first.map(x=>x.learned),episodes),
    reviewed: stages(first.map(x=>x.reviewed),episodes),
    supplied: stages(first.map(x=>x.supplied),episodes),
    learnedToReviewed: paired(first.map(x=>x.learned.ok),first.map(x=>x.reviewed.ok)),
    reviewedToSupplied: paired(first.map(x=>x.reviewed.ok),first.map(x=>x.supplied.ok)),
  },
  additional067: {
    byWrite: requiredWrites(fresh,revision.slice(episodes.length).map(x=>x.writes.map(w=>w.raw)),extra.map(x=>x.control)),
    control: stages(extra.map(x=>x.control),fresh),
    mapped: stages(extra.map(x=>x.mapped),fresh),
    verified: stages(extra.map(x=>x.verified),fresh),
    controlToVerified: paired(extra.map(x=>x.control.ok),extra.map(x=>x.verified.ok)),
  },
  mechanicalToMasked117: {
    empty: gradeShift('empty','00010010'), project: gradeShift('project','10110001'), broad: gradeShift('broad','11110010')
  },
}
console.log(JSON.stringify(report,null,2))
