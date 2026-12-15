import { startQwen } from '../src/qwen.ts'
import { spawn } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { connectWorker, restartableWorker } from './model-worker.mjs'

export function beforeModel(name, installation, signal) {
  return restartableWorker(signal, active => launch(name, installation, active))
}

async function launch(name, installation, signal) {
  signal.throwIfAborted()
  const env = { PATH: '/usr/bin:/bin', HF_HUB_OFFLINE: '1', TRANSFORMERS_OFFLINE: '1', HF_HUB_DISABLE_TELEMETRY: '1' }
  const options = { stdio: ['pipe', 'pipe', 'ignore'], env }
  const script = file => fileURLToPath(new URL(file, import.meta.url))
  if (name === 'qwen') {
    const worker = await startQwen(signal)
    return {
      get closed() { return worker.closed },
      close: worker.close,
      async choose({ instruction, request, choices }, deadline) {
        const data = JSON.stringify({ request, choices })
        const raw = await worker.choose({ instructions:instruction, data, opening:true }, deadline)
        return JSON.parse(raw).choice
      }
    }
  }
  if (name !== 'elephant') throw Error('Unsupported local model')
  const root = realpathSync(installation)
  return connectWorker(spawn(join(root, 'venv/bin/python'),
    ['-I', '-B', script('./elephant-before.py'), join(root, 'model')], options), signal)
}
