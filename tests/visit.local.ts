import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawn } from 'node:child_process'
import { docker, serverFixture } from './linux-fixture.ts'
import { visitSide } from './visit-side.ts'

const { archive, unpack } = serverFixture(['tests/visit-side.ts', 'tests/visit-mail.ts'])

for (const role of ['a', 'b'] as const) for (const channel of ['email', 'whatsapp'] as const) {
  const organizer = (role === 'a' ? 'macOS' : 'Linux') + (channel === 'email' ? ' / SMTP' : ' / simulated WhatsApp')
  test(organizer + ' organizer completes collaboration through outages, cancellation and key recovery',
    { timeout: 150000 }, async t => {
      assert.equal(process.platform, 'darwin')
      const child = spawn('docker', [...docker, unpack + 'exec node tests/visit-side.ts --container ' +
        (role === 'a' ? 'b' : 'a') + ' ' + channel], { timeout: 135000, stdio: ['pipe', 'pipe', 'inherit'] })
      const exit = once(child, 'exit')
      t.after(() => { if (child.exitCode === null) child.kill() })
      child.stdin.write(archive)
      await visitSide(role, child.stdout, child.stdin, channel)
      child.stdin.end()
      assert.equal((await exit)[0], 0)
    })
}
