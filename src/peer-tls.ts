import { createServer, request } from 'node:https'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { checkServerIdentity, createSecureContext, TLSSocket } from 'node:tls'
import { serverName, type Identity } from './identity.ts'
import { peerHost } from './peer-route.ts'
import { requireThat } from './policy.ts'

const limit = 16_384
const failure = 'Peer authentication or delivery failed. Check both identities and the local route.'

// Addressed routes require hybrid key establishment, including when
// rehearsed on loopback. P-256 certificate authentication is still classical.
export const hybridGroup = 'X25519MLKEM768'
export function supportsHybrid() {
  try {
    createSecureContext({ minVersion: 'TLSv1.3', ecdhCurve: hybridGroup })
    return true
  } catch { return false }
}

function credentials({ cert, key, ca, address }: Identity) {
  return { cert, key, ca, minVersion: 'TLSv1.3' as const, rejectUnauthorized: true,
    ...(address !== undefined && { ecdhCurve: hybridGroup }) }
}

// A new mutually authenticated TLS connection per operation. The only trust
// anchor is the independently enrolled self-signed leaf. Also pin that exact
// certificate, so even a valid chain cannot substitute another leaf.
export function authenticated(socket: unknown, identity: Identity) {
  return socket instanceof TLSSocket && socket.authorized && !socket.isSessionReused() &&
    socket.getPeerCertificate()?.fingerprint256 === identity.fingerprint && identity.active()
}

export function peerListener(identity: Identity, handle: (req: IncomingMessage, res: ServerResponse) => void) {
  const listener = createServer({ ...credentials(identity), requestCert: true,
    handshakeTimeout: 5000, requestTimeout: 10000, headersTimeout: 5000 }, (req, res) => {
    if (!authenticated(req.socket, identity)) return req.socket.destroy()
    handle(req, res)
  })
  listener.prependListener('connection', socket => {
    if (!identity.active()) socket.destroy()
  })
  listener.maxConnections = 32
  listener.maxRequestsPerSocket = 1
  listener.setTimeout(10000, socket => socket.destroy())
  return listener
}

export async function postPeer(port: number, identity: Identity | undefined, packet: object, expires?: number) {
  requireThat(identity && identity.active(), 'Pair both nodes before contacting a peer.')
  requireThat(identity.address === undefined || identity.port === port)
  const host = peerHost(identity.address)
  const body = Buffer.from(JSON.stringify(packet))
  requireThat(body.length <= limit)
  return new Promise<unknown>((resolve, reject) => {
    const fail = () => reject(new Error(failure))
    const req = request({
      ...credentials(identity), host, port, path: '/peer', method: 'POST',
      servername: serverName, agent: false, signal: AbortSignal.timeout(5000),
      headers: { 'Planetary-Enrollment': identity.generation, 'Content-Type': 'application/json', 'Content-Length': body.length, Connection: 'close' },
      checkServerIdentity(name, remote) {
        return checkServerIdentity(name, remote) ??
          (remote.fingerprint256 === identity.fingerprint && identity.active() ? undefined : new Error(failure))
      }
    }, res => {
      if (res.statusCode !== 200 || res.headers['content-type'] !== 'application/json') {
        res.destroy()
        return fail()
      }
      const chunks: Buffer[] = []
      let size = 0
      res.on('error', fail)
      res.on('data', (chunk: Buffer) => {
        size += chunk.length
        if (size > limit) { res.destroy(); fail() }
        else chunks.push(chunk)
      })
      res.on('end', () => {
        if (!res.complete || !identity.active()) return fail()
        try { resolve(JSON.parse(Buffer.concat(chunks).toString())) }
        catch { fail() }
      })
    })
    req.on('error', fail)
    req.on('socket', socket => {
      socket.once('secureConnect', () => {
        // A slow handshake may outlive the authorization checked by the workflow.
        if (!authenticated(socket, identity) || (expires !== undefined && !(Date.now() < expires))) {
          return req.destroy(new Error(failure))
        }
        req.end(body)
      })
    })
  })
}
