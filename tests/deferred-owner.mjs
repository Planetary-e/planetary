// Test-only owner driver. Exercise the serialized API and background scheduler.
import { Socket } from 'node:net'
import { StatementSync } from 'node:sqlite'
import { loadIdentity, unpin } from '../src/identity.ts'
import { workspace } from '../src/workspace.ts'

process.umask(0o077)
const role = process.argv[2]
const now = Date.now
let offset = Number(process.argv[3] ?? 0)
let isolated = false, crash = false
const connect = Socket.prototype.connect
Socket.prototype.connect = function (...args) {
  if (isolated) {
    queueMicrotask(() => this.destroy(Error('Test partition')))
    return this
  }
  return connect.apply(this, args)
}
const run = StatementSync.prototype.run
StatementSync.prototype.run = function (...args) {
  if (crash && this.sourceSQL.startsWith('INSERT OR REPLACE INTO browser_route') && !JSON.parse(args[0]).outbox) {
    process.kill(process.pid, 'SIGKILL')
  }
  return run.apply(this, args)
}
Date.now = () => now() + offset
const app = await workspace(role, 'default', true, 4730, 4734, loadIdentity(role))
const read = () => app.dispatch('/api', 'GET')
process.on('message', async command => {
  try {
    if (command.unpin) unpin(role)
    if ('isolated' in command) isolated = command.isolated
    if ('crash' in command) crash = command.crash
    if ('advance' in command) offset = command.advance
    const before = await read()
    const result = command.action ? await app.dispatch('/api', 'POST',
      { scope: app.scope, revision: before.revision, command }) : before
    process.send({ result })
  } catch (error) {
    process.send({ error: error.stack })
  }
})
process.send({ ready: true })
