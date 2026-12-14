import assert from 'node:assert/strict'
import { chmodSync, existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test, { type TestContext } from 'node:test'
import { memoryKey } from '../src/memory-key.ts'
import { nodeDirectory } from '../src/runtime.ts'
import { platformProtection } from '../src/signer.ts'

function disposable(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'planetary-memory-'))
  const prior = process.env.PLANETARY_RUNTIME
  process.env.PLANETARY_RUNTIME = root
  t.after(() => {
    if (prior === undefined) delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME = prior
    rmSync(root, { recursive: true, force: true })
  })
  return join(nodeDirectory('a', 'oak'), 'memory-key.json')
}

test('synthetic software notebook persists across opens and rejects loss, substitution and damage', t => {
  const file = disposable(t)
  const open = (existing = true) => memoryKey('a', 'oak', 'software', existing)
  assert.throws(open, /Notebook key unavailable/)
  assert.ok(!existsSync(file))
  const key = open(false)
  assert.equal(key.length, 32)
  assert.equal(statSync(file).mode & 0o777, 0o600)
  assert.ok(key.equals(open()) && key.equals(open(false)))
  assert.ok(!key.equals(memoryKey('b', 'oak', 'software', false)))
  const saved = readFileSync(file, 'utf8')
  const swapped = join(nodeDirectory('a', 'pine'), 'memory-key.json')
  writeFileSync(swapped, saved, { mode: 0o600 })
  assert.throws(() => memoryKey('a', 'pine', 'software', true))
  assert.throws(() => memoryKey('a', 'oak', 'enclave', false))
  const record = JSON.parse(saved)
  const bad = Buffer.from(record.sealed, 'base64')
  bad[0] ^= 1
  for (const damaged of ['{', JSON.stringify({ ...record, sealed: bad.toString('base64') }),
    JSON.stringify({ ...record, version: 2 }), JSON.stringify({ ...record, protection: 'tpm' })]) {
    writeFileSync(file, damaged)
    assert.throws(open, /Notebook key unavailable/)
    assert.throws(() => open(false))
    assert.ok(readFileSync(file, 'utf8') === damaged)
  }
  unlinkSync(file)
  assert.throws(open)
  assert.ok(!existsSync(file))
  key.fill(0)
})

test('unsafe file permissions, multiple links, symlinks and hardware downgrade fail closed', t => {
  const file = disposable(t)
  const open = () => memoryKey('a', 'oak', 'software', false)
  open().fill(0)
  chmodSync(file, 0o644)
  assert.throws(open)
  chmodSync(file, 0o600)
  const target = file + '.other'
  linkSync(file, target)
  assert.throws(open)
  unlinkSync(file)
  symlinkSync(target, file)
  assert.throws(open)
  unlinkSync(target)
  assert.throws(open)
  assert.ok(!existsSync(target))
  unlinkSync(file)
  const dir = join(nodeDirectory('a', 'oak'), 'identity')
  mkdirSync(dir, { mode: 0o700 })
  writeFileSync(join(dir, platformProtection + '-required'), 'v1\n')
  assert.throws(open)
  assert.ok(!existsSync(file))
})

// Local device only. No fallback or simulator is enabled by this test.
test('device-wrapped notebook reopens independently of peer keys and rejects a modified box', t => {
  const file = disposable(t)
  const open = (existing = true) => memoryKey('a', 'oak', platformProtection, existing)
  const key = open(false)
  assert.equal(key.length, 32)
  assert.ok(key.equals(open()))
  assert.throws(() => memoryKey('a', 'oak', 'software', false))
  const raw = readFileSync(file, 'utf8')
  assert.ok(!raw.includes(key.toString('base64')))
  assert.equal(statSync(file).mode & 0o777, 0o600)
  const record = JSON.parse(raw)
  assert.equal(record.protection, platformProtection)
  const swapped = join(nodeDirectory('b', 'oak'), 'memory-key.json')
  writeFileSync(swapped, raw, { mode: 0o600 })
  assert.throws(() => memoryKey('b', 'oak', platformProtection, true))
  const mac = platformProtection === 'enclave'
  const box = JSON.parse(mac ? Buffer.from(record.sealed, 'base64').toString() : record.sealed)
  const field = mac ? 'wrappedKey' : 'box'
  const changed = Buffer.from(box[field], 'base64')
  changed[changed.length - 1] ^= 1
  box[field] = changed.toString('base64')
  record.sealed = mac ? Buffer.from(JSON.stringify(box)).toString('base64') : JSON.stringify(box)
  writeFileSync(file, JSON.stringify(record))
  assert.throws(open)
  writeFileSync(file, raw)
  assert.ok(key.equals(open()))
  unlinkSync(file)
  assert.throws(open)
  assert.ok(!existsSync(file))
  key.fill(0)
})
