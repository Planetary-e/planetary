import { spawn } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { connectWorker, restartableWorker } from './apple-reason.mjs'

export function beforeModel(name, installation, signal) {
  return restartableWorker(signal, active => launch(name, installation, active))
}

function launch(name, installation, signal) {
  signal.throwIfAborted()
  const env = { PATH: '/usr/bin:/bin', HF_HUB_OFFLINE: '1', TRANSFORMERS_OFFLINE: '1', HF_HUB_DISABLE_TELEMETRY: '1' }
  const options = { stdio: ['pipe', 'pipe', 'ignore'], env }
  const script = file => fileURLToPath(new URL(file, import.meta.url))
  if (name === 'apple') {
    return connectWorker(spawn('/usr/bin/swift', [script('./apple-before.swift')], options), signal)
  }
  if (name !== 'elephant') throw Error('Unsupported local model')
  const root = realpathSync(installation)
  return connectWorker(spawn(join(root, 'venv/bin/python'),
    ['-I', '-B', script('./elephant-before.py'), join(root, 'model')], options), signal)
}
