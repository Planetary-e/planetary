import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { execFileSync, spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createInterface } from 'node:readline'
import { exchange, provision } from './interop-peer.ts'

// Transfer only the required tracked source files. No shared volume,
// published ports, shell environment, project runtime or name resolution.
const archive = execFileSync('/usr/bin/tar', ['--format=ustar', '-cf', '-', 'package.json',
  ...['identity', 'signer', 'tpm', 'runtime', 'policy', 'venue', 'connection', 'relevance',
    'peer-route', 'peer-tls', 'channel-proof'].map(name => 'src/' + name + '.ts'),
  'scripts/tpm.py', 'tests/simulator.ts', 'tests/interop-peer.ts', 'tests/tpm.local.ts',
  'tests/auth.integration.ts', 'tests/channel.integration.ts'], { env: { COPYFILE_DISABLE: '1' } })
const docker = ['--context', 'desktop-linux', 'run', '--pull=never', '--rm', '--network=none',
  '--read-only', '--tmpfs', '/tmp:rw,noexec,nosuid,nodev,size=96m', '--cap-drop=ALL',
  '--security-opt=no-new-privileges', '-i', 'planetary-local:tpm-esapi', '-ec']
const unpack = 'mkdir /tmp/run && cd /tmp/run && head -c ' + archive.length + ' | tar -xf -\n'

test('Linux emulator and authentication regression suite', { timeout: 60000 }, () => {
  execFileSync('docker', [...docker, unpack +
    'node tests/tpm.local.ts --simulate && node --test tests/*.integration.ts'],
  { input: archive, timeout: 55000, stdio: ['pipe', 'inherit', 'inherit'] })
})

for (const role of ['a', 'b'] as const) {
  test('macOS Secure Enclave as ' + role + ' authenticates with Linux emulated TPM', { timeout: 45000 }, async t => {
    assert.equal(process.platform, 'darwin')
    const previous = process.env.PLANETARY_RUNTIME
    const root = mkdtempSync(join(tmpdir(), 'planetary-mac-'))
    process.env.PLANETARY_RUNTIME = root
    t.after(() => {
      if (previous === undefined) delete process.env.PLANETARY_RUNTIME
      else process.env.PLANETARY_RUNTIME = previous
      rmSync(root, { recursive: true, force: true })
    })
    const { card, enroll } = provision(role)
    const linux = role === 'a' ? 'b' : 'a'
    const child = spawn('docker', [...docker, unpack +
      'head -c ' + Buffer.byteLength(card) + ' > /tmp/peer\nexec node tests/interop-peer.ts --container ' + linux],
    { timeout: 35000, stdio: ['pipe', 'pipe', 'inherit'] })
    t.after(() => { if (child.exitCode === null) child.kill() })
    const exit = once(child, 'exit')
    const lines = createInterface({ input: child.stdout })
    child.stdin.write(archive)
    child.stdin.write(card)
    const [remote] = await Promise.race([once(lines, 'line'), exit.then(() => { throw Error('Linux setup failed') })])
    lines.close()
    child.stdout.pause()
    await exchange(enroll(remote), child.stdout, child.stdin, () => {
      if (role === 'b') child.stdin.write('1')
    })
    assert.equal((await exit)[0], 0)
  })
}
