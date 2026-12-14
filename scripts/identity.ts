import { initialize, loadIdentity, pin, publicIdentity, recover, unpin } from '../src/identity.ts'
import { supportsHybrid } from '../src/peer-tls.ts'
import { defaultPeer, peerNames } from '../src/runtime.ts'
import { Blocked, requireThat } from '../src/policy.ts'

process.umask(0o077)
const [action, role, ...args] = process.argv.slice(2)
const usage = 'Run npm run identity -- list a|b, init|show|unpin|rotate|recover a|b [name] or pin a|b <peer-public.pem> <verified-SHA256-fingerprint> [name port [adviser-ip]]'
try {
  requireThat(role === 'a' || role === 'b', usage)
  if (action === 'pin') {
    requireThat([2, 4, 5].includes(args.length), usage)
    if (args[4] !== undefined) requireThat(supportsHybrid(), 'This Node runtime cannot use X25519MLKEM768.')
    pin(role, args[0], args[1], args[2], args.length >= 4 ? Number(args[3]) : undefined, args[4])
    console.log('Pinned the verified peer. Restart this node to enable the new pairing.')
  } else if (action === 'list') {
    requireThat(!args.length, usage)
    for (const name of peerNames(role)) {
      const identity = loadIdentity(role, name)
      console.log(name, identity?.active() ? 'pinned' : 'inactive', identity?.port ?? '', identity?.address ?? '')
    }
  } else {
    requireThat(args.length <= 1, usage)
    const name = args[0] ?? defaultPeer
    if (action === 'unpin') {
      unpin(role, name)
      console.log('Peer trust revoked. Future operations with this peer are blocked.')
    } else {
      requireThat(action === 'init' || action === 'show' || action === 'rotate' || action === 'recover', usage)
      const result = action === 'show' ? publicIdentity(role, name) :
        action === 'recover' ? recover(role, name) : initialize(role, action === 'rotate', name)
      console.log('Public certificate', result.path)
      console.log('SHA-256', result.fingerprint)
      console.log('Expires', result.expires)
    }
  }
} catch (error) {
  console.error(error instanceof Blocked ? error.message : 'Identity operation failed. Check the runtime, file permissions and existing pairing.')
  process.exitCode = 1
}
