import assert from 'node:assert/strict'
import { test } from 'node:test'
import { checkedHits, desktopPair } from '../src/desktop-discovery.ts'

const venue = { publicationId: 'pub_' + 'a'.repeat(43), similarity: 0.77734375, itemType: 'offer' }
const near = { ...venue, publicationId: 'pub_' + 'b'.repeat(43) }
const response = { results: [venue, near], rejectedRoutes: [] }

test('opaque discovery preserves a tie and distinguishes absence from route failure', () => {
  assert.deepEqual(checkedHits(response), [venue, near].map(({ publicationId, similarity }) =>
    ({ publicationId, similarity })))
  assert.deepEqual(checkedHits({ results: [], rejectedRoutes: [] }), [])
  for (const results of [[], [venue]]) {
    assert.throws(() => checkedHits({ results, rejectedRoutes: [{}] }), /incomplete route/)
    assert.throws(() => checkedHits({ results }), /Unexpected search fields/)
  }
})

test('discovery rejects unapproved fields, bad types, duplicates, rank and limit violations', () => {
  for (const value of [
    { ...response, original: 'private' },
    ...[
      [{ ...venue, rawText: 'private' }], [{ ...venue, publicationId: 'private' }],
      [{ ...venue, itemType: 'need' }], [venue, venue], [null],
      ...[1.1, 0.6, NaN, '0.8'].map(similarity => [{ ...venue, similarity }]),
      [venue, { ...near, similarity: 1 }], Array(11).fill(venue)
    ].map(results => ({ ...response, results }))
  ]) assert.throws(() => checkedHits(value), error => error instanceof Error && !error.message.includes('private'))
})

test('desktop errors omit non-JSON and HTTP error bodies', async t => {
  const request = t.mock.method(globalThis, 'fetch', async () => new Response('private'))
  await assert.rejects(desktopPair(1234, 1235), { message: 'initialize returned invalid JSON' })
  request.mock.mockImplementation(async () => new Response('private', { status: 503 }))
  await assert.rejects(desktopPair(1234, 1235), { message: 'initialize HTTP 503' })
})

test('the offline profile check declines environment proxy routing before initialization', async t => {
  const request = t.mock.method(globalThis, 'fetch', async () => new Response('unused'))
  const previous = process.env.NODE_USE_ENV_PROXY
  try {
    process.env.NODE_USE_ENV_PROXY = '1'
    await assert.rejects(desktopPair(1234, 1235), /Disable environment proxy/)
    assert.equal(request.mock.callCount(), 0)
  } finally {
    if (previous === undefined) delete process.env.NODE_USE_ENV_PROXY
    else process.env.NODE_USE_ENV_PROXY = previous
  }
})
