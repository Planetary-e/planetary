import { execFileSync } from 'node:child_process'

// Transfer only the required source and dependency files. No shared volume,
// published ports, shell environment, project runtime or name resolution.
export function fixture(extra: string[] = []) {
  const archive = execFileSync('/usr/bin/tar', ['--format=ustar', '-cf', '-', 'package.json',
    ...['memory-key', 'identity', 'signer', 'tpm', 'runtime', 'policy', 'venue', 'connection', 'relevance',
      'peer-route', 'peer-tls', 'channel-proof'].map(name => 'src/' + name + '.ts'),
    'scripts/tpm.py', 'tests/simulator.ts', 'tests/interop-peer.ts', 'tests/tpm.local.ts',
    'tests/auth.integration.ts', 'tests/channel.integration.ts', ...extra],
  { maxBuffer: 12 * 1024 * 1024, env: { COPYFILE_DISABLE: '1' } })
  const unpack = 'mkdir /tmp/run && cd /tmp/run && head -c ' + archive.length + ' | tar -xf -\n'
  return { archive, unpack }
}

export const docker = ['--context', 'desktop-linux', 'run', '--pull=never', '--rm', '--network=none',
  '--read-only', '--tmpfs', '/tmp:rw,noexec,nosuid,nodev,size=96m', '--cap-drop=ALL',
  '--security-opt=no-new-privileges', '-i', 'planetary-local:tpm-esapi', '-ec']

// Reuse the installed JS-only SMTP dependencies in the isolated Linux
// filesystem. No package installation, personal profile or host mount.
export function serverFixture(extra: string[] = []) {
  return fixture([
    'src/qwen.ts', 'src/windows-loopback.ts', 'src/windows-private.ts', 'src/reason.ts',
    ...['memory', 'understanding', 'personal-reasoning', 'server', 'workspace', 'storage', 'mailbox', 'mail', 'agent', 'workflow', 'transport'].map(name => 'src/' + name + '.ts'),
    ...['owner', 'link', 'preload'].map(name => 'tests/visit-' + name + '.ts'),
    ...['nodemailer', 'postal-mime', 'smtp-server'].flatMap(name => [
      'node_modules/' + name + '/package.json', 'node_modules/' + name + '/dist'
    ]),
    'node_modules/punycode.js/package.json', 'node_modules/punycode.js/punycode.js', ...extra
  ])
}
