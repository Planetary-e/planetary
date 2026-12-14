import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { initialize, loadIdentity, pin, recover } from '../src/identity.ts'
import { peerHost, routeEnabled } from '../src/peer-route.ts'

test('private routes require both an explicit address and opt-in and cannot resolve public destinations', () => {
  for (const enabled of [false, true]) {
    assert.equal(peerHost(undefined, enabled), '127.0.0.1')
    assert.equal(peerHost('127.0.0.1', enabled), '127.0.0.1')
    for (const bad of ['0.0.0.0', '::', '::1', '127.1', '127.0.0.2', 'localhost', 'example.test',
      '10.0.0.1:8080', 'https://10.0.0.1', '10.0.0.001', '169.254.169.254', '172.15.1.1',
      '172.32.0.1', '192.169.1.1', '203.0.113.1', '255.255.255.255', '']) {
      assert.throws(() => peerHost(bad, enabled))
    }
  }
  for (const valid of ['10.1.2.3', '172.16.0.2', '172.31.0.2', '192.168.10.1']) {
    assert.throws(() => peerHost(valid, false))
    assert.equal(peerHost(valid, true), valid)
  }
})

test('a configured private address stays disabled in ordinary mode and a restored key stays revoked', t => {
  const root = mkdtempSync(join(tmpdir(), 'planetary-route-'))
  const previous = process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME = root
  t.after(() => {
    if (previous === undefined) delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME = previous
    rmSync(root, { force: true, recursive: true })
  })
  const a = initialize('a', false, 'north', 'software'), b = initialize('b', false, 'oak', 'software')
  assert.throws(() => recover('b', 'oak', 'software'))
  assert.throws(() => pin('b', a.path, a.fingerprint, 'oak', 5800, '0.0.0.0'))
  pin('b', a.path, a.fingerprint, 'oak', 5800, '192.168.0.15')
  pin('a', b.path, b.fingerprint, 'north', 5800, '192.168.0.15')
  for (const [role, alias] of [['a','north'], ['b','oak']] as const) {
    const identity = loadIdentity(role, alias)!
    assert.equal(identity.allowed, false)
    assert.equal(identity.address, '192.168.0.15')
    assert.equal(routeEnabled(identity.address, false), false)
    assert.throws(() => peerHost(identity.address, false))
    const path = join(root, 'node-' + role, 'peer-' + alias, 'identity', 'private.json')
    const backup = readFileSync(path)
    unlinkSync(path)
    assert.equal(identity.active(), false)
    writeFileSync(path, backup, { mode: 0o600 })
    assert.equal(identity.active(), false)
    assert.equal(loadIdentity(role, alias), undefined)
  }
  initialize('a', false, 'south', 'software')
  const other = initialize('b', false, 'elm', 'software')
  assert.throws(() => pin('a', b.path, b.fingerprint, 'south', 5801))
  assert.throws(() => pin('a', other.path, other.fingerprint, 'south', 5800))
})
