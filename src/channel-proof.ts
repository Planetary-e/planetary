import { createHash } from 'node:crypto'
import type { TLSSocket } from 'node:tls'
import type { Identity } from './identity.ts'
import { commitment, publicSize, signatureSize, verifyProof } from './signer.ts'
import { requireThat } from './policy.ts'

export const proofSize = publicSize + signatureSize
type Side = 'organizer' | 'adviser'

// RFC 9266's TLS 1.3 channel binding is fresh for each full handshake.
// Separate domains prevent reflection. Both certificate fingerprints and
// the channel must agree. No participant name, offer or task is signed.
function challenge(identity: Identity, socket: TLSSocket, side: Side) {
  requireThat(socket.getProtocol() === 'TLSv1.3' && !socket.isSessionReused())
  const local = identity.localFingerprint
  const remote = socket.getPeerCertificate().fingerprint256
  const client = identity.role === 'b' ? remote : local
  const server = identity.role === 'b' ? local : remote
  const binding = socket.exportKeyingMaterial(32, 'EXPORTER-Channel-Binding', Buffer.alloc(0))
  return createHash('sha256').update('Planetary/peer-identity/ml-dsa-65/v1\0')
    .update(side).update('\0').update(client).update('\0').update(server).update('\0').update(binding).digest()
}

export async function prove(identity: Identity, socket: TLSSocket, side: Side) {
  requireThat(identity.active())
  const sig = await identity.sign(challenge(identity, socket, side))
  requireThat(sig.length === signatureSize && identity.active())
  return Buffer.concat([identity.publicKey, sig])
}

export function checkProof(identity: Identity, socket: TLSSocket, side: Side, proof: Buffer) {
  requireThat(proof.length === proofSize && identity.active())
  const key = proof.subarray(0, publicSize)
  requireThat(commitment(key) === identity.peerHash)
  verifyProof(key, challenge(identity, socket, side), proof.subarray(publicSize))
}
