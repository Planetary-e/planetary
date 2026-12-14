import { initialize, pin, publicIdentity, unpin } from '../src/identity.ts'
import { Blocked, requireThat } from '../src/policy.ts'

process.umask(0o077)
const [action, role, ...args] = process.argv.slice(2)
const usage = 'Run npm run identity -- init|show|unpin|rotate a|b or pin a|b <peer-public.pem> <verified-SHA256-fingerprint>'
try {
  requireThat(role === 'a' || role === 'b', usage)
  if (action === 'pin') {
    requireThat(args.length === 2, usage)
    pin(role, args[0], args[1])
    console.log('Pinned the verified peer. Restart this node to enable the new pairing.')
  } else {
    requireThat(!args.length, usage)
    if (action === 'unpin') {
      unpin(role)
      console.log('Peer trust revoked. Future peer operations are blocked.')
    } else {
      requireThat(action === 'init' || action === 'show' || action === 'rotate', usage)
      const result = action === 'show' ? publicIdentity(role) : initialize(role, action === 'rotate')
      console.log('Public certificate', result.path)
      console.log('SHA-256', result.fingerprint)
      console.log('Expires', result.expires)
    }
  }
} catch (error) {
  console.error(error instanceof Blocked ? error.message : 'Identity operation failed. Check the runtime, file permissions and existing pairing.')
  process.exitCode = 1
}
