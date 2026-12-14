import assert from 'node:assert/strict';
import { packages, within } from '../src/resonance-loader.mjs';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultCheckout = fileURLToPath(new URL('../../resonance/', import.meta.url));
const usage = 'Usage: node --experimental-transform-types scripts/resonance-probe.mjs [checkout [dependency-checkout]]';

function probe(core, { ContentGrantStore }, { LeasedIndexStore }, directory) {
  const requester = core.generateLeasedIndexKeyMaterialV1();
  const owner = core.generateLeasedIndexKeyMaterialV1();
  const ownerText = 'SYNTHETIC_GARDEN_OFFER: I can assess access at the demonstration garden.';
  const ownerOriginal = Buffer.from(ownerText);
  const commitmentKey = core.generateOriginalCommitmentKeyV1();
  const fingerprint = new Uint8Array(64).fill(0x54);
  const initialTime = Date.UTC(2030, 3, 10, 12);
  const makeOffer = (keys, bits, commitment) => core.createLeasedIndexV1({
    groupId: 'public', itemType: 'offer', fingerprintEpoch: 'garden-probe', derivationId: 'fixed-fixture',
    fingerprint: bits, originalCommitment: commitment,
    createdAt: initialTime, expiresAt: initialTime + 120_000,
  }, keys);
  const offer = makeOffer(owner, fingerprint, core.createOriginalCommitmentV1(ownerOriginal, commitmentKey));
  const unrelated = makeOffer(core.generateLeasedIndexKeyMaterialV1(), new Uint8Array(64).fill(0xab),
    core.createOriginalCommitmentV1(Buffer.from('SYNTHETIC_GARDEN_UNRELATED'), core.generateOriginalCommitmentKeyV1()));
  const wireOffer = core.serializeLeasedIndexOperationV1(offer);
  assert(!wireOffer.includes(ownerText) && !wireOffer.includes(ownerOriginal.toString('base64')), 'Original appeared in index bytes');

  const relayIndex = new LeasedIndexStore();
  assert(relayIndex.apply(wireOffer, initialTime).status === 'accepted', 'Relay index rejected signed offer');
  assert(relayIndex.apply(core.serializeLeasedIndexOperationV1(unrelated), initialTime).status === 'accepted', 'Relay index rejected control offer');
  assert(relayIndex.apply(wireOffer, initialTime).status === 'duplicate', 'Duplicate publication was accepted as new');
  const search = () => relayIndex.matching.search(fingerprint, 'need', 5, 0.8, 'public\ngarden-probe');
  const results = search();
  assert(results.length === 1 && results[0].publicationId === offer.publicationId, 'Search did not identify only the complementary offer');
  assert(relayIndex.getActiveExactBytes(offer.publicationId, results[0].generationId, offer.expiresAt) === undefined, 'Expired generation remained readable');

  const ownerRelationship = core.generateRelationshipKeyMaterial();
  const requesterRelationship = core.generateRelationshipKeyMaterial();
  const matchId = core.createDeterministicMatchId(owner.publicationId, requester.publicationId);
  const channelId = core.createPairwiseChannelId(matchId, ownerRelationship.relationshipId, requesterRelationship.relationshipId);
  const context = (participant, partner, relationship, peer) => ({
    channelId, localPublicationId: participant.publicationId, partnerPublicationId: partner.publicationId,
    localRelationshipKeys: relationship, publicationKeys: participant, partnerRelationshipId: peer.relationshipId,
    partnerRelationshipKey: Buffer.from(peer.signingKeyPair.publicKey).toString('base64'),
    sharedKey: core.deriveSharedSecret(relationship.channelKeyPair.secretKey, peer.channelKeyPair.publicKey),
  });
  const ownerKey = randomBytes(32);
  const requesterKey = randomBytes(32);
  let now = initialTime + 1000;
  const open = (participant, encryptionKey) => ContentGrantStore.open({
    path: join(directory, participant, 'content.json'), encryptionKey, now: () => now,
  });
  let ownerStore;
  let requesterStore;
  try {
    ownerStore = open('owner', ownerKey);
    requesterStore = open('requester', requesterKey);
    // Fixture channel setup. The only inter-participant delivery below is of encrypted operation bytes.
    ownerStore.registerChannel(context(owner, requester, ownerRelationship, requesterRelationship));
    requesterStore.registerChannel(context(requester, owner, requesterRelationship, ownerRelationship));
    ownerStore.retainOriginal(offer, ownerOriginal, commitmentKey);
    const sendRequest = () => {
      const requestId = requesterStore.createRequest({ channelId, index: offer, createdAt: now, expiresAt: now + 60_000 });
      const request = requesterStore.prepareRequest(requestId);
      assert(ownerStore.receiveRequest(request.operationBytes, now).status === 'received', 'Owner did not receive request');
      requesterStore.markRequestSent(requestId);
      assert(requesterStore.receivedContent(requestId) === undefined, 'Original reached requester before grant');
      return requestId;
    };
    const grant = requestId => ownerStore.grantRequest({ requestId, createdAt: now, expiresAt: now + 15_000 });
    const deniedId = sendRequest();
    ownerStore.denyRequest(deniedId);
    assert(ownerStore.requestState(deniedId) === 'denied', 'Denial did not persist at the owner');
    assert.throws(() => grant(deniedId), /denied/);
    assert(requesterStore.receivedContent(deniedId) === undefined, 'Denied request returned content');

    now += 1_000;
    const grantedId = sendRequest();
    const decision = grant(grantedId);
    assert(decision.status === 'granted' && decision.grantId, 'Owner grant failed');
    const response = ownerStore.prepareResponse(decision.grantId);
    assert(!response.operationBytes.includes(ownerText) && !response.operationBytes.includes(ownerOriginal.toString('base64')), 'Original appeared in channel ciphertext');
    assert(requesterStore.receiveResponse(response.operationBytes, now).status === 'received', 'Recipient did not save granted original');
    ownerStore.markResponseOutcomeUnknown(decision.grantId);
    ownerStore.close();
    requesterStore.close();

    ownerStore = open('owner', ownerKey);
    requesterStore = open('requester', requesterKey);
    assert(ownerStore.requestState(deniedId) === 'denied', 'Owner forgot denial after reopen');
    assert(Buffer.from(requesterStore.receivedContent(grantedId)).equals(ownerOriginal), 'Recipient original changed after reopen');
    const retry = ownerStore.prepareResponse(decision.grantId);
    assert(retry.operationBytes === response.operationBytes, 'Uncertain delivery did not preserve original ciphertext');
    assert(requesterStore.receiveResponse(retry.operationBytes, now).status === 'duplicate', 'Recipient replay created a second delivery');
    ownerStore.markResponseSent(decision.grantId);
    assert(ownerStore.grantState(decision.grantId) === 'used', 'Owner did not finish the acknowledged effect');

    assert(!core.verifyContentChannelRecordV1({ kind: 'planetary-task', operation: 'assess-site' }), 'Content protocol accepted a task-shaped record');
    const withdrawal = core.createLeasedIndexWithdrawalV1(offer, owner, now);
    assert(relayIndex.apply(core.serializeLeasedIndexOperationV1(withdrawal), now).status === 'accepted', 'Relay index rejected signed withdrawal');
    assert(search().length === 0, 'Withdrawn offer remained discoverable');
    assert(Buffer.from(requesterStore.receivedContent(grantedId)).equals(ownerOriginal), 'Local receipt changed after index withdrawal');
    return { signedOfferBytes: Buffer.byteLength(wireOffer), matchingCandidates: results.length,
      ownerDenial: true, explicitOriginalGrant: true, exactReplayAfterReopen: true,
      signedWithdrawal: true, taskRecordAccepted: false };
  } finally {
    requesterStore?.close();
    ownerStore?.close();
    requesterKey.fill(0);
    ownerKey.fill(0);
  }
}

async function main() {
  if (process.argv.includes('--help')) { console.log(usage); return; }
  assert(process.argv.length <= 4 && Number(process.versions.node.split('.')[0]) >= 24, usage);
  const checkout = realpathSync(process.argv[2] ?? defaultCheckout);
  const dependencies = realpathSync(process.argv[3] ?? checkout);
  const { core, node, relay, revision } = await packages(checkout, dependencies)
  const temporaryRoot = realpathSync(tmpdir());
  assert(![checkout, dependencies, fileURLToPath(new URL('../', import.meta.url))]
    .some(repository => within(repository, temporaryRoot)), 'Temporary root must be outside both repositories and the dependency checkout');
  const directory = mkdtempSync(join(temporaryRoot, 'planetary-resonance-probe-'));
  try {
    const result = probe(core, node, relay, directory);
    console.log(JSON.stringify({ revision, runtime: process.version, evidence: 'resonance-package-apis-in-process', ...result }, null, 2));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

try { await main(); }
catch (error) {
  console.error(`Resonance probe failed: ${error.message}`);
  process.exitCode = 1;
}
