import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { initialize, pin, type PeerRole } from '../src/identity.ts'
import { hour } from '../src/policy.ts'
import { owners, StepFailure } from './visit-owner.ts'
import { visitLink } from './visit-link.ts'
import { simulator } from './simulator.ts'

export type Stage = 'baseline' | 'latency' | 'loss' | 'collaboration' | 'partition' | 'restored'
export const peerPort = (edge: number) => 6180 + edge
type Link = Awaited<ReturnType<typeof visitLink>>
const indices = [0, 1]
const label = (n: number) => n === 0 ? 'oak' : 'elm'
const size = (edge: number) => 12 + edge * 4

// One controller with two independent server processes on macOS, one
// controller per Linux container. Each endpoint verifies its own views.
export async function matrix(role: PeerRole, links: Link[], linux: number | undefined,
  shape: (stage: Stage) => void, report: (line: string) => void) {
  const root = mkdtempSync(join(tmpdir(), 'planetary-matrix-'))
  const previous = process.env.PLANETARY_RUNTIME
  const nodes = new Map<number, ReturnType<typeof owners>>()
  let device: Awaited<ReturnType<typeof simulator>> | undefined
  let phase = 'startup'
  try {
    if (linux !== undefined) {
      const status = readFileSync('/proc/self/status', 'utf8')
      assert.ok(process.getuid!() !== 0 && /^CapEff:\s+0+$/m.test(status) && /^CapPrm:\s+0+$/m.test(status))
      device = await simulator()
    }
    const ids = linux === undefined ? indices : [linux]
    for (const id of ids) nodes.set(id, owners(role, join(root, String(id)), device?.root, 6160 + 10 * id))
    const pairs = ids.flatMap(id => indices.map(other => {
      const macIndex = linux === undefined ? id : other
      const linuxIndex = linux ?? other
      const node = nodes.get(id)!
      const edge = macIndex * 2 + linuxIndex
      return { id, edge, node, name: label(other), peer: node.peer(label(other)),
        link: links[linux === undefined ? linuxIndex : 0] }
    }))
    async function isolation() {
      for (const { id, edge, name, peer } of pairs) {
        peer.audit()
        const view = JSON.stringify(await peer.read())
        const dir = join(root, String(id), 'node-' + role, 'peer-' + name)
        const snapshots = readdirSync(dir).filter(f => f.startsWith('planetary-demo.sqlite'))
          .map(f => readFileSync(join(dir, f)).toString())
        for (const text of [view, ...snapshots]) {
          for (const marker of text.matchAll(/GOAL_PRIVATE_(\d+)/g)) {
            assert.ok(role === 'a' && Number(marker[1]) === edge, 'Another relationship received a private goal')
          }
        }
        if (role === 'a') assert.ok(view.includes('GOAL_PRIVATE_' + edge))
      }
    }
    async function sync() {
      await Promise.all(links.map(link => link.sync()))
    }
    async function run(name: string, who: PeerRole, action: (p: typeof pairs[number]) => Promise<void>) {
      phase = name
      if (who === role) await Promise.all(pairs.map(action))
      await sync()
    }
    async function profile(stage: Stage) {
      phase = stage
      shape(stage)
      await sync()
    }
    // Never leave an asynchronous operation between selecting the runtime
    // and a synchronous credential operation in this controller.
    phase = 'enrollment'
    const fingerprints = new Set<string>()
    for (const pair of pairs) {
      const { id, edge, name, link } = pair
      const dir = join(root, String(id))
      process.env.PLANETARY_RUNTIME = dir
      const local = initialize(role, false, name)
      const other = await link.sync({ cert: readFileSync(local.path, 'utf8'), fingerprint: local.fingerprint })
      assert.ok(other)
      fingerprints.add(local.fingerprint)
      fingerprints.add(other.fingerprint)
      const path = join(dir, name + '.pem')
      writeFileSync(path, other.cert, { flag: 'wx', mode: 0o600 })
      pin(role, path, other.fingerprint, name, peerPort(edge))
    }
    assert.equal(fingerprints.size, pairs.length * 2)
    await Promise.all([...nodes.values()].map(node => node.launch(role)))
    for (const { peer } of pairs) {
      const state = await peer.session()
      assert.ok(state.peerReady && !state.routeOffline && state.peers.length === 2)
      assert.ok(state.protection === (device ? 'tpm' : 'enclave'))
    }
    await sync()

    // B1 publishes ninety seconds ahead. A0 must not extend a one-hour
    // publication. A1 agrees with B1 and can also see B0's shorter lease.
    phase = 'clock ahead'
    await nodes.get(1)?.clock(90000)
    await sync()
    await run('publish', 'b', async ({ peer }) => {
      await peer.act({ action: 'publish', scope: 'full' })
    })
    await run('skewed discovery', 'a', async ({ peer, edge, id }) => {
      await peer.act({ action: 'start', goal: 'GOAL_PRIVATE_' + edge + ' repair cafe' })
      await peer.act({ action: 'clarify', district: 'Riverside', size: size(edge) })
      const tooLong = id === 0 && edge !== 0
      await peer.act({ action: 'search' }, !tooLong)
      assert.equal(!!(await peer.read()).project.offer, !tooLong)
    })
    await isolation()
    await nodes.get(1)?.clock(0)
    await sync()
    await run('renew publication', 'b', async ({ id, peer }) => {
      if (id === 1) {
        await peer.act({ action: 'withdraw' })
        await peer.act({ action: 'publish', scope: 'full' })
      }
    })

    // Sample owner-to-owner discovery, including authentication and storage.
    // Timeouts count as failures. No retry is folded into a latency sample.
    for (const [stage, count] of [['baseline', 8], ['latency', 8], ['loss', 20]] as const) {
      await profile(stage)
      await run(stage, 'a', async ({ edge, peer }) => {
        if (edge !== 0) return
        const elapsed: number[] = []
        let offer: string | undefined
        for (let i = 0; i < count; i++) {
          const start = performance.now()
          const state = await peer.act({ action: 'search' }, stage === 'loss' ? 'either' : true)
          if (!state) continue
          elapsed.push(Math.round(performance.now() - start))
          offer ??= state.project.offer?.id
          assert.ok(offer && state.project.offer?.id === offer)
        }
        elapsed.sort((a, b) => a - b)
        const percentile = (q: number) => elapsed[Math.ceil(elapsed.length * q) - 1]
        assert.ok(elapsed.length > 0)
        report('probe ' + stage + ' samples=' + count + ' completed=' + elapsed.length +
          ' failed=' + (count - elapsed.length) + ' median_ms=' + percentile(0.5) + ' p95_ms=' + percentile(0.95))
      })
    }

    await profile('collaboration')
    await run('invite', 'a', async ({ peer }) => {
      assert.ok((await peer.act({ action: 'search' })).project.offer)
      const p = (await peer.act({ action: 'connect' })).project
      assert.ok(p.connection.status === 'pending' && !p.ask)
      await peer.act({ action: 'contact' }, false)
    })
    await run('independent consent', 'b', async ({ node, name, peer }) => {
      const view = await peer.read()
      assert.ok(view.connection.status === 'pending' && !view.request && !/GOAL_PRIVATE|Riverside|"size"/.test(JSON.stringify(view)))
      node.audit('b', true, name)
      const sibling = await node.peer(name === 'oak' ? 'elm' : 'oak').read()
      assert.ok(view.connection.id !== sibling.connection.id)
      await peer.act({ action: 'acceptConnection', id: sibling.connection.id }, false)
      await peer.act({ action: 'acceptConnection', id: view.connection.id })
    })
    await run('check acceptance', 'a', async ({ peer }) => {
      assert.ok((await peer.act({ action: 'refresh' })).project.connection.status === 'connected')
    })
    await run('check withholding', 'b', async ({ peer }) => { assert.ok(!(await peer.read()).request) })
    await run('release', 'a', async ({ peer, edge }) => {
      const p = (await peer.act({ action: 'contact' })).project
      assert.ok(p.ask.size === size(edge) && p.result.status === 'pending')
    })
    await run('evaluate', 'b', async ({ peer, edge }) => {
      const v = await peer.act({ action: 'evaluate' })
      assert.ok(v.request.size === size(edge) && v.draft && v.result.status === 'pending')
      if (edge) await peer.act({ action: 'share' })
    })

    if (role === 'b') {
      for (const node of nodes.values()) {
        assert.equal(node.operations.filter(op => op === 'exchange').length, 2)
      }
    }
    await isolation()
    await sync()
    // Only the first port loses all packets, including TCP retransmissions.
    // Both participants remain running and have another live relationship.
    await profile('partition')
    await run('partitioned cancellation', 'a', async ({ peer, edge }) => {
      const start = performance.now()
      if (!edge) {
        const p = (await peer.act({ action: 'cancel' })).project
        assert.ok(p.canceled && p.closePending)
        assert.ok(performance.now() - start >= 4500)
        await peer.act({ action: 'contact' }, false)
        await peer.act({ action: 'clear' }, false)
      } else {
        const p = (await peer.act({ action: 'refresh' })).project
        assert.ok(p.ask.size === size(edge) && p.result.status === 'shared')
        assert.ok(performance.now() - start < 4500, 'A healthy route waited for the partitioned route')
      }
    })
    phase = 'restart partitioned organizer'
    if (role === 'a') await nodes.get(0)?.restart(role)
    await sync()
    await run('durable cancellation', 'a', async ({ edge, peer }) => {
      const p = (await peer.read()).project
      if (!edge) assert.ok(p.canceled && p.closePending)
      else assert.ok(p.result.status === 'shared' && !p.canceled)
    })
    await profile('restored')
    await run('no implicit withdrawal', 'b', async ({ peer, edge }) => {
      const v = await peer.read()
      assert.ok(v.connection.status === 'connected' && v.request.size === size(edge))
      if (!edge) assert.ok(v.draft && v.result.status === 'pending')
    })
    await run('retry once', 'a', async ({ peer, edge }) => {
      if (!edge) {
        const p = (await peer.act({ action: 'retryClose' })).project
        assert.ok(p.canceled && !p.closePending && p.connection.status === 'withdrawn')
        await peer.act({ action: 'retryClose' }, false)
      } else assert.ok((await peer.act({ action: 'refresh' })).project.result.status === 'shared')
    })
    await run('isolation', 'b', async ({ peer, edge }) => {
      const v = await peer.read()
      if (!edge) {
        assert.ok(!v.request && !v.draft && v.connection.status === 'withdrawn')
        await peer.act({ action: 'share' }, false)
      } else assert.ok(v.request.size === size(edge) && v.result.status === 'shared')
    })

    // Force the adviser's deadline, restore the clock, then check that
    // neither the original result nor the withdrawn grant revives.
    if (role === 'b') await nodes.get(1)?.clock(hour + 10000)
    await run('recipient expiry', 'b', async ({ id, peer }) => {
      if (id === 1) {
        const v = await peer.read()
        assert.ok(!v.request && !v.draft && !v.connection && v.result?.status === 'expired')
      }
    })
    if (role === 'b') {
      await nodes.get(1)?.clock(0)
      await nodes.get(1)?.restart(role)
    }
    await run('recipient restart', 'b', async ({ id, peer }) => {
      if (id === 1) {
        const view = await peer.read()
        assert.ok(!view.request && !view.connection && view.result?.status === 'expired')
        await peer.act({ action: 'share' }, false)
      }
    })
    await run('recipient rollback', 'a', async ({ peer, edge, name }) => {
      if (edge) {
        const p = (await peer.act({ action: 'refresh' })).project
        assert.equal(p.result.status, name === 'elm' ? 'withdrawn' : 'shared')
      }
    })
    if (role === 'a') await nodes.get(1)?.clock(hour + 10000)
    await run('organizer expiry', 'a', async ({ peer, id }) => {
      if (id === 1) assert.ok((await peer.read()).project.connection.status === 'expired')
    })
    if (role === 'a') {
      await nodes.get(1)?.clock(0)
      await nodes.get(1)?.restart(role)
    }
    await run('organizer rollback', 'a', async ({ peer, id }) => {
      if (id === 1) {
        const p = (await peer.read()).project
        assert.ok(p.result.status === 'expired')
        await peer.act({ action: 'draft', time: 'Monday', channel: 'email' }, false)
      }
    })
    // A clock earlier than a freshly issued certificate disables the
    // pairing. Restoring time must never restore the retired collaboration.
    if (role === 'a') await nodes.get(0)?.clock(-300000)
    await run('clock before issuance', 'a', async ({ id, peer }) => {
      assert.equal((await peer.session()).peerReady, id !== 0)
    })
    if (role === 'a') await nodes.get(0)?.clock(0)
    await run('clock restored', 'a', async ({ id, peer }) => {
      if (!id) {
        const state = await peer.session()
        assert.ok(state.peerReady && state.view.project.result.status === 'withdrawn')
        await peer.act({ action: 'contact' }, false)
      }
    })
    await isolation()
    await sync()
  } catch (error) {
    const location = error instanceof Error ? error.stack?.match(/network-matrix\.ts:(\d+)/)?.[1] : ''
    const message = 'failed phase ' + phase + ' line=' + (location ?? 'unknown')
    if (linux !== undefined) report(message)
    throw Error(error instanceof StepFailure ? message + ' ' + error.message : message)
  } finally {
    try { await Promise.all([...nodes.values()].map(node => node.shutdown())) }
    finally {
      device?.restore()
      if (previous === undefined) delete process.env.PLANETARY_RUNTIME
      else process.env.PLANETARY_RUNTIME = previous
      rmSync(root, { force: true, recursive: true })
    }
  }
}

if (process.platform === 'linux' && process.argv[2] === '--container') {
  const role = process.argv[3], index = Number(process.argv[4])
  assert.ok((role === 'a' || role === 'b') && indices.includes(index))
  const link = await visitLink(role, process.stdin, process.stdout, [peerPort(index), peerPort(index + 2)], 135000)
  try { await matrix(role, [link], index, () => {}, line => console.error(line)) }
  finally { link.close() }
}
