import { once } from 'node:events'
import { createServer, connect, type Socket } from 'node:net'
import { createInterface } from 'node:readline'
import type { Readable, Writable } from 'node:stream'
import type { PeerRole } from '../src/identity.ts'
import { requireThat } from '../src/policy.ts'

export const port = 5944
const host = '127.0.0.1'
type Card = { cert: string, fingerprint: string }
type Frame = { step: number, card?: Card } |
  { id: number, event: 'open', port: number } |
  { id: number, event: 'end' } |
  { id: number, event: 'bytes', data: string }

// One ordered stdio pipe joins two isolated loopbacks. Every operation
// still needs its own TLS session. Only step numbers and synthetic public
// certificates use the control path. No owner requests or views go over it.
export async function visitLink(role: PeerRole, input: Readable, output: Writable, ports: number[] = [port], timeout = 45000) {
  const allowed = new Set(ports)
  requireThat(allowed.size > 0 && allowed.size === ports.length &&
    ports.every(value => Number.isInteger(value) && value > 0 && value <= 65535))
  const streams = new Map<number, Socket>()
  let online = true, count = 0, step = 0
  let pending: { resolve: (value: Card | undefined) => void, reject: (error: Error) => void } | undefined
  let closed = false
  function send(frame: Frame) {
    if (!closed) output.write(JSON.stringify(frame) + '\n')
  }
  function bind(id: number, socket: Socket) {
    streams.set(id, socket)
    socket.on('data', data => send({ id, event: 'bytes', data: data.toString('base64') }))
    socket.on('error', () => socket.destroy())
    socket.on('close', () => {
      if (streams.delete(id)) send({ id, event: 'end' })
    })
  }
  const proxies = role === 'a' ? Array.from(allowed, destination => ({
    destination,
    proxy: createServer(socket => {
      const id = ++count
      if (!online || closed) return socket.destroy()
      send({ id, event: 'open', port: destination })
      bind(id, socket)
    }),
  })) : []
  const lines = createInterface({ input })
  const waiting = new Map<number, Card | undefined>()
  function close() {
    if (closed) return
    closed = true
    pending?.reject(Error('Other test endpoint closed'))
    lines.close()
    input.pause()
    for (const socket of streams.values()) socket.destroy()
    for (const { proxy } of proxies) if (proxy.listening) proxy.close()
  }
  lines.on('close', close)
  output.on('error', close)
  lines.on('line', line => {
    if (closed) return
    try {
      const frame: Frame = JSON.parse(line)
      if ('step' in frame) {
        requireThat(frame.step === step + 1 || (pending && frame.step === step))
        if (pending && frame.step === step) pending.resolve(frame.card)
        else waiting.set(frame.step, frame.card)
        return
      }
      const { id, event } = frame
      requireThat(Number.isSafeInteger(id) && id > 0)
      if (event === 'open') {
        requireThat(role === 'b' && !streams.has(id) && allowed.has(frame.port) &&
          Object.keys(frame).sort().join() === 'event,id,port')
        bind(id, connect(frame.port, host))
      } else if (event === 'bytes') {
        requireThat(typeof frame.data === 'string')
        streams.get(id)?.write(Buffer.from(frame.data, 'base64'))
      } else {
        requireThat(event === 'end')
        streams.get(id)?.end()
        streams.delete(id)
      }
    } catch { close() }
  })
  try {
    for (const { proxy, destination } of proxies) {
      requireThat(!closed)
      proxy.listen(destination, host)
      await once(proxy, 'listening')
      if (closed) {
        proxy.close()
        requireThat(!closed)
      }
    }
  } catch (error) {
    close()
    throw error
  }
  return {
    get count() { return count },
    disconnect() {
      online = false
      for (const socket of streams.values()) socket.destroy()
    },
    reconnect() { online = true },
    async sync(card?: Card) {
      requireThat(!closed)
      step++
      send({ step, card })
      if (waiting.has(step)) {
        const peer = waiting.get(step)
        waiting.delete(step)
        return peer
      }
      const timer = setTimeout(close, timeout)
      try {
        return await new Promise<Card | undefined>((resolve, reject) => { pending = { resolve, reject } })
      } finally { clearTimeout(timer); pending = undefined }
    },
    close,
  }
}
