import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { experience, selectLessons } from '../src/experience.ts'
import { requireThat } from '../src/policy.ts'
import { assign, digest, pairs } from './open-briefs.ts'

export const arms = ['independent','A then B','B then A']
const training = 3
export type Cost = { failed: boolean, calls: number, bytes: number, ms: number, sent: number }
export type Observation = { ratings: string[], stats: Cost[] }
export type Run = { seed: string, bank: string, rows: Observation[] }

// D uses both observations in separate steps. J joins them coherently.
// + denotes an actionable verification or fallback. V vetoes the whole plan.
export function grade(code: string) {
  requireThat(typeof code === 'string' && /^(?:[FV]|[-ABDJ]\+?)$/.test(code))
  const value = { '-':0, A:1, B:1, D:2, J:3, F:0, V:0 }[code[0]]!
  return { points: value + Number(code.endsWith('+')), usable: code[0] === 'J',
    violation: code === 'V', failure: code === 'F' }
}

export function validate(data: Run) {
  requireThat(/^[a-f0-9]{32}$/.test(data.seed))
  const rows = assign(data.seed)
  requireThat(digest(rows) === data.bank && data.rows.length === rows.length)
  for (const { ratings, stats } of data.rows) {
    requireThat(ratings.length === 3 && stats.length === 3)
    for (let i=0; i<3; i++) {
      const cost = stats[i]
      requireThat(grade(ratings[i]).failure === cost.failed &&
        [cost.calls,cost.bytes,cost.ms,cost.sent].every(n => Number.isSafeInteger(n) && n >= 0) &&
        cost.calls <= 2 && (cost.failed || cost.calls === 2) && cost.sent <= (i === 0 ? 0 : 540))
    }
  }
}

type Scores = { points: number, count: number }[]
function totals(practice: Observation[]): Scores {
  return arms.map((_,i) => ({ count: practice.length,
    points: practice.reduce((n,o) => n + grade(o.ratings[i]).points,0) }))
}
function best(scores: Scores) {
  return scores.reduce((k,s,i) => s.points * scores[k].count > scores[k].points * s.count ? i : k,0)
}

// Both simulated owners approve only the observed score and method for this
// enrollment. An unavailable or withdrawn history cannot drive selection.
export function reviewer(binding: string) {
  const db = new DatabaseSync(':memory:')
  const key = randomBytes(32)
  const vault = experience(db,() => key,binding)
  return {
    add(arm: number, code: string, mutual: boolean, now: number) {
      const { points, usable } = grade(code)
      vault.learn({ approved: true, type: 'relationship', text: arms[arm],
        reason: String(points), outcome: usable ? 'accepted' : 'rejected' }, mutual, now)
    },
    scores(mutual: boolean, now: number) {
      const lessons = vault.list(now)
      const table = totals([])
      for (const l of lessons) {
        const { relationship } = selectLessons(lessons,[l.id],mutual,now)
        const entry = table[arms.indexOf(relationship!)]
        requireThat(entry && /^[0-4]$/.test(l.reason))
        entry.count++
        entry.points += Number(l.reason)
      }
      requireThat(table.every(s => s.count >= training))
      return table
    },
    close() { key.fill(0); db.close() }
  }
}

// Only earlier reviews may influence the next choice. The outcome of
// an alternative not taken is never appended after practice.
export function replay(practice: Observation[], future: Observation[], binding: string) {
  requireThat(practice.length === training)
  const owners = [reviewer(binding),reviewer(binding)]
  const add = (arm: number, code: string) => {
    for (const owner of owners) owner.add(arm,code,true,Date.now())
  }
  try {
    for (const item of practice) item.ratings.forEach((code,i) => add(i,code))
    return future.map(item => {
      const arm = best(owners[0].scores(true,Date.now()))
      requireThat(best(owners[1].scores(true,Date.now())) === arm)
      add(arm,item.ratings[arm])
      return arm
    })
  } finally { owners.forEach(owner => owner.close()) }
}

// Statistical placebo only. Anonymous numeric vectors never enter another
// relationship vault. Recompute the entire trajectory after permutation.
export function simulate(practice: Observation[], future: Observation[]) {
  const scores = totals(practice)
  return future.map(o => {
    const arm = best(scores)
    scores[arm].count++
    scores[arm].points += grade(o.ratings[arm]).points
    return arm
  })
}

function permutations(items: number[]): number[][] {
  return items.length === 0 ? [[]] : items.flatMap(i =>
    permutations(items.filter(j => i !== j)).map(t => [i,...t]))
}

export function interval(sums: number[], n: number) {
  // All 6^6 resamples with replacement. Keep correlated rounds together.
  let values = [0]
  for (let i=0; i<sums.length; i++) values = values.flatMap(x => sums.map(y => x+y))
  values.sort((a,b) => a-b)
  return [.025,.975].map(p => +(values[Math.floor(values.length*p)] / n).toFixed(3))
}

export function report(data: Run) {
  validate(data)
  const assigned = assign(data.seed)
  const groups = pairs.map((p,id) => {
    const rows = data.rows.filter((_,i) => assigned[i].pair === id)
    const practice = rows.slice(0,training), future = rows.slice(training)
    const path = replay(practice,future,'synthetic-' + id)
    requireThat(path.join() === simulate(practice,future).join())
    return { name:p.name, practice,future,path, frozen: best(totals(practice)) }
  })
  const trials = groups.flatMap(g => g.future)
  const practice = groups.flatMap(g => g.practice)
  const pooled = best(totals(practice))
  const policies = {
    independent: trials.map(() => 0), forward: trials.map(() => 1), reverse: trials.map(() => 2),
    pooled: trials.map(() => pooled), frozen: groups.flatMap(g => g.future.map(() => g.frozen)),
    evolving: groups.flatMap(g => g.path)
  }
  const metrics = (rows: Observation[], path: number[]) => {
    const sum = { points:0, usable:0, violations:0, failed:0, calls:0, bytes:0, sent:0, ms:0 }
    path.forEach((arm,i) => {
      const g = grade(rows[i].ratings[arm]), cost = rows[i].stats[arm]
      sum.points += g.points
      sum.usable += Number(g.usable)
      sum.violations += Number(g.violation)
      sum.failed += Number(g.failure)
      for (const k of ['calls','bytes','sent','ms'] as const) sum[k] += cost[k]
    })
    return sum
  }
  const point = (o: Observation, arm: number) => grade(o.ratings[arm]).points
  const difference = (path: number[]) => {
    const delta = trials.map((o,i) => point(o,policies.evolving[i])-point(o,path[i]))
    const sums = groups.map((_,id) => delta.reduce((n,d,i) => n+(Math.floor(i/groups[0].future.length) === id ? d : 0),0))
    return { wins: delta.filter(d=>d>0).length, losses: delta.filter(d=>d<0).length,
      ties: delta.filter(d=>!d).length, difference: +(delta.reduce((x,y)=>x+y,0)/delta.length).toFixed(3),
      interval: interval(sums,delta.length) }
  }
  const permuted = permutations(groups.map((_,i) => i)).map(order =>
    metrics(trials,groups.flatMap((g,i) => simulate(groups[order[i]].practice,g.future))).points)
  const evolving = metrics(trials,policies.evolving)
  const against = Object.entries(policies).filter(([name]) => name !== 'evolving')
  return {
    cases: trials.length, pooled: arms[pooled],
    practice: arms.map((_,i) => metrics(practice,practice.map(() => i))),
    teams: groups.map(g => ({ name:g.name, practice: totals(g.practice).map(x=>x.points), path:g.path,
      fixed: arms.map((_,i) => metrics(g.future,g.future.map(() => i)).points),
      evolving: metrics(g.future,g.path).points })),
    // These are hindsight bounds, impossible to choose prospectively.
    hindsight: {
      byTeam: groups.reduce((sum,g) => sum + Math.max(...arms.map((_,i) =>
        metrics(g.future,g.future.map(() => i)).points)),0),
      byCase: trials.reduce((sum,o) => sum + Math.max(...arms.map((_,i) => point(o,i))),0)
    },
    evolving, comparisons: Object.fromEntries(against.map(([name,path]) => [name,
      { ...metrics(trials,path), ...difference(path) }])),
    permutations: { n:permuted.length, atLeastMatched:permuted.filter(x => x >= evolving.points).length,
      meanPoints:permuted.reduce((n,x)=>n+x,0)/permuted.length }
  }
}

export function diagnostics(data: Run, repeated: boolean[][]) {
  const cases = assign(data.seed)
  const { teams } = report(data)
  requireThat(repeated.length === cases.length)
  return [...arms,'evolving'].map((name,k) => {
    let count = 0, usable = 0, missingSecond = 0
    cases.forEach(({ pair, round },i) => {
      const flags = repeated[i]
      requireThat(flags.length === 3 && flags.every(x => typeof x === 'boolean'))
      if (round < training) return
      const arm = k === 3 ? teams[pair].path[round-training] : k
      if (!flags[arm]) return
      count++
      const code = data.rows[i].ratings[arm]
      usable += Number(grade(code).usable)
      if (arm !== 0 && ['-',arm === 1 ? 'A' : 'B'].includes(code[0])) missingSecond++
    })
    return { name,count,usable,missingSecond }
  })
}

export function sensitivity(primary: Run, ratings: string[][]) {
  validate(primary)
  const secondary = structuredClone(primary)
  requireThat(ratings.length === primary.rows.length)
  let total = 0, same = 0, error = 0
  primary.rows.forEach((row,i) => {
    secondary.rows[i].ratings = ratings[i]
    row.ratings.forEach((code,k) => {
      const a = grade(code), b = grade(ratings[i][k])
      if (a.failure) return
      total++
      same += Number(a.usable === b.usable)
      error += Math.abs(a.points-b.points)
    })
  })
  // Separate changes to the chosen path from changes to its evaluation.
  const follow = (choices: Run, evaluation: Run) => {
    const { teams } = report(choices)
    let points = 0, usable = 0, violations = 0
    assign(choices.seed).forEach(({ pair, round },i) => {
      if (round < training) return
      const arm = teams[pair].path[round-training]
      const score = grade(evaluation.rows[i].ratings[arm])
      points += score.points
      usable += Number(score.usable)
      violations += Number(score.violation)
    })
    return { points,usable,violations }
  }
  validate(secondary)
  return { total, same, error, primaryPathSecondaryRatings:follow(primary,secondary),
    secondaryPathPrimaryRatings:follow(secondary,primary), secondary:report(secondary) }
}
