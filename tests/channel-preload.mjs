// Test process only. Lose the organizer after the peer or mailbox committed
// but before the matching success could be saved to the local workspace.
import { existsSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { Socket } from 'node:net'
import { StatementSync } from 'node:sqlite'

if (process.argv[2] === 'a' && process.env.PLANETARY_CHANNEL) {
  const marker = name => join(process.env.PLANETARY_RUNTIME, name)
  const run = StatementSync.prototype.run
  StatementSync.prototype.run = function (...args) {
    if (this.sourceSQL.startsWith('UPDATE profile SET revision=')) {
      const p = JSON.parse(args[0]).project
      for (const [file, reached] of [['task', p?.ask], ['mail', p?.sent], ['confirm', p?.confirmed]]) {
        if (reached && existsSync(marker(file))) {
          unlinkSync(marker(file))
          process.kill(process.pid, 'SIGKILL')
        }
      }
    }
    return run.apply(this, args)
  }
  const { port } = JSON.parse(process.env.PLANETARY_CHANNEL)
  const connect = Socket.prototype.connect
  Socket.prototype.connect = function (...args) {
    const target = Array.isArray(args[0]) ? args[0][0] : args[0]
    if (Number(target?.port) === port && existsSync(marker('offline'))) {
      queueMicrotask(() => this.destroy(Error('Offline relay fixture')))
      return this
    }
    return connect.apply(this, args)
  }
}
