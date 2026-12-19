import { useState } from 'react'
import { currentMethod, decideMethod, methods, observe, ranking, restoreMethod, startHarness, type Harness } from '../src/harness.ts'
import type { Memory, Turn } from '../src/understanding.ts'
import { Action } from './shared.tsx'

type Props = { turns: Turn[], related: Memory[], confirmed: boolean, until: number, now: number }
const normalize = (s: string) => s.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

// The parent remounts this component on a notebook or access change.
// Nothing here is an input to LocalComparison, the notebook or a request.
export function RecallOrder({turns, related, confirmed, until, now}: Props) {
  const [state, set] = useState<Harness>()
  if (!related.length && !state) return null
  const latest = turns.at(-1)!
  const ranks = ranking(latest, related, now)
  const order = ranks.order(state ? currentMethod(state) : 'original')
  const matches = new Set(order.map(n => n.id))
  const fresh = !turns.slice(0,-1).some(t => normalize(t.text) === normalize(latest.text))
  const proposal = state?.proposal
  const tested = proposal?.check.count === 2
  const canRate = state && !state.paused && !tested && state.lastTurn < turns.length && fresh && order.length >= 2
  function apply(next: Harness) {
    set(Date.now() < until ? next : undefined)
  }
  let index = 0
  return <div className="agent-recall">
    <strong>Related notes you confirmed</strong>
    <p>{confirmed ? 'Your answer applies to this message only.' : 'Matched by topic. You decide what still applies.'}</p>
    {!state && order.length >= 2 && <details>
      <summary>Improve the order of these notes</summary>
      <p>Pick the most useful match for each new message. I’ll compare the first two choices and test a change on two more. Only scores are kept for learning. Leaving this view or changing note access clears them. No model calls or sharing.</p>
      <Action secondary onClick={() => apply(startHarness())}>Try learning in this view</Action>
    </details>}
    {state && <>
      <p role="status">Order v{state.version} · {methods[currentMethod(state)]}. {state.paused ?
        'Learning paused. Original order restored.' : tested ? 'Review the comparison below.' :
        proposal ? `Testing a possible change on new messages (${proposal.check.count}/2).` :
        currentMethod(state) !== 'original' ? `Checking for regressions. Wins ${state.monitor.wins} in ${state.monitor.count} reviews.` :
        `Looking for a better order (${state.training.length}/2).`}</p>
      {!tested && !state.paused && <p>{canRate ? 'Which note should come first for your latest message? You can skip this.' :
        'Continue with a different message that matches at least two notes.'}</p>}
    </>}
    {related.map(original => {
      const n = matches.has(original.id) ? order[index++] : original
      return <div key={n.id}>
        {state && matches.has(n.id) && <small>Latest message · match {index}</small>}
        <p>{n.text}</p>
        {canRate && matches.has(n.id) && <Action secondary onClick={() =>
          apply(observe(state, turns.length, ranks.feedback(n.id)))}>This one first</Action>}
      </div>
    })}
    {state && <>
      {proposal && <p>{methods[proposal.method]} · improved {proposal.replay.wins} of 2 past choices with no losses. New choices improved {proposal.check.wins}, worse {proposal.check.losses}.</p>}
      {tested && <div>
        <p>Two new checks may miss mistakes. This only reorders visible matches, with no model calls. You can keep rating the order or restore it anytime. If your next reviews favor the original over this order, I’ll restore it.</p>
        <Action onClick={() => apply(decideMethod(state,'approved'))}>Use this order</Action>
        <Action secondary onClick={() => apply(decideMethod(state,'declined'))}>Keep original order</Action>
      </div>}
      {state.history.length > 0 && <details><summary>Order history</summary>
        <p>v1 · Original order</p>
        {state.history.map((h,i) => <p key={i}>v{i+2} · {methods[h.method]} · {h.decision}. Replay +{h.replay.wins}/−{h.replay.losses}, new +{h.check.wins}/−{h.check.losses}.</p>)}
        {state.monitor.losses > 0 && <p>The original put your choice first when the new order missed it.</p>}
      </details>}
      {currentMethod(state) !== 'original' && <Action secondary onClick={() => apply(restoreMethod(state))}>Restore original order</Action>}
      <Action secondary onClick={() => set(undefined)}>Clear learning and reset order</Action>
    </>}
  </div>
}
