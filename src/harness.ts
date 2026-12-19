import { reflect, topics, type Memory, type Turn } from './understanding.ts'

// All procedures order the same visible notes. No model, persistent storage,
// message, tool invocation or permission is available to this process.
export const methods = {
  original: 'Original order',
  overlap: 'Most matching topics first',
  kind: 'Same kind of note first',
  combined: 'Matching topics, then same kind'
}
type Method = keyof typeof methods
const choices = Object.keys(methods) as Method[]
type Trial = { hits: Method[] }
type Pair = { wins: number, losses: number, count: number }
type Proposal = { method: Method, replay: Pair, check: Pair }
type Record = Proposal & { decision: 'rejected' | 'declined' | 'approved' | 'restored' | 'regression' }
export type Harness = {
  version: number, lastTurn: number, training: Trial[], proposal?: Proposal,
  history: Record[], monitor: Pair, paused: boolean
}

const empty = (): Pair => ({ wins: 0, losses: 0, count: 0 })
export function startHarness(): Harness {
  return { version: 1, lastTurn: 0, training: [], history: [], monitor: empty(), paused: false }
}

export function currentMethod(state: Harness): Method {
  const latest = state.history.at(-1)
  return latest?.decision === 'approved' ? latest.method : 'original'
}

// Only rank already related notes that also match the latest turn. Previous
// turns, explicit confirmations and the question asked by reflect stay intact.
export function ranking(turn: Turn, visible: Memory[], now: number) {
  const { suggestions, related } = reflect([turn], visible, now)
  const terms = new Set(suggestions.flatMap(s => [...topics(s)]))
  const scored = related.map(note => ({
    note, overlap: [...topics(note)].filter(t => terms.has(t)).length,
    kind: Number(suggestions.some(s => s.kind === note.kind))
  }))
  const order = (method: Method) => scored.slice().sort((a,b) => {
    if (method === 'original') return 0
    if (method === 'kind') return b.kind - a.kind
    return b.overlap - a.overlap || (method === 'combined' ? b.kind - a.kind : 0)
  }).map(s => s.note)
  return {
    order,
    feedback(id: string): Trial {
      if (related.length < 2 || !related.some(n => n.id === id)) throw Error('Review current matches.')
      return { hits: choices.filter(m => order(m)[0].id === id) }
    }
  }
}

function pair(before: Pair, trial: Trial, method: Method): Pair {
  const old = trial.hits.includes('original'), next = trial.hits.includes(method)
  return { count: before.count + 1, wins: before.wins + Number(next && !old),
    losses: before.losses + Number(old && !next) }
}
function better(score: Pair) { return score.wins > 0 && score.losses === 0 }

function finish(state: Harness, decision: Record['decision']): Harness {
  const p = state.proposal
  if (!p) throw Error('No current proposal.')
  return { ...state, version: state.version + 1, proposal: undefined,
    history: [...state.history, { ...p, decision }] }
}

export function decideMethod(state: Harness, decision: 'approved' | 'declined'): Harness {
  if (state.proposal?.check.count !== 2 || !better(state.proposal.check)) throw Error('Test first.')
  return finish(state, decision)
}

export function restoreMethod(state: Harness, decision: 'restored' | 'regression' = 'restored'): Harness {
  if (currentMethod(state) === 'original') throw Error('Already using original order.')
  return { ...state, version: state.version + 1, paused: true,
    history: [...state.history, { ...state.history.at(-1)!, decision }] }
}

// Keep only which methods got the owner's first choice right. Freeze a
// candidate before the next two labels. Never fit to those validation labels.
export function observe(state: Harness, turn: number, trial: Trial): Harness {
  if (!Number.isSafeInteger(turn) || turn <= state.lastTurn || state.paused ||
      state.proposal?.check.count === 2) throw Error('Wait for a new review.')
  const next = { ...state, lastTurn: turn }
  const method = currentMethod(state)
  if (method !== 'original') {
    next.monitor = pair(state.monitor, trial, method)
    return next.monitor.losses ? restoreMethod(next, 'regression') : next
  }
  if (state.proposal) {
    const check = pair(state.proposal.check, trial, state.proposal.method)
    next.proposal = { ...state.proposal, check }
    return check.count === 2 && !better(check) ? finish(next, 'rejected') : next
  }
  next.training = [...state.training, trial]
  if (next.training.length < 2) return next
  const candidates = choices.slice(1).map(method => ({
    method, replay: next.training.reduce((p,t) => pair(p,t,method), empty()), check: empty()
  }))
  next.proposal = candidates.filter(p => better(p.replay)).sort((a,b) => b.replay.wins - a.replay.wins)[0]
  next.training = []
  return next
}
