// Method induction v1. A tiny declarative language with five yes/no tests
// and four text outcomes. No generated source, effect, prompt or tool call.
const fields = ['blocked', 'outside', 'reversible', 'stale', 'urgent'] as const
type Field = typeof fields[number]
export type MethodFacts = Record<Field, boolean>
const labels = {
  source: 'Check the source and date before relying on it.',
  dependency: 'Identify the missing prerequisite and check it first.',
  question: 'Draft one question for a contributor. Check permission separately.',
  draft: 'Prepare the part you can do privately.'
}
type Step = keyof typeof labels
const steps = Object.keys(labels) as Step[]
type Tree = Step | { field: Field, yes: Tree, no: Tree }
export type Example = { facts: MethodFacts, best: Step }

function requireInput(condition: unknown): asserts condition {
  if (!condition) throw Error('Review the method and its evidence.')
}

function record(value: object, keys: readonly string[]) {
  requireInput(value && Object.getPrototypeOf(value) === Object.prototype &&
    Reflect.ownKeys(value).length === keys.length && keys.every(k => {
      const field = Object.getOwnPropertyDescriptor(value,k)
      return field?.enumerable && Object.hasOwn(field,'value')
    }))
}

function valid(facts: MethodFacts) {
  record(facts,fields)
  requireInput(fields.every(k => typeof facts[k] === 'boolean'))
}

// Prefer fewer training mistakes, then fewer conditions. Fixed field and
// label order break remaining ties without ever looking at the later cases.
type Fit = { tree: Tree, mistakes: number, tests: number }
const depth = 4
function fit(rows: Example[], remaining: readonly Field[], budget: number): Fit {
  let best: Fit = {tree:'draft', mistakes:rows.length, tests:0}
  for (const step of steps) {
    const mistakes = rows.filter(r => r.best !== step).length
    if (mistakes < best.mistakes) best = {tree:step,mistakes,tests:0}
  }
  if (!budget || !best.mistakes) return best
  for (const field of remaining) {
    const yes = rows.filter(r => r.facts[field])
    if (!yes.length || yes.length === rows.length) continue
    const rest = remaining.filter(k => k !== field)
    const a = fit(yes,rest,budget-1)
    const b = fit(rows.filter(r => !r.facts[field]),rest,budget-1)
    const mistakes = a.mistakes + b.mistakes, tests = a.tests + b.tests + 1
    if (mistakes < best.mistakes || (mistakes === best.mistakes && tests < best.tests)) {
      best = {tree:{field,yes:a.tree,no:b.tree},mistakes,tests}
    }
  }
  return best
}

const conditions: Record<Field,[string,string]> = {
  stale:['a source is outdated','sources are current'],
  blocked:['a prerequisite is missing','prerequisites are met'],
  outside:['someone else is needed','no contributor is needed'],
  urgent:['the deadline is within 48 hours','the deadline is later'],
  reversible:['the step is reversible','the step is hard to undo']
}
function explain(tree: Tree, path: string[] = []): string[] {
  if (typeof tree === 'string') return [path.length ?
    'If '+path.join(' and ')+', '+labels[tree][0].toLowerCase()+labels[tree].slice(1) : labels[tree]]
  return [...explain(tree.yes,[...path,conditions[tree.field][0]]),
    ...explain(tree.no,[...path,conditions[tree.field][1]])]
}

// Capability-free interpreter. Generated nodes are private to the closure.
// There is no API for loading a caller-supplied tree or running an action.
function compile(tree: Tree) {
  return {
    rules: () => explain(tree),
    choose(facts: MethodFacts): Step {
      valid(facts)
      let node = tree
      for (let i=0; i<depth && typeof node !== 'string'; i++) {
        node = facts[node.field] ? node.yes : node.no
      }
      requireInput(typeof node === 'string' && steps.includes(node))
      return node
    }
  }
}

export function induce(rows: Example[], maxDepth=depth) {
  requireInput(Array.isArray(rows) && rows.length>=2 && rows.length<=32 &&
    Object.getPrototypeOf(rows) === Array.prototype && Reflect.ownKeys(rows).length === rows.length + 1 &&
    Number.isInteger(maxDepth) && maxDepth>=0 && maxDepth<=depth)
  const seen = new Set<string>()
  const samples: Example[] = []
  for (let i=0; i<rows.length; i++) {
    const item = Object.getOwnPropertyDescriptor(rows,i)
    requireInput(item?.enumerable && Object.hasOwn(item,'value'))
    const row: Example = item.value
    record(row,['facts','best'])
    valid(row.facts)
    requireInput(steps.includes(row.best))
    const key = fields.map(f => Number(row.facts[f])).join('')
    requireInput(!seen.has(key))
    seen.add(key)
    samples.push({facts:{...row.facts},best:row.best})
  }
  return compile(fit(samples,fields,maxDepth).tree)
}

// A situation number encodes only the five owner-confirmed flags. No ID,
// source text, collaborator, email or inferred preference enters the fit.
export function situation(n: number): MethodFacts {
  requireInput(Number.isInteger(n) && n>=0 && n<32)
  return { blocked:!!(n&16), stale:!!(n&8), outside:!!(n&4), urgent:!!(n&2), reversible:!!(n&1) }
}
function examples(rows: [number,Step][]): Example[] {
  return rows.map(([n,best]) => ({facts:situation(n),best}))
}

// Fictional lessons from planning a research proposal and a software
// release. The labels include retrospective corrections after failed steps.
// Export copies only, so study controls cannot change the approved evidence.
export function methodHistory() {
  return {
    training: examples([
      [0,'draft'], [3,'draft'], [4,'question'], [7,'draft'],
      [16,'dependency'], [19,'dependency'], [21,'dependency'], [22,'question'],
      [8,'source'], [13,'source'], [14,'source'], [25,'source'], [30,'source'], [31,'source']
    ]),
    check: examples([
      [2,'draft'], [5,'draft'], [18,'dependency'], [10,'source'], [27,'source'], [29,'source']
    ])
  }
}

// A fixed first-owner checklist. No claim that this existed in Alpha 2.
const original = compile({field:'stale',yes:'source',no:{field:'outside',yes:'question',
  no:{field:'blocked',yes:'dependency',no:'draft'}}})
const {training,check} = methodHistory()
const generated = induce(training)

export function compareMethod(rows: Example[], choose: ReturnType<typeof induce>['choose']) {
  let gains=0, losses=0, correct=0, questions=0
  for (const {facts,best} of rows) {
    const before = original.choose(facts) === best
    const next = choose(facts)
    if (next === 'question') questions++
    if (next === best) {
      correct++
      if (!before) gains++
    } else if (before) losses++
  }
  return {total:rows.length,correct,gains,losses,questions}
}

const replay = compareMethod(training,generated.choose)
const fresh = compareMethod(check,generated.choose)
const eligible = replay.gains>=2 && !replay.losses && fresh.gains>0 && !fresh.losses
// Bind an approval to these exact rules, original procedure and examples.
// All evidence is fictional public fixture data, identical across sessions.
const evidence = JSON.stringify([original.rules(),generated.rules(),training,check])
export type MethodState = { revision: 2|3, evidence: string }

function revision(state?: MethodState) {
  if (state === undefined) return 1
  record(state,['revision','evidence'])
  requireInput((state.revision===2 || state.revision===3) && state.evidence===evidence)
  return state.revision
}

export function reviewMethod(state?: MethodState) {
  const rev = revision(state)
  const active = eligible && rev===2
  return { revision:rev, version:active?2:1, active, canAdopt:eligible && rev===1,
    rules:generated.rules(), baseline:original.rules(), training:training.length, ...fresh }
}

export function changeMethod(state: MethodState|undefined, decision: 'adopt'|'restore'): MethodState {
  const review = reviewMethod(state)
  requireInput(decision==='adopt' ? review.canAdopt : decision==='restore' && review.active)
  return {revision:decision==='adopt'?2:3,evidence}
}

export function advice(facts: MethodFacts, state?: MethodState) {
  return labels[(revision(state)===2 && eligible ? generated : original).choose(facts)]
}
