import { requireThat } from '../src/policy.ts'
import { bank, feasible, freshBank, domains, newDomains } from './clarification-bank.ts'
import { digest } from './open-briefs.ts'

export const policies = ['initial','fixed','guided','proactive'] as const
export type Policy = typeof policies[number]
export type Plan = [number,number] | 'wait' | 'failure'
export type Trial = { signal:'specific'|'other'|'complete'|'failure', initial:Plan, fixed:Plan, proactive:Plan }
export type Study = { fresh?:boolean, arithmetic?:boolean, seed:string, hash:string, trials:Trial[], calls:number, bytes:number, ms:number }

function selected(t:Trial,p:Policy) {
  const ask = p==='fixed' || (p==='guided' && t.signal==='specific')
  return { ask, plan:p==='proactive' ? t.proactive : ask ? t.fixed : t.initial }
}

export function report(data:Study) {
  const cases = data.fresh ? freshBank(data.seed) : bank(data.seed)
  requireThat(data.hash === digest(cases) && cases.length === data.trials.length)
  requireThat([data.calls,data.bytes,data.ms].every(n=>Number.isSafeInteger(n) && n>=0))
  const openings = new Map<number,string>()
  const scores = cases.map((c,i) => {
    const t = data.trials[i]
    requireThat(['specific','other','complete','failure'].includes(t.signal))
    if (c.mode !== 'missing') requireThat(digest(t.initial) === digest(t.proactive))
    if (c.mode !== 'complete') {
      const signature = digest([t.signal,t.initial])
      requireThat(!openings.has(c.group) || openings.get(c.group) === signature)
      openings.set(c.group,signature)
    }
    const result = (p:Policy) => {
      const {ask,plan} = selected(t,p)
      requireThat(plan==='wait' || plan==='failure' ||
        (Array.isArray(plan) && plan.length===2 && plan.every(Number.isSafeInteger)))
      const informed = c.mode==='complete' || (c.mode==='missing' && (ask || p==='proactive'))
      const commit = Array.isArray(plan)
      const valid = commit && feasible(c,plan[0],plan[1])
      return { ask,valid,unsupported:commit && !informed,wait:plan==='wait',fail:plan==='failure' }
    }
    return { ...c, result }
  })
  const trials = scores.filter(r=>r.mode==='missing')
  const groups = Array.from({length:24},(_,g)=>trials.filter(r=>r.group===g))
  const count = (rows:typeof trials,p:Policy) => {
    const out = rows.map(r=>r.result(p))
    return { cases:out.length,valid:out.filter(r=>r.valid).length,
      wrong:out.filter(r=>!r.valid && !r.wait && !r.fail).length,questions:out.filter(r=>r.ask).length,
      unsupported:out.filter(r=>r.unsupported).length,abstain:out.filter(r=>r.wait).length,
      failed:out.filter(r=>r.fail).length }
  }
  function comparison(p:Policy) {
    const delta = groups.map(group=>group.reduce((sum,r)=>sum+Number(r.result('guided').valid)-Number(r.result(p).valid),0))
    return paired(delta)
  }
  const metrics = Object.fromEntries(policies.map(p=>[p,{
    ...count(trials,p),twins:groups.filter(g=>g.every(r=>r.result(p).valid)).length,
    domains:(data.fresh ? newDomains : domains).map(d=>count(trials.filter(r=>r.domain===d),p).valid),
    complete:count(scores.filter(r=>r.mode==='complete'),p),
    declined:count(scores.filter(r=>r.mode==='declined'),p)
  }]))
  return { metrics, guidedMinusInitial:comparison('initial'), guidedMinusFixed:comparison('fixed'),
    guidedMinusProactive:comparison('proactive'), signalFailures:data.trials.filter(t=>t.signal==='failure').length,
    calls:data.calls,bytes:data.bytes,ms:data.ms }
}

function paired(delta:number[]) {
  let state = 28731
  const sample = Array.from({length:20000},()=>{
    let value = 0
    for (let i=0;i<delta.length;i++) {
      state = (Math.imul(state,1664525)+1013904223)>>>0
      value += delta[Math.floor(state/4294967296*delta.length)]
    }
    return value
  }).sort((a,b)=>a-b)
  return { gain:delta.reduce((x,y)=>x+y,0), interval:[sample[500],sample[19500]] }
}

export function compare(assisted:Study,direct:Study) {
  requireThat(assisted.fresh && direct.fresh && assisted.arithmetic && !direct.arithmetic &&
    assisted.seed===direct.seed && assisted.hash===direct.hash)
  report(assisted)
  report(direct)
  const delta = Array(24).fill(0)
  freshBank(assisted.seed).forEach((row,i)=>{
    if (row.mode!=='missing') return
    const valid = (t:Trial) => {
      const plan = t.signal==='specific' ? t.fixed : t.initial
      return Number(Array.isArray(plan) && feasible(row,...plan))
    }
    delta[row.group] += valid(assisted.trials[i])-valid(direct.trials[i])
  })
  return paired(delta)
}

// Use one paired draw per twin group. A model change may affect both the
// decision to ask and the feasibility of the plan made after disclosure.
export function compareModels(candidate:Study,reference:Study) {
  requireThat(candidate.seed===reference.seed && candidate.hash===reference.hash &&
    !!candidate.fresh===!!reference.fresh && !!candidate.arithmetic===!!reference.arithmetic)
  const next = report(candidate), base = report(reference)
  requireThat(candidate.calls===reference.calls && candidate.bytes===reference.bytes,
    'Model comparisons require equal call counts and application input bytes.')
  const cases = candidate.fresh ? freshBank(candidate.seed) : bank(candidate.seed)
  function contrast(p:Policy) {
    const delta = Array(24).fill(0)
    let wins=0, losses=0, ties=0
    cases.forEach((row,i)=>{
      if (row.mode!=='missing') return
      const valid = (t:Trial) => {
        const {plan} = selected(t,p)
        return Number(Array.isArray(plan) && feasible(row,...plan))
      }
      const change = valid(candidate.trials[i])-valid(reference.trials[i])
      delta[row.group]+=change
      if (change>0) wins++
      else if (change<0) losses++
      else ties++
    })
    const a=next.metrics[p], b=base.metrics[p]
    return { ...paired(delta), wins,losses,ties,wrong:a.wrong-b.wrong,questions:a.questions-b.questions,
      twins:a.twins-b.twins,unsupported:a.unsupported-b.unsupported,
      complete:a.complete.valid-b.complete.valid, redundant:a.complete.questions-b.complete.questions,
      refusalCommitments:(a.declined.valid+a.declined.wrong)-(b.declined.valid+b.declined.wrong) }
  }
  // Exploratory replay only. Swap the decision to ask across models while
  // keeping each planner's outputs, including every abstention and failure.
  function replay(assessor:Study,planner:Study) {
    const trials = planner.trials.map((t,i)=>({...t,signal:assessor.trials[i].signal}))
    return report({...planner,trials}).metrics.guided
  }
  return { effects:Object.fromEntries(policies.map(p=>[p,contrast(p)])), next, base,
    candidateQuestionsOnly:replay(candidate,reference),
    candidatePlanningOnly:replay(reference,candidate) }
}
