import assert from 'node:assert/strict'
import { fork, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Command, Role } from '../src/contracts.ts'
import type { PeerRole } from '../src/identity.ts'
import { port } from './visit-link.ts'

// All owner tokens, API calls and private assertions stay on their own OS.
// The mailbox runs in its own process alongside the organizer.
export class StepFailure extends Error {}

export function owners(side: PeerRole, root: string, device?: string) {
  const processes = new Map<Role, ChildProcess>()
  const base = port - 4
  const secret = () => randomBytes(32).toString('hex')
  const mail = secret(), keys = { a: secret(), b: secret(), c: secret() }
  const operations: string[] = []
  let logs = '', lost = 0

  async function launch(role: Role) {
    assert.ok(role === side || (side === 'a' && role === 'c'))
    const child = fork('src/server.ts', [role], {
      silent: true, execArgv: ['--import', './tests/visit-preload.ts'],
      env: { PLANETARY_RUNTIME: root, BASE: String(base), OWNER: keys[role],
        MAIL: role === 'b' ? undefined : mail, TEST_TPM_ROOT: role === 'c' ? undefined : device }
    })
    processes.set(role, child)
    for (const stream of [child.stdout!, child.stderr!]) stream.on('data', data => { logs += String(data) })
    child.on('message', event => {
      if (event === 'lost') lost++
      if (typeof event === 'string' && event.startsWith('peer/')) operations.push(event.slice(5))
    })
    const [ready] = await Promise.race([once(child, 'message', { signal: AbortSignal.timeout(30000) }),
      once(child, 'exit').then(() => { throw Error('Participant startup failed') })])
    assert.ok(ready === 'ready')
  }

  async function stop(role: Role) {
    const child = processes.get(role)
    if (child && child.exitCode === null && !child.signalCode) {
      const closed = once(child, 'close')
      child.kill()
      await closed
    }
    processes.delete(role)
  }

  async function restart(role: Role) { await stop(role); await launch(role) }

  async function api(role: Role, data?: object) {
    assert.ok(processes.has(role))
    const origin = 'http://127.0.0.1:' + (base + 'abc'.indexOf(role))
    return fetch(origin + '/api', {
      method: data ? 'POST' : 'GET', signal: AbortSignal.timeout(20000),
      headers: { authorization: 'Bearer ' + keys[role], origin, 'content-type': 'application/json' },
      body: data ? JSON.stringify(data) : undefined
    })
  }
  function inspect(role: Role, snapshot: any) {
    assert.ok(snapshot.view.role === role)
    const serialized = JSON.stringify(snapshot)
    const forbidden = role === 'a' ? /LEE_PRIVATE/ : role === 'b' ? /GOAL_PRIVATE|MAIL_PRIVATE/ : /GOAL_PRIVATE|LEE_PRIVATE/
    assert.ok(!forbidden.test(serialized), 'Unexpected marker in owner response')
    if (role === 'c' && !snapshot.view.messages.length) audit('c', true)
    if (role === 'a' && snapshot.view.project?.replies?.length) audit('a')
    return snapshot
  }
  async function session(role: Role) {
    const res = await api(role)
    assert.ok(res.ok)
    return inspect(role, await res.json())
  }
  async function read(role: Role) { return (await session(role)).view }
  async function act(role: Role, command: Command, ok: boolean | 'outage' = true) {
    const { scope, revision } = await session(role)
    const reply = await api(role, { scope, revision, command })
    const data = await reply.json()
    // The mailbox intentionally returns a generic rejection. Its tests
    // also verify that no message arrived and the original grant survived.
    const unavailable = data.error === 'Unable to verify this action. Check the local services, then retry the same step.'
    const expected = ok === true ? reply.ok : reply.status === 400 &&
      typeof data.error === 'string' && (role === 'c' || unavailable === (ok === 'outage'))
    if (!expected) throw new StepFailure(role + ' ' + command.action + ' expected ' + ok + ' received HTTP ' + reply.status)
    if (reply.ok) return inspect(role, data).view
  }
  async function dropReceipt() {
    const child = processes.get('b')!
    const signal = AbortSignal.timeout(5000)
    const armed = Promise.race([once(child, 'message', { signal }), once(child, 'exit', { signal })])
    child.send('lose-receipt')
    assert.ok((await armed)[0] === 'armed')
  }
  function audit(role: Role, beforeTask = false) {
    const dir = join(root, 'node-' + role)
    const forbidden = role === 'a' ? /LEE_PRIVATE|MAIL_PRIVATE/
      : role === 'c' ? /LEE_PRIVATE|GOAL_PRIVATE|"district"|"size"/
      : beforeTask ? /Riverside|GOAL_PRIVATE|MAIL_PRIVATE|"district"|"size"/ : /GOAL_PRIVATE|MAIL_PRIVATE/
    const files = readdirSync(dir).filter(name => name.startsWith('planetary-demo.sqlite'))
    assert.ok(files.includes('planetary-demo.sqlite'))
    for (const file of files) {
      const content = readFileSync(join(dir, file)).toString()
      if (beforeTask && role === 'c') assert.ok(!/Saturday at|Willow Hall|Riverside/.test(content))
      assert.ok(!forbidden.test(content), 'Unexpected private marker in participant storage')
      assert.ok(![mail, ...Object.values(keys)].some(key => content.includes(key)))
    }
  }
  async function shutdown() {
    await Promise.all([...processes.keys()].map(stop))
    assert.ok(!/PRIVATE|Riverside|Willow Hall|signingHandle|BEGIN CERTIFICATE/.test(logs))
    assert.ok(![mail, ...Object.values(keys)].some(key => logs.includes(key)))
  }
  return { launch, stop, restart, act, read, session, dropReceipt, audit, shutdown,
    operations, get lost() { return lost } }
}
