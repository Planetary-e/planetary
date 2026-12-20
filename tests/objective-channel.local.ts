// Optional loopback integration. Never attach a real owner's workspace.
import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const adapter = '../src/objective/resonance-pair.mjs'
const { withPair } = await import(adapter)
const [checkout, dependencies, wait] = process.argv.slice(2)
assert.ok(checkout && dependencies)
type Pair = {
  until: number
  send: (side: string, value: unknown, expires?: number) => Promise<unknown>
  close: () => void
}
const runtime = process.env.PLANETARY_RUNTIME
const policy = process.env.RESONANCE_CHANNEL_PQ
async function exercise() {
  let calls = 0
  const result = await withPair(checkout, dependencies, async ({ until, send, close }: Pair) => {
    calls++
    assert.equal(process.env.PLANETARY_RUNTIME, runtime)
    assert.ok(until > Date.now() && until <= Date.now() + 600_000)
    await assert.rejects(send('other', {}))
    await assert.rejects(send('peer', []))
    await assert.rejects(send('owner', { note: 'é'.repeat(4096) }))
    await assert.rejects(send('owner', {}, Date.now()))
    await assert.rejects(send('owner', {}, until + 1))
    const request = { note: 'Could you check the fictional proposal?' }
    const inFlight = send('owner', request, Date.now() + 10_000)
    const expected = { ...request }
    request.note = 'Changed after approval'
    await assert.rejects(send('peer', { concurrent: true }))
    const delivered = await inFlight
    assert.deepEqual(delivered, expected)
    assert.notEqual(delivered, request)

    for (const side of (wait === '--renew' ? ['peer', 'owner', 'peer'] : ['peer', 'owner'])) {
      const data = { answer: 'Fictional details', side }
      assert.deepEqual(await send(side, data), data)
    }
    if (wait !== '--renew') {
      const queued = send('peer', { delayed: true })
      close()
      await assert.rejects(queued)
    }
    close()
    await assert.rejects(send('owner', {}))
    await assert.rejects(send('peer', {}))
    return 'complete'
  })
  assert.equal(result, 'complete')
  assert.equal(calls, 1)
  assert.equal(process.env.PLANETARY_RUNTIME, runtime)
  assert.equal(process.env.RESONANCE_CHANNEL_PQ, policy)
}

const previous = process.env.TMPDIR
const directory = mkdtempSync(join(tmpdir(), 'planetary-pair-check-'))
try {
  process.env.TMPDIR = directory
  await exercise()
  assert.deepEqual(readdirSync(directory), [])
  await assert.rejects(withPair(checkout, dependencies, async () => { throw Error('Stopped rehearsal') }), /Stopped rehearsal/)
  assert.deepEqual(readdirSync(directory), [])
  console.log('Synthetic loopback pair passed.')
} finally {
  if (previous === undefined) delete process.env.TMPDIR
  else process.env.TMPDIR = previous
  rmSync(directory, { recursive: true, force: true })
}
