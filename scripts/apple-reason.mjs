import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

// No TCP endpoint, user-selected executable, command-line input or remote fallback.
async function launch() {
  const script = fileURLToPath(new URL('./apple-reason.swift', import.meta.url))
  const child = spawn('/usr/bin/swift', [script], {
    stdio: ['pipe', 'pipe', 'ignore'], env: { PATH: '/usr/bin:/bin' }
  })
  const stream = createInterface({ input: child.stdout, crlfDelay: Infinity })
  const lines = stream[Symbol.asyncIterator]()
  let busy = false, closed = false
  function close() {
    if (closed) return
    closed = true
    child.stdin.destroy()
    stream.close()
    child.kill()
  }
  child.on('error', close)
  child.on('exit', close)
  child.stdin.on('error', close)
  async function read() {
    const timer = setTimeout(close, 30000)
    try {
      const row = await lines.next()
      if (row.done || closed) throw Error('On-device language model unavailable')
      return row.value
    } finally { clearTimeout(timer) }
  }
  try {
    if (await read() !== 'READY') throw Error('Expected local model readiness')
  } catch (error) { close(); throw error }
  return {
    close,
    get closed() { return closed },
    async choose(input, signal) {
      if (busy || closed || signal.aborted) throw Error('Local inference unavailable')
      busy = true
      signal.addEventListener('abort', close, { once: true })
      try {
        child.stdin.write(JSON.stringify(input) + '\n')
        return await read()
      } finally {
        signal.removeEventListener('abort', close)
        busy = false
      }
    }
  }
}

// A timed-out job is never resubmitted. Give the next approved job a fresh
// helper so that one broken pipe does not silently suppress the entire bank.
export async function appleReason() {
  let worker = await launch()
  let stopped = false
  return {
    close() { stopped = true; worker.close() },
    async choose(input, signal) {
      if (stopped || signal.aborted) throw Error('Inference stopped')
      if (worker.closed) worker = await launch()
      if (stopped) worker.close()
      return worker.choose(input, signal)
    }
  }
}
