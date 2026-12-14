import { initialize, loadIdentity, pin, publicIdentity, unpin } from '../src/identity.ts'
import { defaultPeer, peerNames } from '../src/runtime.ts'
import { Blocked, requireThat } from '../src/policy.ts'

process.umask(0o077)
const [action, role, ...args] = process.argv.slice(2)
const usage = 'Run npm run identity -- list a|b, init|show|unpin|rotate a|b [name] or pin a|b <peer-public.pem> <verified-SHA256-fingerprint> [name port]'
try {
  requireThat(role === 'a' || role === 'b', usage)
  if (action === 'pin') {
    requireThat(args.length === 2 || args.length === 4, usage)
    pin(role, args[0], args[1], args[2], args.length === 4 ? Number(args[3]) : undefined)
    console.log('Pinned the verified peer. Restart this node to enable the new pairing.')
  } else if (action === 'list') {
    requireThat(!args.length, usage)
    for (const name of peerNames(role)) {
      const identity = loadIdentity(role, name)
      console.log(name, identity?.active() ? 'pinned' : 'inactive', identity?.port ?? '')
    }
  } else {
    requireThat(args.length <= 1, usage)
    const name = args[0] ?? defaultPeer
    if (action === 'unpin') {
      unpin(role, name)
      console.log('Peer trust revoked. Future operations with this peer are blocked.')
    } else {
      requireThat(action === 'init' || action === 'show' || action === 'rotate', usage)
      const result = action === 'show' ? publicIdentity(role, name) : initialize(role, action === 'rotate', name)
      console.log('Public certificate', result.path)
      console.log('SHA-256', result.fingerprint)
      console.log('Expires', result.expires)
    }
  }
} catch (error) {
  console.error(error instanceof Blocked ? error.message : 'Identity operation failed. Check the runtime, file permissions and existing pairing.')
  process.exitCode = 1
}
