import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { resolve } from 'node:path'
import type { Role } from './contracts.ts'
import { mailbox } from './mailbox.ts'
import { isMailOperation, isMailRef, mailClient, type Message } from './mail.ts'
import { Blocked, requireThat } from './policy.ts'
import { repo, store } from './storage.ts'
import { exact, expire, identifier } from './connection.ts'
import { loadIdentity } from './identity.ts'
import { authenticated, peerListener } from './peer-tls.ts'
import { incoming, collaboration } from './transport.ts'
import { advise, expireProject, organize } from './workflow.ts'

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
const discovery = role === 'b' && process.env.RESONANCE_CHECKOUT
  ? await (await import('./resonance.mjs')).resonanceDiscovery(
      process.env.RESONANCE_CHECKOUT, process.env.RESONANCE_DEPENDENCIES)
  : undefined
const local = store(role)
const box = role === 'c' ? await mailbox(local.db, base + 3, MAIL!) : undefined
const identity = role === 'c' ? undefined : loadIdentity(role)
const peer = role === 'a' ? collaboration(peerPort, identity) : undefined
function syncPairing() {
  if (role !== 'c' && local.bind(identity?.active() ? identity.binding : '')) {
    discovery?.withdrawCapability(Date.now())
  }
}
syncPairing()
const mail = role === 'a' ? mailClient(base + 3, base + 2, MAIL!) : undefined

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

// Human inbox previews live only in this process. Never serialize them into
// the organizer's persistent objective or pass them to a planner.
let preview: Message[] | undefined
function load() {
  const state = local.load()
  if (state.view.role === 'a' && state.view.project && preview) {
    state.view.project.replies = preview
  }
  return state
}

function save(state: ReturnType<typeof load>) {
  if (state.view.role === 'a') {
    const project = state.view.project
    preview = project?.replies
    if (project) delete project.replies
  }
  local.save(state)
  state.revision++
}

function snapshot() {
  syncPairing()
  const state = load()
  if (state.view.role !== 'c') {
    const before = JSON.stringify(state.view)
    if (state.view.role === 'b') expire(state.view, Date.now())
    else if (state.view.project) expireProject(state.view.project, Date.now())
    if (JSON.stringify(state.view) !== before) {
      save(state)
      return load()
    }
  }
  if (box && state.view.role === 'c') {
    const messages = box.inbox()
    // The mailbox may have committed the previous reply before a process crash.
    // Advance the wire ID and revision together before accepting another write.
    const next = state.view.next
    if (next && messages.some(m => m.id === next && m.from === 'sam@example.test')) {
      state.view.next = randomUUID()
      save(state)
    }
    return { revision: state.revision, view: { role, messages, connections: box.connections() } }
  }
  return { ...state, peerReady: identity?.active() ?? false }
}

async function route(path: string, method: string, data: any, remote?: IncomingMessage) {
  syncPairing()
  if (remote) {
    requireThat(identity && authenticated(remote.socket, identity))
    const caller = remote.headers['planetary-enrollment']
    requireThat(typeof caller === 'string')
    identifier(caller)
    local.bind(identity.binding, caller)
  }
  if (path === '/api') {
    if (method === 'GET') return snapshot()
    const { revision, command } = data
    const state = load()
    requireThat(revision === state.revision, 'This view has changed. Check the latest details and try again.')
    if (state.view.role === 'a') await organize(state.view, command, peer!, mail!, Date.now, () => save(state))
    else if (state.view.role === 'b') {
      if (command.action === 'publish') requireThat(identity?.active(), 'Pair this node before publishing.')
      advise(state.view, command, Date.now())
      if (command.action === 'publish' || command.action === 'withdraw') {
        discovery?.publishCapability(state.view.offer, Date.now())
      }
    }
    else if (command.action === 'acceptMail' || command.action === 'declineMail' || command.action === 'disconnectMail') {
      exact(command, 'action,channel,thread')
      box!.decide(command.thread, command.channel, command.action === 'acceptMail' ? 'accept' :
        command.action === 'declineMail' ? 'decline' : 'disconnect')
    } else {
      requireThat(command.action === 'reply')
      // Persist the next wire ID before any SMTP effect, even for an older profile.
      if (!state.view.next) {
        state.view.next = randomUUID()
        local.save(state)
        state.revision++
      }
      await box!.reply(command.thread, command.channel, command.body, state.view.next)
      state.view.next = randomUUID()
    }
    save(state)
    return snapshot()
  }
  if (box) {
    if (path === '/peer/connection') {
      exact(data, 'operation,ref')
      requireThat(isMailOperation(data.operation) && isMailRef(data.ref))
      const before = JSON.stringify(box.connections())
      const result = box.connection(data.operation, data.ref)
      if (before !== JSON.stringify(box.connections())) local.save(local.load())
      return result
    }
    if (path === '/peer/send') {
      box.receiveSimulated(data)
      return null
    }
    if (path === '/peer/status') return box.delivered(data.id, data.channel)
    requireThat(path === '/peer')
    return box.replies(data.thread, data.channel)
  }
  const state = local.load()
  requireThat(remote && state.view.role === 'b' && path === '/peer')
  const before = JSON.stringify(state.view)
  const previousOffer = state.view.offer
  const result = incoming(state.view, data, Date.now())
  // A reserved or expired listing leaves discovery. Never route a connection
  // packet, task, decision or result through the index.
  if (previousOffer && !state.view.offer) discovery?.withdrawCapability(Date.now())
  if (JSON.stringify(state.view) !== before) local.save(state)
  if (discovery && data.operation === 'discover' && result) {
    discovery.publishCapability(state.view.offer, Date.now())
    return discovery.discoverCollaborators(Date.now())
  }
  return result
}

// Serialize per-owner transitions across awaits. No node needs to call back into
// a waiting peer. SMTP acceptance has its own unique message constraint.
let queue = Promise.resolve<unknown>(null)
async function handle(req: IncomingMessage, res: ServerResponse, remote: boolean) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'; img-src 'self' data:")
  try {
    requireThat(req.headers.host === '127.0.0.1:' + (remote ? peerPort : port))
    const path = req.url ?? ''
    if (!remote && req.method === 'GET' && (path === '/' || /^\/assets\/[\w.-]+\.(js|css)$/.test(path))) {
      const file = path === '/' ? 'index.html' : path.slice(1)
      const content = readFileSync(resolve(repo, 'web/dist', file))
      res.setHeader('Content-Type', path === '/' ? 'text/html' : path.endsWith('.css') ? 'text/css' : 'text/javascript')
      return res.end(content)
    }
    const owner = !remote && path === '/api'
    if (remote) {
      requireThat(role === 'b' && path === '/peer' && !req.headers.authorization)
    } else {
      const token = owner ? OWNER : role === 'c' ? MAIL : undefined
      requireThat(token && req.headers.authorization === 'Bearer ' + token)
    }
    requireThat(req.method === 'POST' || (owner && req.method === 'GET'))
    if (owner && req.method === 'POST') requireThat(req.headers.origin === origin)
    if (!owner) requireThat(!req.headers.origin)
    const data = req.method === 'POST' ? await json(req) : null
    const run = queue.then(() => route(path, req.method!, data, remote ? req : undefined))
    queue = run.catch(() => null)
    const result = await run
    if (remote) requireThat(identity && authenticated(req.socket, identity))
    res.setHeader('Content-Type', 'application/json')
    res.end(JSON.stringify(result))
  } catch (error) {
    res.writeHead(400, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: error instanceof Blocked ? error.message :
      'Unable to verify this action. Check the local services, then retry the same step.' }))
  }
}
const server = createServer((req, res) => handle(req, res, false))
if (role === 'b' && identity?.active()) {
  const secure = peerListener(identity, (req, res) => handle(req, res, true))
  await new Promise<void>(ready => secure.listen(peerPort, '127.0.0.1', ready))
}
server.requestTimeout = 10000
server.listen(port, '127.0.0.1', () => process.send?.('ready'))
process.on('disconnect', () => process.exit())
