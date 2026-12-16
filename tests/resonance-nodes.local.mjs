import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as wait } from 'node:timers/promises'
import { docker, serverFixture } from './linux-fixture.ts'
import { aggregate, inspectFiles, load } from './resonance-fixture.mjs'
import { visitLink } from './visit-link.ts'

// Export the reviewed sources from Git and only their required JS packages.
// No host volumes, network access, package installs or embedding models.
function fixture(checkout, deps, revision) {
  const files = serverFixture(['src/resonance-loader.mjs', 'src/resonance-session.mjs',
    'src/resonance-handoff.mjs', 'tests/resonance-worker.mjs'])
  const options = { maxBuffer: 64 * 1024 * 1024, env: { COPYFILE_DISABLE: '1' } }
  const sources = execFileSync('git', ['-C', checkout, 'archive', '--format=tar.gz', revision, '--',
    'package.json', ...['core', 'node', 'relay'].flatMap(name =>
      ['packages/' + name + '/src', 'packages/' + name + '/package.json'])], options)
  const { packages } = JSON.parse(readFileSync(join(checkout, 'package-lock.json')))
  const dirs = new Set()
  function collect(dir) {
    for (const name of Object.keys(packages[dir].dependencies ?? {})) {
      if (name.startsWith('@resonance/') || ['@huggingface/transformers', 'hnswlib-node'].includes(name)) continue
      const root = 'node_modules/' + name
      const path = packages[dir + '/' + root] ? dir + '/' + root : root
      if (dirs.has(path) || path.indexOf('/node_modules/') > 0 && dirs.has(dir)) continue
      dirs.add(path)
      collect(path)
    }
  }
  for (const name of ['core', 'node', 'relay']) collect('packages/' + name)
  const dependencies = execFileSync('/usr/bin/tar', ['-czf', '-', '-C', deps, ...dirs], options)
  const unpack = files.unpack + 'mkdir /tmp/resonance\n' +
    [sources, dependencies].map(b => 'head -c ' + b.length + ' | tar -C /tmp/resonance -xzf -\n').join('')
  return { unpack, archive: Buffer.concat([files.archive, sources, dependencies]) }
}

async function trial({ core, relay }, paths, files, linuxRole, scenario, diagnostic) {
  const root = mkdtempSync(join(tmpdir(), 'planetary-relay-'))
  const key = relay.loadOrCreateRelayIdentity(root)
  const pin = { did: key.did, mlDsa65: core.hybridPublicKey(key) }
  key.secretKey.fill(0)
  const server = relay.createRelayServer({ host: '127.0.0.1', port: 0, persistDir: root, hybridResponses: true,
    ...(diagnostic ? { maxPublishesPerMin: 100, maxSearchesPerMin: 200 } : {}) })
  const controllers = []
  try {
    await server.start()
    const port = server.getListeningPort()
    async function owner(role) {
      const linux = role === linuxRole
      const args = ['--no-warnings', '--experimental-transform-types', 'tests/resonance-worker.mjs',
        'controller', role, String(port)]
      const options = docker.map(value => value.replace('size=96m', 'size=256m'))
      options.splice(options.indexOf('--cap-drop=ALL'), 0, '--user', 'node')
      const child = linux ? spawn('docker', [...options, files.unpack + 'exec node ' + args.join(' ')]) :
        spawn(process.execPath, [...args, ...paths])
      const exit = once(child, 'close')
      child.stderr.resume()
      const link = await visitLink('b', child.stdout, child.stdin, [port], 120000)
      controllers.push({ link, child, exit })
      if (linux) child.stdin.write(files.archive)
      return async (action, extra) => {
        await link.sync({ action, ...extra })
        const result = await link.sync()
        if (result?.failed) {
          process.exitCode = 1
          throw Object.assign(Error('node failed'), { trace: { role, action, ...result } })
        }
        assert.ok(result?.ok || result?.cert || result?.killed && action.startsWith('crash'))
        return result
      }
    }
    const a = await owner('a'), b = await owner('b')
    const [left, right] = await Promise.all([a('init', { relay: pin }), b('init', { relay: pin })])
    await a('publish', { card: right })
    await b('publish', { card: left })
    await b('match')
    await a('match')
    await b('review')
    await a('activate')
    await Promise.all([a('withdraw'), b('withdraw')])
    if (!diagnostic) await wait(61000)
    async function verify() {
      await a('challenge')
      await b('prove')
      await a('prove')
      await b('prove')
    }
    await Promise.all([a('begin'), b('begin')])
    await verify()
    await b('announce')
    await a('search')
    await a('connect')
    await a('premature')
    await b('invitation')
    await b(scenario === 'decline' ? 'declineConnection' : 'acceptConnection')
    await a(scenario === 'decline' ? 'declined' : 'refresh')
    if (scenario === 'decline') {
      await a('stop')
      await b('closed')
    } else if (scenario === 'repin' || scenario === 'expire') {
      await b(scenario)
    } else {
      if (!diagnostic) await wait(61000)
      await Promise.all([a('begin'), b('begin')])
      await verify()
      if (scenario === 'cancel') {
        await a('crashStop')
        await a('restart')
        await a('retryStop')
      } else if (scenario === 'offline') {
        const isolated = linuxRole === 'a' ? a : b
        await isolated('partition')
        await isolated('restored')
        await b('crashOffline')
        await a('contact')
        await b('restart')
        await b('recoverMailbox')
        await a('begin')
        await verify()
        await b('receive')
        await b('evaluate')
        await b('share')
        await a('receive')
        await a('stop')
      } else {
        await a('contact')
        await b('crashReceive')
        await b('restart')
        await b('checkCommit')
        await a('begin')
        await verify()
        await b('evaluate')
        await b('share')
        await a('crashReceive')
        await a('restart')
        await a('checkCommit')
        await a('stop')
      }
      await b('closed')
    }
    for (const { link, child, exit } of controllers) {
      await link.sync({ action: 'end' })
      child.stdin.end()
      assert.equal((await exit)[0], 0)
      link.close()
    }
    return { linuxRole, scenario }
  } finally {
    for (const { link, child } of controllers) {
      link.close()
      child.stdin.end()
    }
    await Promise.all(controllers.map(c => c.exit))
    try {
      await server.stop({ graceful: false })
      inspectFiles(root)
    } finally { rmSync(root, { force: true, recursive: true }) }
  }
}

await aggregate(async () => {
  const args = process.argv.slice(2)
  const diagnostic = args.at(-1) === '--diagnostic'
  if (diagnostic) args.pop()
  const upstream = await load(args)
  const paths = [realpathSync(args[0]), realpathSync(args[1] ?? args[0])]
  assert.equal(process.platform, 'darwin')
  assert.ok(execFileSync('docker', ['--context', 'desktop-linux', 'context', 'inspect', 'desktop-linux',
    '--format', '{{.Endpoints.docker.Host}}'], { encoding: 'utf8' }).startsWith('unix://'))
  const files = fixture(...paths, upstream.revision)
  const results = []
  for (const batch of [['offline', 'crash'], ['cancel', 'decline'], ['repin', 'expire']]) {
    const cases = batch.flatMap(scenario => ['a', 'b'].map(role => ({ scenario, role })))
    const paired = await Promise.allSettled(cases.map(({ role, scenario }) =>
      trial(upstream, paths, files, role, scenario, diagnostic)))
    for (const [index, item] of paired.entries()) {
      const { scenario } = cases[index]
      if (item.status === 'rejected') {
        process.exitCode = 1
        return { scenario, error: item.reason.trace ?? item.reason.stack?.match(/\w+\.mjs:\d+/g) }
      }
      results.push(item.value)
    }
  }
  return { revision: upstream.revision, diagnostic, results }
})
