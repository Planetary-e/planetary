import { once } from 'node:events'
import { createServer, connect, type Socket } from 'node:net'
import { createInterface } from 'node:readline'
import type { Readable, Writable } from 'node:stream'
import type { PeerRole } from '../src/identity.ts'
import { requireThat } from '../src/policy.ts'

export const port = 5944
const host = '127.0.0.1'
type Card = { cert: string, fingerprint: string }
type Frame = { step: number, card?: Card } | { id: number, event: 'open' | 'end' | 'bytes', data?: string }

// One ordered stdio pipe joins two isolated loopbacks. Every operation
// still needs its own TLS session. Only step numbers and synthetic public
// certificates use the control path. No owner requests or views go over it.
export async function visitLink(role: PeerRole, input: Readable, output: Writable) {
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
  const proxy = createServer(socket => {
    const id = ++count
    if (!online) return socket.destroy()
    send({ id, event: 'open' })
    bind(id, socket)
  })
  if (role === 'a') {
    proxy.listen(port, host)
    await once(proxy, 'listening')
  }
  const lines = createInterface({ input })
  const waiting = new Map<number, Card | undefined>()
  function fail() {
    closed = true
    pending?.reject(Error('Other test endpoint closed'))
  }
  lines.on('close', fail)
  output.on('error', fail)
  lines.on('line', line => {
    try {
      const frame: Frame = JSON.parse(line)
      if ('step' in frame) {
        requireThat(frame.step === step + 1 || (pending && frame.step === step))
        if (pending && frame.step === step) pending.resolve(frame.card)
        else waiting.set(frame.step, frame.card)
        return
      }
      const { id, event } = frame
      if (event === 'open') {
        requireThat(role === 'b' && !streams.has(id))
        bind(id, connect(port, host))
      } else if (event === 'bytes') {
        streams.get(id)?.write(Buffer.from(frame.data!, 'base64'))
      } else {
        streams.get(id)?.end()
        streams.delete(id)
      }
    } catch { fail() }
  })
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
      const timer = setTimeout(fail, 45000)
      try {
        return await new Promise<Card | undefined>((resolve, reject) => { pending = { resolve, reject } })
      } finally { clearTimeout(timer); pending = undefined }
    },
    close() {
      closed = true
      lines.close()
      input.pause()
      for (const socket of streams.values()) socket.destroy()
      if (proxy.listening) proxy.close()
    }
  }
}
