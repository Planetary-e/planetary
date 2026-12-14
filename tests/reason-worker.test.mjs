import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PassThrough } from 'node:stream'
import { EventEmitter } from 'node:events'
import { connectWorker } from '../scripts/apple-reason.mjs'

function mockChild() {
  const child = new EventEmitter()
  child.stdin = new PassThrough()
  child.stdout = new PassThrough()
  child.kill = () => { child.killed = true }
  return child
}

test('interruption before readiness terminates the worker without sending any data', async () => {
  const child = mockChild()
  const stop = new AbortController()
  const starting = connectWorker(child, stop.signal)
  stop.abort()
  assert(child.killed)
  assert.equal(child.stdin.readableLength, 0)
  child.emit('close')
  await assert.rejects(starting)
})

test('interruption during inference drops the pending response and waits for child exit', async () => {
  const child = mockChild()
  const stop = new AbortController()
  const starting = connectWorker(child, stop.signal)
  child.stdout.write('READY\n')
  const worker = await starting
  const result = worker.choose({ request: 'synthetic' }, new AbortController().signal)
  stop.abort()
  assert(child.killed)
  await assert.rejects(result)
  let exited = false
  const closing = worker.close().then(() => { exited = true })
  await new Promise(resolve => setImmediate(resolve))
  assert(!exited)
  child.emit('close')
  await closing
  assert(exited)
})
