import assert from 'node:assert/strict';
import { packages } from '../src/resonance-loader.mjs';
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const defaultCheckout = fileURLToPath(new URL('../../resonance/', import.meta.url));
const usage = 'Usage: node --experimental-transform-types scripts/resonance-probe.mjs [checkout [dependency-checkout]]';

function probe(core, { LeasedIndexStore }) {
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
  assert(!core.verifyLeasedIndexV1({ ...offer, expiresAt: offer.expiresAt + 1 }), 'Changed expiry retained a valid signature');
  assert(!wireOffer.includes(ownerText) && !wireOffer.includes(ownerOriginal.toString('base64')), 'Original appeared in index bytes');

  const relayIndex = new LeasedIndexStore();
  assert(relayIndex.apply(wireOffer, initialTime).status === 'accepted', 'Relay index rejected signed offer');
  assert(relayIndex.apply(core.serializeLeasedIndexOperationV1(unrelated), initialTime).status === 'accepted', 'Relay index rejected control offer');
  assert(relayIndex.apply(wireOffer, initialTime).status === 'duplicate', 'Duplicate publication was accepted as new');
  const search = () => relayIndex.matching.search(fingerprint, 'need', 5, 0.8, 'public\ngarden-probe');
  const results = search();
  assert(results.length === 1 && results[0].publicationId === offer.publicationId, 'Search did not identify only the complementary offer');
  assert(relayIndex.getActiveExactBytes(offer.publicationId, results[0].generationId, offer.expiresAt) === undefined, 'Expired generation remained readable');

  const withdrawal = core.createLeasedIndexWithdrawalV1(offer, owner, initialTime + 1_000);
  assert(relayIndex.apply(core.serializeLeasedIndexOperationV1(withdrawal), initialTime + 1_000).status === 'accepted',
    'Relay index rejected signed withdrawal');
  assert(search().length === 0, 'Withdrawn offer remained discoverable');
  return { signedOfferBytes: Buffer.byteLength(wireOffer), matchingCandidates: results.length,
    duplicateRejected: true, expiryChecked: true, signedWithdrawal: true };
}

async function main() {
  if (process.argv.includes('--help')) { console.log(usage); return; }
  assert(process.argv.length <= 4 && Number(process.versions.node.split('.')[0]) >= 24, usage);
  const checkout = realpathSync(process.argv[2] ?? defaultCheckout);
  const dependencies = realpathSync(process.argv[3] ?? checkout);
  const { core, relay, revision } = await packages(checkout, dependencies);
  const result = probe(core, relay);
  console.log(JSON.stringify({ revision, runtime: process.version, evidence: 'signed-discovery-only', ...result }, null, 2));
}

try { await main(); }
catch (error) {
  console.error(`Resonance probe failed: ${error.message}`);
  process.exitCode = 1;
}
