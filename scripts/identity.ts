import { platformProtection } from '../src/signer.ts'
import { initialize, readPairing, pin, publicIdentity, recover, unpin } from '../src/identity.ts'
import { loopback } from '../src/peer-route.ts'
import { supportsHybrid } from '../src/peer-tls.ts'
import { defaultPeer, peerNames } from '../src/runtime.ts'
import { Blocked, requireThat } from '../src/policy.ts'

process.umask(0o077)
const [action, role, ...args] = process.argv.slice(2)
const usage = 'Run npm run identity -- list a|b, init|show|unpin|rotate|recover a|b [name] [--software] or pin a|b <peer-public.pem> <verified-SHA256-fingerprint> [name port [adviser-ip]]'
try {
  requireThat(role === 'a' || role === 'b', usage)
  if (action === 'pin') {
    requireThat([2, 4, 5].includes(args.length), usage)
    requireThat(supportsHybrid(), 'This Node runtime cannot use X25519MLKEM768.')
    if (args[4] && args[4] !== loopback) {
      requireThat(publicIdentity(role, args[2]).protection === 'enclave', 'Private network routes require on-device Secure Enclave signing.')
    }
    pin(role, args[0], args[1], args[2], args.length >= 4 ? Number(args[3]) : undefined, args[4])
    console.log('Pinned the verified peer. Restart this node to enable the new pairing.')
  } else if (action === 'list') {
    requireThat(!args.length, usage)
    for (const name of peerNames(role)) {
      const identity = readPairing(role, name)
      console.log(name, identity?.active() ? 'pinned' : 'inactive', identity?.port ?? '', identity?.address ?? '', identity?.protection ?? '')
    }
  } else {
    const software = args.at(-1) === '--software'
    if (software) {
      requireThat(['init', 'rotate', 'recover'].includes(action))
      args.pop()
    }
    const protection = software ? 'software' : platformProtection
    requireThat(args.length <= 1, usage)
    const name = args[0] ?? defaultPeer
    if (action === 'unpin') {
      unpin(role, name)
      console.log('Peer trust revoked. Future operations with this peer are blocked.')
    } else {
      requireThat(action === 'init' || action === 'show' || action === 'rotate' || action === 'recover', usage)
      const result = action === 'show' ? publicIdentity(role, name) :
        action === 'recover' ? recover(role, name, protection) : initialize(role, action === 'rotate', name, protection)
      console.log('Local ML-DSA-65 key', result.protection === 'enclave' ? 'Apple Secure Enclave' :
        result.protection === 'tpm' ? 'Linux TPM 2.0 at rest · software signing · loopback only' : 'software · test only')
      console.log('Public certificate', result.path)
      console.log('SHA-256', result.fingerprint)
      console.log('Expires', result.expires)
    }
  }
} catch (error) {
  console.error(error instanceof Blocked ? error.message : 'Identity operation failed. Check the runtime, file permissions and existing pairing.')
  process.exitCode = 1
}
