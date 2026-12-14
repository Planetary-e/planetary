import { test } from 'node:test'
import assert from 'node:assert/strict'
import { beforeSearch, choices, instruction, shortOpening } from '../src/before-search.ts'

const action = <P extends string>(purpose: P, text: string) =>
  ({ approved: true, expires: 200000, purpose, text } as const)
const plan = () => action('plan-locally', 'Guitar help')
const reply = () => action('draft-locally', 'I want to learn jazz. PRIVATE')
const approve = ({ proposed, review }: { proposed: string, review: symbol }) =>
  ({ ...action('search-and-review', proposed), review })
const result = { status: 'unverified', publicationId: 'ref' } as const

function fixture(code: unknown = 'B') {
  const calls: string[] = []
  const inputs: unknown[] = []
  const state = { now: 1, infer() {}, dispatch() {} }
  const policy = beforeSearch({ async choose(input) {
    inputs.push(input)
    state.infer()
    return code
  } }, async permit => {
    calls.push(permit.text)
    state.dispatch()
    return result
  }, () => state.now)
  async function ask() {
    const turn = await policy.begin(plan())
    assert(turn.status === 'clarify')
    return turn
  }
  async function draft() {
    const turn = await ask()
    const preview = turn.answer({ ...reply(), review: turn.review })
    assert(preview.status === 'preview')
    return preview
  }
  return { ...policy, calls, inputs, ask, draft, state }
}

test('planning sees only the opening, edits replace private detail, approval authorizes exactly one search', async () => {
  const f = fixture()
  const draft = await f.draft()
  assert.deepEqual(f.inputs, [{ request: 'Guitar help', instruction, choices }])
  assert(draft.proposed.includes('PRIVATE'))
  const edited = draft.edit('Teach me jazz guitar')
  await assert.rejects(draft.approve(approve(draft)))
  assert.deepEqual(f.calls, [])
  const search = edited.approve(approve(edited))
  await assert.rejects(edited.approve(approve(edited)))
  assert.deepEqual(await search, result)
  assert.deepEqual(f.calls, ['Teach me jazz guitar'])
  assert.equal(f.inputs.length, 1)
})

test('all clarification paths are bounded and cancelable, including the direct preview', async () => {
  const questions = new Set<string>()
  for (const code of 'ABCD') {
    const f = fixture(code)
    const turn = await f.ask()
    questions.add(turn.question)
    turn.cancel()
    assert.throws(() => turn.answer({ ...reply(), review: turn.review }))
    const decline = await f.ask()
    assert.deepEqual(decline.answer({ ...action('draft-locally', 'I prefer not to say'), review: decline.review }), { status: 'abstained' })
    assert.throws(() => decline.answer({ ...reply(), review: decline.review }))
    assert.equal(f.calls.length, 0)
  }
  assert.equal(questions.size, 4)
  const f = fixture('S')
  const preview = await f.begin(plan())
  assert(preview.status === 'preview' && preview.proposed === plan().text)
  preview.cancel()
  await assert.rejects(preview.approve(approve(preview)))
  assert.equal(f.calls.length, 0)
})

test('unauthorized planning, stale actions, mismatched text and approval reuse fail closed', async () => {
  const f = fixture()
  for (const bad of [{ approved: false }, { purpose: 'publish-and-review' }, { expires: 1 },
    { text: 'a\nb' }, { text: 'bidi\u202e' }, { text: 'a'.repeat(501) }, { note: 'hidden' }]) {
    await assert.rejects(f.begin({ ...plan(), ...bad } as ReturnType<typeof plan>))
  }
  assert.equal(f.inputs.length, 0)
  const once = plan()
  await f.begin(once)
  await assert.rejects(f.begin(once))
  const old = await f.draft()
  const current = await f.draft()
  await assert.rejects(old.approve(approve(old)))
  await assert.rejects(current.approve({ ...approve(current), text: current.proposed + ' ' }))
  const stale = approve(await f.draft())
  await assert.rejects((await f.draft()).approve(stale))
  const fresh = await f.draft()
  const reused = approve(fresh)
  assert.deepEqual(await fresh.approve(reused), result)
  await assert.rejects((await f.draft()).approve(reused))
  assert.equal(f.calls.length, 1)
})

test('timeouts and revocation suppress stale work during planning, review and dispatch', async () => {
  for (const stage of ['infer', 'review', 'dispatch']) {
    for (const reason of ['expire', 'cancel']) {
      const f = fixture()
      function invalidate() {
        if (reason === 'expire') f.state.now += 120000
        else f.cancel()
      }
      if (stage === 'infer') {
        f.state.infer = invalidate
        await assert.rejects(f.begin(plan()))
      } else {
        const preview = await f.draft()
        if (stage === 'review') invalidate()
        else f.state.dispatch = invalidate
        await assert.rejects(preview.approve(approve(preview)))
      }
      assert.equal(f.calls.length, stage === 'dispatch' ? 1 : 0)
    }
  }
})

test('invalid model output and model errors expose neither private content nor executable instructions', async () => {
  for (const code of ['search', 'S\n', 'constructor', 'ERROR', 'S and send it', { choice: 'A' }]) {
    const f = fixture(code)
    await assert.rejects(f.begin(plan()), /No valid local plan/)
    assert.equal(f.calls.length, 0)
  }
  const f = fixture()
  f.state.infer = () => { throw Error('PRIVATE') }
  await assert.rejects(f.begin(plan()), { message: 'Local planning unavailable.' })
  assert.equal(f.calls.length, 0)
})

test('the short-opening control asks below ten words and stops asking at ten', () => {
  assert(shortOpening('  I need someone to check   our community hall entrances. '))
  assert(!shortOpening('I need someone to check our community hall entrances tomorrow.'))
})
