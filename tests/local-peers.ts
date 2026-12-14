import assert from 'node:assert/strict'
import { fork, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { TestContext } from 'node:test'
import type { Command } from '../src/contracts.ts'
import { initialize, loadIdentity, pin } from '../src/identity.ts'

// Four owners, four independent processes, eight distinct key pairs. Names
// here are local address-book entries and never travel on a peer request.
export async function localPeers(t: TestContext, start: number, addressed = false, hardware = false) {
  const root = mkdtempSync(join(tmpdir(), 'planetary-peers-'))
  const previous = process.env.PLANETARY_RUNTIME
  const logs: string[] = []
  function node(label: string, role: 'a' | 'b', base: number) {
    const dir = join(root, label)
    const home = () => { process.env.PLANETARY_RUNTIME = dir }
    const token = randomBytes(32).toString('hex')
    const origin = 'http://127.0.0.1:' + (role === 'b' ? base + 1 : base)
    let child: ChildProcess | undefined
    async function launch() {
      const signed = role === 'b' && !!process.env.RESONANCE_CHECKOUT
      child = fork('src/server.ts', [role], {
        silent: true, execArgv: signed ? ['--experimental-transform-types'] : [],
        env: {
          PLANETARY_PRIVATE_NETWORK: addressed ? '1' : undefined, OWNER: token, BASE: String(base), PLANETARY_RUNTIME: dir,
          MAIL: role === 'a' ? randomBytes(32).toString('hex') : undefined,
          RESONANCE_CHECKOUT: signed ? process.env.RESONANCE_CHECKOUT : undefined,
          RESONANCE_DEPENDENCIES: signed ? process.env.RESONANCE_DEPENDENCIES : undefined
        }
      })
      for (const stream of [child.stdout!, child.stderr!]) stream.on('data', data => logs.push(String(data)))
      await Promise.race([once(child, 'message'), once(child, 'exit').then(() => { throw Error('Node failed to start') })])
    }
    async function stop() {
      if (!child || child.exitCode !== null || child.signalCode) return
      const stopped = once(child, 'exit')
      child.kill()
      await stopped
    }
    function api(peer?: string, data?: object) {
      return fetch(origin + '/api', {
        headers: { authorization: 'Bearer ' + token, origin, 'content-type': 'application/json',
          ...(peer ? { 'Planetary-Peer': peer } : {}) },
        method: data ? 'POST' : 'GET', body: data && JSON.stringify(data)
      })
    }
    async function read(peer: string) {
      const response = await api(peer)
      assert.ok(response.ok)
      const session = await response.json()
      assert.equal(session.peer, peer)
      return session
    }
    async function act(peer: string, command: Command, ok = true) {
      const { revision, scope } = await read(peer)
      const response = await api(peer, { revision, scope, command })
      assert.equal(response.ok, ok, label + ' ' + command.action)
      return (await response.json()).view
    }
    return { label, role, home, launch, stop, api, read, act, url: origin + '/#' + token, dir }
  }
  const oak = node('oak', 'a', start), elm = node('elm', 'a', start + 10)
  const north = node('north', 'b', start + 20), south = node('south', 'b', start + 30)
  const nodes = [oak, elm, north, south]
  t.after(async () => {
    await Promise.all(nodes.map(n => n.stop()))
    if (previous === undefined) delete process.env.PLANETARY_RUNTIME
    else process.env.PLANETARY_RUNTIME = previous
    rmSync(root, { force: true, recursive: true })
  })
  function enroll(a: typeof oak, b: typeof north, port: number) {
    const address = addressed ? '127.0.0.1' : undefined
    const protection = hardware && a === oak && b === north ? 'enclave' : 'software'
    a.home()
    const organizer = initialize('a', false, b.label, protection)
    b.home()
    const advisor = initialize('b', false, a.label, protection)
    pin('b', organizer.path, organizer.fingerprint, a.label, port, address)
    a.home()
    pin('a', advisor.path, advisor.fingerprint, b.label, port, address)
    const client = loadIdentity('a', b.label)!
    return { port, client, organizer, advisor }
  }
  const on = enroll(oak, north, start + 40), os = enroll(oak, south, start + 41)
  const en = enroll(elm, north, start + 42), es = enroll(elm, south, start + 43)
  await Promise.all(nodes.map(n => n.launch()))
  return { oak, elm, north, south, on, os, en, es, logs }
}
