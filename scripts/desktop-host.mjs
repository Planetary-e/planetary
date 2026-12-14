// Child entry for a disposable local relay or the declared desktop start script.
import { realpathSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { desktopRevision, prepareCheckout } from '../src/resonance-loader.mjs'

const [role, checkout, dependencies, models] = process.argv.slice(2)
if (!process.send || !['owner', 'requester', 'relay'].includes(role) ||
    process.env.RESONANCE_DESKTOP_IPC !== '1' || process.env.RESONANCE_PORT !== '0' ||
    process.env.RESONANCE_DATA_DIR !== process.cwd() || process.env.HOME !== process.cwd() ||
    (role !== 'relay' && !/^ws:\/\/127\.0\.0\.1:[1-9]\d{0,4}\/$/.test(process.env.RESONANCE_RELAY))) {
  throw Error('Expected a disposable loopback host launched by the discovery experiment')
}
process.umask(0o077)
prepareCheckout(checkout, dependencies, desktopRevision)
if (role === 'relay') {
  const { createRelayServer } = await import('@resonance/relay')
  const server = createRelayServer({
    port: 0, host: '127.0.0.1', persistDir: process.cwd(),
    relayDiscovery: {
      endpoints: ['ws://127.0.0.1:0/'], reachability: 'direct', supportedGroups: ['public'],
      storage: { capacityBytes: 64 * 1024 ** 2, availableBytes: 32 * 1024 ** 2 }
    }
  })
  await server.start()
  process.once('disconnect', async () => { await server.stop({ graceful: false }); process.exit(0) })
  process.send({ port: server.getListeningPort() })
} else {
  const app = join(checkout, 'packages/app')
  const manifest = JSON.parse(readFileSync(join(app, 'package.json'), 'utf8'))
  if (manifest.scripts.start !== 'tsx src/server/start.ts') throw Error('Unsupported desktop launcher')
  const transformers = import.meta.resolve('@huggingface/transformers', pathToFileURL(join(dependencies, 'package.json')).href)
  const { env } = await import(transformers)
  env.allowRemoteModels = false
  env.allowLocalModels = true
  env.localModelPath = realpathSync(models) + '/'
  env.useFSCache = false
  await import(pathToFileURL(join(app, 'src/server/start.ts')).href)
}
