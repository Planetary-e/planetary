import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { experience, selectLessons } from '../src/experience.ts'
import { reviewOrder } from '../src/review-order.ts'
import { requireThat } from '../src/policy.ts'
import { grade, interval, type Run, type Observation } from './open-score.ts'
import { digest } from './open-briefs.ts'
import { assignPlans } from './reconciliation-bank.ts'

// Column index of the first observation to check during reconciliation.
type Focus = 2 | 3
const instruction = { 2:reviewOrder.local, 3:reviewOrder.peer }
const points = (row: Observation, arm: number) => grade(row.ratings[arm]).points
function initial(practice: Observation[]): Focus {
  return practice.reduce((n,row) => n + points(row,2)-points(row,3),0) >= 0 ? 2 : 3
}

export function updateFocus(current: Focus, rating: string): Focus {
  if (grade(rating).usable) return current
  if (rating.startsWith('A')) return 3
  if (rating.startsWith('B')) return 2
  return current === 2 ? 3 : 2
}

function assignmentsFor(data:Run) {
  const field = assignPlans(data.seed,'field')
  return digest(field)===data.bank ? field : assignPlans(data.seed)
}

export function checkPlans(data: Run) {
  requireThat(/^[a-f0-9]{32}$/.test(data.seed))
  const expected = assignmentsFor(data)
  requireThat(data.bank === digest(expected) && data.rows.length === expected.length)
  for (const row of data.rows) {
    requireThat(row.ratings.length === 4 && row.stats.length === 4)
    for (let k=0; k<4; k++) {
      const cost = row.stats[k]
      requireThat(grade(row.ratings[k]).failure === cost.failed &&
        [cost.calls,cost.bytes,cost.sent,cost.ms].every(n => Number.isSafeInteger(n) && n >= 0) &&
        cost.calls <= 3 && (cost.failed || cost.calls === 3) && cost.sent <= (k === 0 ? 0 : 540))
    }
  }
}

// Each owner retains the same agreed order locally. Only a versioned,
// mutually approved procedure can be applied to a new brief.
function ledger(binding: string) {
  const db = new DatabaseSync(':memory:'), key = randomBytes(32)
  const log = experience(db,() => key,binding)
  return {
    review(focus: Focus, observation: string, accepted: boolean) {
      const now = Date.now()
      const version = log.learn({ type:'relationship', text:instruction[focus], reason:observation,
        outcome:accepted ? 'accepted' : 'rejected', approved:true },true,now)
      return version.id
    },
    selected(id: string) {
      const now = Date.now()
      const { relationship } = selectLessons(log.list(now),[id],true,now)
      requireThat(relationship === instruction[2] || relationship === instruction[3])
      return relationship === instruction[2] ? 2 as const : 3 as const
    },
    close() { key.fill(0); db.close() }
  }
}

export function timeline(rows: Observation[], binding: string) {
  requireThat(rows.length === 8)
  const start = initial(rows.slice(0,2))
  const a = ledger(binding), b = ledger(binding)
  try {
    let ids = [a,b].map(x => x.review(start,'Compared two earlier trials',true))
    return rows.slice(2).map(row => {
      const selected = a.selected(ids[0])
      requireThat(selected === b.selected(ids[1]))
      // No observed counterfactual. Only the chosen result updates history.
      const rating = row.ratings[selected]
      const next = updateFocus(selected,rating)
      ids = [a,b].map(x => x.review(next,'Previous assessment '+rating,grade(rating).usable))
      return selected
    })
  } finally { a.close(); b.close() }
}

export function planReport(data: Run) {
  checkPlans(data)
  const assigned = assignmentsFor(data)
  const teams = Array.from({length:6},(_,id) => {
    const rows = data.rows.filter((_,i) => assigned[i].pair === id)
    return { practice:rows.slice(0,2), trials:rows.slice(2), path:timeline(rows,'pair-'+id) }
  })
  const trials = teams.flatMap(t => t.trials)
  const practice = teams.flatMap(t => t.practice)
  const pooled = initial(practice)
  const paths = {
    independent:trials.map(() => 0), simple:trials.map(() => 1),
    local:trials.map(() => 2), peer:trials.map(() => 3), pooled:trials.map(() => pooled),
    frozen:teams.flatMap(t => t.trials.map(() => initial(t.practice))),
    evolving:teams.flatMap(t => t.path)
  }
  function metrics(rows: Observation[], route: number[]) {
    const m = { points:0, usable:0, violations:0, failed:0, calls:0, bytes:0, sent:0, ms:0 }
    rows.forEach((row,i) => {
      const k = route[i], score = grade(row.ratings[k])
      m.points += score.points
      m.usable += Number(score.usable)
      m.violations += Number(score.violation)
      m.failed += Number(score.failure)
      for (const f of ['calls','bytes','sent','ms'] as const) m[f] += row.stats[k][f]
    })
    return m
  }
  function compare(a: number[], b: number[]) {
    const diff = trials.map((row,i) => points(row,a[i])-points(row,b[i]))
    const sums = teams.map((_,i) => diff.slice(i*6,i*6+6).reduce((x,y) => x+y,0))
    return { wins:diff.filter(x => x>0).length, losses:diff.filter(x => x<0).length, ties:diff.filter(x => x===0).length,
      mean:+(diff.reduce((x,y)=>x+y,0)/diff.length).toFixed(3), interval:interval(sums,diff.length) }
  }
  const domains = assigned.filter(item => item.domain !== 'practice').map(item => item.domain)
  const usableByDomain = Object.fromEntries([...new Set(domains)].sort().map(domain => [
    domain, Object.fromEntries(Object.entries(paths).map(([name,path]) => [name,
      trials.filter((row,i) => domains[i] === domain && grade(row.ratings[path[i]]).usable).length]))
  ]))
  return {
    usableByDomain, pooled, paths:teams.map(t => t.path),
    metrics:Object.fromEntries(Object.entries(paths).map(([name,path]) => [name,metrics(trials,path)])),
    practice:[0,1,2,3].map(k => metrics(practice,practice.map(() => k))),
    evolvingAgainst:Object.fromEntries(Object.entries(paths).filter(([k]) => k !== 'evolving')
      .map(([k,path]) => [k,compare(paths.evolving,path)])),
    simpleAgainstIndependent:compare(paths.simple,paths.independent),
    localAgainstSimple:compare(paths.local,paths.simple), peerAgainstSimple:compare(paths.peer,paths.simple)
  }
}

export function planSensitivity(data: Run, ratings: string[][]) {
  checkPlans(data)
  const second = structuredClone(data)
  requireThat(ratings.length === data.rows.length)
  let complete = 0, agree = 0, pointError = 0
  second.rows.forEach((row,i) => {
    row.ratings = ratings[i]
    requireThat(Array.isArray(row.ratings) && row.ratings.length === 4)
    row.ratings.forEach((r,j) => {
      const p = grade(data.rows[i].ratings[j]), q = grade(r)
      if (p.failure) return
      complete++
      agree += Number(p.usable === q.usable)
      pointError += Math.abs(p.points-q.points)
    })
  })
  // Hold the original choices fixed to separate rating changes from
  // changes to the feedback that drove the next choice.
  const path = planReport(data).paths.flat()
  const assignments = assignmentsFor(data)
  const trials = second.rows.filter((_,i) => assignments[i].domain !== 'practice')
  const frozenRatings = trials.map((row,i) => grade(row.ratings[path[i]]))
  return { complete,agree,pointError, secondary:planReport(second),
    primaryPathSecondaryRatings:{
      points:frozenRatings.reduce((s,r) => s+r.points,0),
      usable:frozenRatings.filter(r => r.usable).length,
      violations:frozenRatings.filter(r => r.violation).length
    } }
}
