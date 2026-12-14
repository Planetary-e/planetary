import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createReadStream, readFileSync, realpathSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const texts = {
  venue: 'I assess halls for neighbourhood repair cafés, checking occupancy and step-free entrances.',
  near: 'I can facilitate repair cafés but cannot advise on buildings, capacity or access.',
  unrelated: 'I restore film negatives and scan family photographs.',
  same: 'Someone who can judge whether a community venue fits our repair meetup and has wheelchair access.',
  negative: 'Need advice on identifying marine plankton through a microscope.'
}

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
  const transformers = import.meta.resolve('@huggingface/transformers', pathToFileURL(join(dependencies, 'package.json')).href)
  const { env } = await import(transformers)
  env.allowRemoteModels = false
  env.allowLocalModels = true
  env.localModelPath = realpathSync(models) + '/'
  env.useFSCache = false
}
