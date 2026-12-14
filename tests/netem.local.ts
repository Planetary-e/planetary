import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { docker, serverFixture } from './linux-fixture.ts'
import { visitLink } from './visit-link.ts'
import { matrix, peerPort, type Stage } from './network-matrix.ts'

const { archive, unpack } = serverFixture(['tests/network-matrix.ts'])
const context = ['--context', 'desktop-linux']
const exec = (...args: string[]) => execFileSync('docker', [...context, ...args],
  { timeout: 10000, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()

// Only the test supervisor can change the isolated container's loopback
// queue. The node, its TPM simulator and the bridge all run unprivileged.
function shaping(file: string, report: (line: string) => void) {
  let prior: Stage | undefined
  return (stage: Stage) => {
    const id = readFileSync(file, 'utf8').trim()
    assert.ok(/^[a-f0-9]{64}$/.test(id))
    const tc = (...args: string[]) => exec('exec', '--user', '0:0', id, '/usr/sbin/tc', ...args)
    if (!prior) {
      // Unclassified traffic (including other peer and owner ports)
      // stays on the first, unshaped band.
      tc('qdisc', 'add', 'dev', 'lo', 'root', 'handle', '1:', 'prio', 'bands', '3', 'priomap', ...Array(16).fill('0'))
      for (const field of ['sport', 'dport']) {
        tc('filter', 'add', 'dev', 'lo', 'protocol', 'ip', 'parent', '1:0', 'prio', '1', 'u32',
          'match', 'ip', 'protocol', '6', '0xff', 'match', 'ip', field, String(peerPort(0)), '0xffff', 'flowid', '1:3')
      }
    } else {
      const current = JSON.parse(tc('-s', '-j', 'qdisc', 'show', 'dev', 'lo'))
        .find((q: { kind: string }) => q.kind === 'netem')
      const { packets, drops } = current
      assert.ok(Number.isInteger(packets) && Number.isInteger(drops))
      report(prior + ' packets sent=' + packets + ' dropped=' + drops)
      if (prior === 'partition') assert.ok(drops > 0 && packets === 0)
      else {
        assert.ok(packets > 0)
        if (prior === 'loss') assert.ok(drops > 0, 'No loss observed. Repeat the trial.')
      }
      tc('qdisc', 'del', 'dev', 'lo', 'parent', '1:3')
    }
    const profiles = {
      baseline: ['delay', '0ms'],
      latency: ['delay', '45ms', '8ms'],
      loss: ['delay', '45ms', '8ms', 'loss', 'random', '3%'],
      collaboration: ['delay', '45ms', '8ms', 'loss', 'random', '3%'],
      partition: ['loss', '100%'],
      restored: []
    }
    if (stage !== 'restored') {
      tc('qdisc', 'add', 'dev', 'lo', 'parent', '1:3', 'handle', '30:', 'netem', ...profiles[stage])
    } else tc('qdisc', 'del', 'dev', 'lo', 'root')
    prior = stage
  }
}

for (const role of ['a', 'b'] as const) {
  const linux = role === 'a' ? 'b' : 'a'
  test('two macOS and two Linux nodes, macOS ' + (role === 'a' ? 'organizers' : 'advisers'),
    { timeout: 240000 }, async t => {
      assert.equal(process.platform, 'darwin')
      assert.ok(exec('context', 'inspect', 'desktop-linux', '--format', '{{.Endpoints.docker.Host}}').startsWith('unix://'))
      const root = mkdtempSync(join(tmpdir(), 'planetary-network-'))
      const links: Awaited<ReturnType<typeof visitLink>>[] = []
      const exits: Promise<any[]>[] = []
      const children: ReturnType<typeof spawn>[] = []
      const probes: string[] = []
      const report = (line: string) => {
        if (line.startsWith('probe ')) {
          if (!/^probe (baseline|latency|loss) samples=\d+ completed=\d+ failed=\d+ median_ms=\d+ p95_ms=\d+$/.test(line)) return
          probes.push(line.split(' ')[1])
        } else if (!/^(failed phase [a-z ]+ line=(unknown|\d+)|[a-z]+ packets sent=\d+ dropped=\d+)$/.test(line)) return
        t.diagnostic(line)
      }
      try {
        for (const index of [0, 1]) {
          const options = [...docker]
          options.splice(options.indexOf('--cap-drop=ALL') + 1, 0,
            '--cidfile', join(root, String(index)), '--user', 'node', ...(index === 0 ? ['--cap-add=NET_ADMIN'] : []))
          const child = spawn('docker', [...options, unpack +
            'exec node tests/network-matrix.ts --container ' + linux + ' ' + index],
          { timeout: 220000, stdio: ['pipe', 'pipe', 'pipe'] })
          children.push(child)
          exits.push(once(child, 'close'))
          createInterface({ input: child.stderr }).on('line', report)
          child.stdin.write(archive)
          links.push(await visitLink(role, child.stdout, child.stdin, [peerPort(index), peerPort(index + 2)], 135000))
        }
        await matrix(role, links, undefined, shaping(join(root, '0'), report), report)
        for (const child of children) child.stdin!.end()
        for (const [status] of await Promise.all(exits)) assert.equal(status, 0)
        assert.deepEqual(probes, ['baseline', 'latency', 'loss'])
      } finally {
        for (const link of links) link.close()
        try {
          for (const child of children) child.stdin?.end()
          const ids = ['0', '1'].map(i => join(root, i)).filter(file => existsSync(file))
            .map(file => readFileSync(file, 'utf8').trim()).filter(id => /^[a-f0-9]{64}$/.test(id))
          for (const id of ids) {
            const present = () => exec('ps', '-aq', '--no-trunc', '--filter', 'id=' + id) === id
            if (present()) {
              try { exec('stop', '--time', '2', id) } catch (error) { if (present()) throw error }
              assert.ok(!present(), 'Disposable test container did not exit')
            }
          }
          await Promise.allSettled(exits)
        } finally { rmSync(root, { force: true, recursive: true }) }
      }
    })
}
