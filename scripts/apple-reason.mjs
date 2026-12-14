import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { fileURLToPath } from 'node:url'

// No TCP endpoint, user-selected executable, command-line input or remote fallback.
async function launch(shutdown) {
  shutdown.throwIfAborted()
  const script = fileURLToPath(new URL('./apple-reason.swift', import.meta.url))
  const child = spawn('/usr/bin/swift', [script], {
    stdio: ['pipe', 'pipe', 'ignore'], env: { PATH: '/usr/bin:/bin' }
  })
  return connectWorker(child, shutdown)
}

export async function connectWorker(child, shutdown) {
  const stream = createInterface({ input: child.stdout, crlfDelay: Infinity })
  const lines = stream[Symbol.asyncIterator]()
  let busy = false, closed = false
  const exited = new Promise(resolve => child.once('close', resolve))
  function close() {
    if (!closed) {
      closed = true
      shutdown.removeEventListener('abort', close)
      child.stdin.destroy()
      stream.close()
      child.kill()
      const timer = setTimeout(() => child.kill('SIGKILL'), 1500)
      timer.unref()
      exited.then(() => clearTimeout(timer))
    }
    return exited
  }
  child.on('error', close)
  child.on('exit', close)
  child.stdin.on('error', close)
  shutdown.addEventListener('abort', close, { once: true })
  if (shutdown.aborted) close()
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
  } catch (error) { await close(); throw error }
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
export function appleReason(signal) {
  return restartableWorker(signal, launch)
}

export async function restartableWorker(signal, start) {
  const lifetime = new AbortController()
  const shutdown = AbortSignal.any([signal, lifetime.signal])
  let worker = await start(shutdown)
  return {
    close() { lifetime.abort(); return worker.close() },
    async choose(input, signal) {
      if (shutdown.aborted || signal.aborted) throw Error('Inference stopped')
      if (worker.closed) {
        await worker.close()
        const startup = new AbortController()
        const abort = () => startup.abort()
        signal.addEventListener('abort', abort, { once: true })
        try {
          signal.throwIfAborted()
          worker = await start(AbortSignal.any([shutdown, startup.signal]))
        } finally { signal.removeEventListener('abort', abort) }
      }
      return worker.choose(input, signal)
    }
  }
}
