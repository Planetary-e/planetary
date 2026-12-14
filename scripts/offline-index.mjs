import assert from 'node:assert/strict'

export function localIndex(core, relay, engine) {
  const store = new relay.LeasedIndexStore()
  const records = new Map()
  const epoch = 'pilot-static-v1'
  const hash = async (text, type) => core.hashEmbedding(
    await engine.embedForMatching(text, type), core.getSharedProjectionMatrix())
  return {
    async publishCapability(text, type) {
      const keys = core.generateLeasedIndexKeyMaterialV1()
      const fingerprint = await hash(text, type)
      const now = Date.now()
      const record = core.createLeasedIndexV1({
        itemType: type, groupId: 'public', fingerprintEpoch: epoch, fingerprint,
        originalCommitment: core.createOriginalCommitmentV1(Buffer.from(text), core.generateOriginalCommitmentKeyV1()),
        derivationId: 'text-evaluation', createdAt: now, expiresAt: now + 3600000
      }, keys)
      assert.equal(store.apply(core.serializeLeasedIndexOperationV1(record), now).status, 'accepted')
      records.set(record.publicationId, { record, keys })
      return record.publicationId
    },
    async retrieveCandidates(text) {
      const results = store.matching.search(await hash(text, 'need'), 'need', 10, undefined, 'public\n' + epoch)
      return results.filter(hit => hit.similarity >= 0.65 &&
        store.getActiveExactBytes(hit.publicationId, hit.generationId, Date.now()))
        .map(({ publicationId, similarity }) => ({ publicationId, similarity }))
        .sort((a, b) => b.similarity - a.similarity || a.publicationId.localeCompare(b.publicationId))
    },
    async withdrawCapability(id) {
      const { record, keys } = records.get(id)
      const now = Date.now()
      const op = core.createLeasedIndexWithdrawalV1(record, keys, now)
      assert.equal(store.apply(core.serializeLeasedIndexOperationV1(op), now).status, 'accepted')
      records.delete(id)
    }
  }
}
