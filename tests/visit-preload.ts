// Loaded exclusively by the disposable cross-OS test's child processes.
import { channel } from 'node:diagnostics_channel'
import { ServerResponse, type IncomingMessage } from 'node:http'
import { attachSimulator } from './simulator.ts'

if (process.platform === 'linux' && process.argv[2] !== 'c') {
  attachSimulator(process.env.TEST_TPM_ROOT!)
}

if (process.argv[2] === 'b') {
  let armed = false
  process.on('message', message => {
    if (message === 'lose-receipt') {
      armed = true
      process.send?.('armed')
    }
  })
  // Count operations even when an idempotent retry leaves SQLite unchanged.
  // Read only the leading operation field. No IDs or payloads enter the trace.
  const exchanges = new WeakSet<IncomingMessage>()
  channel('http.server.request.start').subscribe(message => {
    const { request } = message as { request: IncomingMessage }
    if (request.url !== '/peer') return
    let prefix = ''
    function inspect(chunk: Buffer) {
      prefix += chunk.subarray(0, 24 - prefix.length).toString('ascii')
      const op = /^\{"operation":"(discover|check|invite|close|receive|exchange)"/.exec(prefix)?.[1]
      if (!op && prefix.length < 24) return
      request.off('data', inspect)
      if (op === 'exchange') exchanges.add(request)
      process.send?.('peer/' + (op ?? 'unknown'))
      prefix = ''
    }
    request.on('data', inspect)
  })
  // Lose one response only after the normal dispatcher commits the task.
  const original = ServerResponse.prototype.end
  ServerResponse.prototype.end = function (this: ServerResponse, ...args: Parameters<typeof original>) {
    if (armed && exchanges.has(this.req) && this.statusCode === 200 && args[0] === '{"status":"pending"}') {
      armed = false
      process.send?.('lost')
      return this.destroy()
    }
    return original.apply(this, args)
  } as typeof original
}
