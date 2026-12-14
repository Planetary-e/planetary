// Test-only adapter for a network-isolated Linux container. No simulator
// transport, executable path or runtime switch is exposed by the product.
import childProcess, { spawn as launch, type ChildProcess } from 'node:child_process'
import { setTimeout as wait } from 'node:timers/promises'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { repo } from '../src/runtime.ts'

export async function simulator() {
  if (!existsSync('/.dockerenv') || existsSync('/dev/tpmrm0')) throw Error('Use an isolated test container.')
  const root = mkdtempSync(join(tmpdir(), 'swtpm-'))
  const children: ChildProcess[] = []
  function stop() {
    for (const child of children) if (child.exitCode === null && !child.killed) child.kill()
    rmSync(root, { force: true, recursive: true })
  }
  process.once('exit', stop)
  for (const name of ['one', 'two']) {
    const dir = join(root, name)
    mkdirSync(dir, { mode: 0o700 })
    const child = launch('/usr/bin/swtpm', ['socket', '--tpm2', '--tpmstate', 'dir=' + dir,
      '--ctrl', 'type=unixio,path=' + dir + '/tpm.ctrl', '--server', 'type=unixio,path=' + dir + '/tpm',
      '--flags', 'not-need-init,startup-clear'], { stdio: 'ignore' })
    children.push(child)
    child.unref()
    for (let tries = 0; !existsSync(dir + '/tpm'); tries++) {
      if (tries > 100 || child.exitCode !== null) throw Error('Could not start disposable simulator.')
      await wait(10)
    }
  }
  const adapter = attachSimulator(root)
  return {
    ...adapter, root,
    restore() {
      adapter.restore()
      process.off('exit', stop)
      stop()
    }
  }
}

// Restarted test nodes reconnect to the same disposable device.
export function attachSimulator(root: string) {
  if (!existsSync('/.dockerenv') || existsSync('/dev/tpmrm0')) throw Error('Use an isolated test container.')
  let selected = 'one'
  let calls = 0
  const spawn = childProcess.spawnSync
  const wrapper = `
import sys, runpy
module = runpy.run_path(sys.argv[1])
with module["ESAPI"]("swtpm:path=" + sys.argv[2]) as tpm:
    sys.stdout.buffer.write(module["transform"](tpm, sys.stdin.buffer.read(4097)))
`
  const helper = join(repo, 'scripts/tpm.py')
  childProcess.spawnSync = ((command: string, args: string[], options: object) => {
    if (command === '/usr/bin/python3' && args[2] === helper) {
      calls++
      return spawn(command, ['-I', '-B', '-c', wrapper, helper, join(root, selected, 'tpm')], options)
    }
    return spawn(command, args, options)
  }) as typeof spawn
  return {
    select(name: 'one' | 'two') { selected = name },
    calls() { return calls },
    restore() { childProcess.spawnSync = spawn }
  }
}
