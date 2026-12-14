import { Agent, createServer, request } from 'node:https'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { createSecureContext, TLSSocket } from 'node:tls'
import { serverName, type Identity } from './identity.ts'
import { checkProof, proofSize, prove } from './channel-proof.ts'
import { peerHost } from './peer-route.ts'
import { requireThat } from './policy.ts'

const limit = 16_384
const failure = 'Peer authentication or delivery failed. Check both identities and the local route.'

// Require hybrid key establishment on every new peer session.
export const hybridGroup = 'X25519MLKEM768'
export function supportsHybrid() {
  try {
    createSecureContext({ minVersion: 'TLSv1.3', ecdhCurve: hybridGroup })
    return true
  } catch { return false }
}

function credentials({ cert, key, ca }: Identity) {
  return { cert, key, ca, minVersion: 'TLSv1.3' as const, rejectUnauthorized: true,
    ecdhCurve: hybridGroup }
}

// One authenticated channel, one operation. Only the exact socket which
// completed both proofs may reach the peer dispatcher.
const verified = new WeakMap<TLSSocket, Identity>()
function pinned(socket: unknown, identity: Identity): socket is TLSSocket {
  return socket instanceof TLSSocket && socket.authorized && !socket.isSessionReused() &&
    socket.getPeerCertificate()?.fingerprint256 === identity.fingerprint && identity.allowed && identity.active()
}

export function authenticated(socket: unknown, identity: Identity) {
  return pinned(socket, identity) && verified.get(socket) === identity
}

async function readBody(message: IncomingMessage, max: number) {
  let size = 0
  const chunks: Buffer[] = []
  for await (const chunk of message) {
    size += chunk.length
    requireThat(size <= max)
    chunks.push(chunk)
  }
  requireThat(message.complete)
  return Buffer.concat(chunks)
}

const media = 'application/octet-stream'
export function peerListener(identity: Identity, handle: (req: IncomingMessage, res: ServerResponse) => void) {
  requireThat(identity.allowed && identity.role === 'b')
  const started = new WeakSet<TLSSocket>()
  const used = new WeakSet<TLSSocket>()
  const listener = createServer({ ...credentials(identity), requestCert: true,
    handshakeTimeout: 5000, requestTimeout: 10000, headersTimeout: 5000 }, async (req, res) => {
    const socket = req.socket
    try {
      requireThat(pinned(socket, identity) && req.method === 'POST' && !req.headers.expect)
      if (!started.has(socket)) {
        started.add(socket)
        requireThat(req.url === '/identity' && req.headers['content-type'] === media &&
          req.headers['content-length'] === String(proofSize) && !req.headers['transfer-encoding'])
        const proof = await readBody(req, proofSize)
        checkProof(identity, socket, 'organizer', proof)
        const reply = await prove(identity, socket, 'adviser')
        requireThat(pinned(socket, identity))
        verified.set(socket, identity)
        res.writeHead(200, { 'Content-Type': media, 'Content-Length': reply.length, 'Cache-Control': 'no-store' })
        res.end(reply)
        return
      }
      requireThat(req.url === '/peer' && authenticated(socket, identity) && !used.has(socket))
      used.add(socket)
      res.setHeader('Connection', 'close')
      handle(req, res)
    } catch { socket.destroy() }
  })
  listener.prependListener('connection', socket => {
    if (!identity.active()) socket.destroy()
  })
  listener.maxConnections = 32
  listener.maxRequestsPerSocket = 2
  listener.setTimeout(10000, socket => socket.destroy())
  return listener
}

export async function postPeer(port: number, identity: Identity | undefined, packet: object, expires?: number) {
  requireThat(identity && identity.role === 'a' && identity.allowed && identity.active(), 'Pair both nodes before contacting a peer.')
  requireThat(identity.address === undefined || identity.port === port)
  const host = peerHost(identity.address)
  const body = Buffer.from(JSON.stringify(packet))
  requireThat(body.length <= limit)
  const agent = new Agent({ keepAlive: true, maxSockets: 1, maxCachedSessions: 0 })
  const signal = AbortSignal.timeout(5000)
  let channel: TLSSocket | undefined

  // Keep the entire peer packet, including its enrollment ID, off the
  // wire until the adviser's channel-bound signature has been verified.
  const send = (proof: boolean) => new Promise<Buffer>((resolve, reject) => {
    const fail = () => reject(new Error(failure))
    const req = request({
      ...credentials(identity), host, port, path: proof ? '/identity' : '/peer', method: 'POST',
      // Use Node's default name check and verify the exact leaf before writing.
      servername: serverName, agent, signal
    }, async res => {
      try {
        requireThat(res.socket === channel && res.statusCode === 200 &&
          res.headers['content-type'] === (proof ? media : 'application/json'))
        const reply = await readBody(res, proof ? proofSize : limit)
        requireThat(identity.active())
        resolve(reply)
      } catch { res.destroy(); fail() }
    })
    req.on('error', fail)
    req.on('socket', socket => {
      const write = async () => {
        try {
          requireThat(!signal.aborted && pinned(socket, identity))
          if (proof) {
            channel = socket
            const payload = await prove(identity, socket, 'organizer')
            requireThat(!signal.aborted && pinned(socket, identity))
            req.setHeader('Content-Type', media)
            req.setHeader('Content-Length', payload.length)
            req.end(payload)
          } else {
            // The agent must never retry on a new, unverified connection.
            requireThat(socket === channel && (expires === undefined || Date.now() < expires))
            req.setHeader('Planetary-Enrollment', identity.generation)
            req.setHeader('Content-Type', 'application/json')
            req.setHeader('Content-Length', body.length)
            req.setHeader('Connection', 'close')
            req.end(body)
          }
        } catch { req.destroy(new Error(failure)); fail() }
      }
      if (proof) socket.once('secureConnect', write)
      else write()
    })
  })
  try {
    const proof = await send(true)
    requireThat(channel && pinned(channel, identity))
    checkProof(identity, channel, 'adviser', proof)
    return JSON.parse((await send(false)).toString()) as unknown
  } catch { throw new Error(failure) }
  finally { agent.destroy() }
}
