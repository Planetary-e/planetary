import { registerCheckoutExports } from './resonance-loader.mjs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createReadStream, readFileSync, realpathSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export async function verifyModel(checkout, models) {
  const manifest = JSON.parse(readFileSync(join(checkout, 'packages/mobile/scripts/model-manifest.json'), 'utf8'))
  for (const name of ['config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model.onnx']) {
    const hash = createHash('sha256')
    for await (const chunk of createReadStream(join(models, manifest.model, name))) hash.update(chunk)
    assert(hash.digest('hex') === manifest.files[name], 'Local model verification failed for ' + name)
  }
  return { model: manifest.model, revision: manifest.revision }
}

export async function offlineModel(dependencies, models) {
  const transformers = pathToFileURL(join(dependencies, 'node_modules/@huggingface/transformers/dist/transformers.node.mjs')).href
  const { env } = await import(transformers)
  env.allowRemoteModels = false
  env.allowLocalModels = true
  env.localModelPath = realpathSync(models) + '/'
  env.useFSCache = false
}

// The caller supplies only the owner-approved discovery wording. This model
// must use the same local transformers instance as the pinned core package.
export async function matcher(core, checkout, dependencies, models) {
  assert(models, 'Offline matching model unavailable')
  const root = realpathSync(models)
  await verifyModel(checkout, root)
  await offlineModel(dependencies, root)
  const engine = new core.EmbeddingEngine()
  const hooks = registerCheckoutExports(checkout, dependencies)
  try { await engine.initialize() } finally { hooks.deregister() }
  return {
    close: () => engine.dispose(),
    async signal(type, wording, now) {
      assert(type === 'need' || type === 'offer')
      const at = core.currentFingerprintEpochV2(now)
      const embedding = await engine.embedForMatching(wording, type)
      const fingerprint = core.hashEmbedding(embedding, core.getScopedProjectionMatrixV2('public', at))
      return { fingerprint, fingerprintEpoch: at }
    }
  }
}
