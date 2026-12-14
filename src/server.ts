import { readFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { resolve } from 'node:path'
import type { Role } from './contracts.ts'
import { Blocked, requireThat } from './policy.ts'
import { defaultPeer, peerNames, repo } from './runtime.ts'
import { loopback, routeEnabled } from './peer-route.ts'
import { databasePath } from './storage.ts'
import { loadIdentity } from './identity.ts'
import { authenticated, peerListener, supportsHybrid } from './peer-tls.ts'
import { workspace } from './workspace.ts'

process.umask(0o077)
const role = process.argv[2] as Role
const { OWNER, MAIL, BASE, PLANETARY_PEER_PORT } = process.env
requireThat(['a','b','c'].includes(role) && OWNER && BASE &&
  (role === 'b' || MAIL))
const base = Number(BASE)
const peerPort = Number(PLANETARY_PEER_PORT || base + 4)
requireThat(Number.isInteger(peerPort) && peerPort >= 1024 && peerPort <= 65535)
const port = base + ['a','b','c'].indexOf(role)
const origin = 'http://127.0.0.1:' + port

const peers = peerNames(role)
requireThat(peers.length, 'Initialize this node before starting it.')
const scoped = peers.length > 1 || peers[0] !== defaultPeer

// Validate every route before binding or migrating any existing profiles.
const ports = new Set<number>()
const certificates = new Set<string>()
const routes = peers.map(name => {
  databasePath(role, name)
  const identity = role === 'c' ? undefined : loadIdentity(role, name)
  const target = identity?.port ?? peerPort
  if (identity) {
    requireThat(!ports.has(target) && (target < base || target > base + 3), 'Choose distinct peer ports.')
    requireThat(!certificates.has(identity.ca) && !certificates.has(identity.cert), 'Duplicate pairing certificate.')
    ports.add(target)
    certificates.add(identity.ca)
    certificates.add(identity.cert)
  }
  const enabled = routeEnabled(identity?.address) && (!identity?.address || supportsHybrid())
  return { name, identity, target, host: identity?.address ?? loopback, enabled }
})
type Workspace = Awaited<ReturnType<typeof workspace>> & typeof routes[number]
const workspaces = new Map<string, Workspace>()
for (const route of routes) {
  const state = await workspace(role, route.name, scoped, base, route.target, route.identity)
  workspaces.set(route.name, { ...route, ...state })
}

async function json(req: IncomingMessage) {
  requireThat(req.headers['content-type']?.split(';')[0] === 'application/json')
  let size = 0
  const chunks = []
  for await (const chunk of req) {
    size += chunk.length
    requireThat(size <= 16384, 'Please send a shorter message.')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString())
}

async function handle(req: IncomingMessage, res: ServerResponse, remote?: Workspace) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; img-src 'self' data:")
  try {
    requireThat(req.headers.host === (remote ? remote.host + ':' + remote.target : '127.0.0.1:' + port))
    const path = req.url ?? ''
    if (!remote && req.method === 'GET' && (path === '/' || /^\/assets\/[\w.-]+\.(js|css)$/.test(path))) {
      const file = path === '/' ? 'index.html' : path.slice(1)
      const content = readFileSync(resolve(repo, 'web/dist', file))
      res.setHeader('Content-Type', path === '/' ? 'text/html' : path.endsWith('.css') ? 'text/css' : 'text/javascript')
      return res.end(content)
    }
    const owner = !remote && path === '/api'
    if (remote) {
      requireThat(role === 'b' && path === '/peer' && !req.headers.authorization && !req.headers['planetary-peer'])
    } else {
      const token = owner ? OWNER : role === 'c' ? MAIL : undefined
      requireThat(token && req.headers.authorization === 'Bearer ' + token)
    }
    requireThat(req.method === 'POST' || (owner && req.method === 'GET'))
    if (owner && req.method === 'POST') requireThat(req.headers.origin === origin)
    if (!owner) requireThat(!req.headers.origin)
    const data = req.method === 'POST' ? await json(req) : null
    const requested = req.headers['planetary-peer']
    requireThat(requested === undefined || (owner && role !== 'c' && typeof requested === 'string'))
    if (owner && scoped && req.method === 'POST') requireThat(requested)
    // Only the authenticated owner selects a local peer name. TLS traffic
    // is bound to the workspace that accepted the socket, never a header.
    const selected = remote ?? workspaces.get(requested ?? peers[0])
    requireThat(selected)
    const result = await selected.dispatch(path, req.method!, data, remote ? req : undefined)
    if (remote) requireThat(remote.identity && authenticated(req.socket, remote.identity))
    res.setHeader('Content-Type', 'application/json')
    if (owner && role !== 'c') {
      requireThat(result && typeof result === 'object')
      res.end(JSON.stringify({ ...result, peer: selected.name, peers, scope: selected.scope, routeOffline: !selected.enabled }))
    } else res.end(JSON.stringify(result))
  } catch (error) {
    res.writeHead(400, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: error instanceof Blocked ? error.message :
      'Unable to verify this action. Check the local services, then retry the same step.' }))
  }
}
const server = createServer((req, res) => handle(req, res))
for (const selected of workspaces.values()) {
  if (role !== 'b' || !selected.enabled || !selected.identity?.active()) continue
  const secure = peerListener(selected.identity, (req, res) => handle(req, res, selected))
  // A missing interface or busy peer port must not prevent local cancellation.
  // Never substitute another address or change the owner's enrollment.
  await new Promise<void>(ready => {
    secure.on('error', () => {
      selected.enabled = false
      secure.close()
      ready()
    })
    secure.listen(selected.target, selected.host, ready)
  })
}
server.requestTimeout = 10000
server.listen(port, '127.0.0.1', () => process.send?.('ready'))
process.on('disconnect', () => process.exit())
