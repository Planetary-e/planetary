"""Disposable Mac Secure Enclave + isolated Linux swtpm rehearsal."""
import os
from pathlib import Path
import socketserver
import subprocess
import sys
import tempfile
import threading

if sys.platform != 'darwin':
    sys.exit('This hardware rehearsal needs the Mac Secure Enclave.')
os.umask(0o077)
image = ['docker', '--host', 'unix:///var/run/docker.sock', 'run', '--rm', '--pull=never',
         '--network', 'none', '--read-only', '--cap-drop=ALL', '--security-opt=no-new-privileges',
         '--tmpfs', '/tmp:rw,noexec,nosuid,size=64m', '-i']
replacement = image.copy()
for file in ('src', 'node_modules', 'benchmarks', 'package.json', 'scripts/recovery-station.py', 'tests/recovery-replacement.mjs'):
    replacement.extend(['-v', f'{Path(file).resolve()}:/app/{file}:ro'])
replacement += ['-w', '/app', 'planetary-local:tpm-esapi', '-c', 'exec node tests/recovery-replacement.mjs']
for file in ('scripts/tpm.py', 'scripts/recovery-station.py', 'tests/recovery-station.py'):
    image.extend(['-v', f'{Path(file).resolve()}:/app/{file}:ro'])
image += ['planetary-local:tpm-esapi', '-c', 'exec python3 -I -B /app/tests/recovery-station.py']


class Bridge(socketserver.StreamRequestHandler):
    def handle(self):
        data = self.rfile.readline(1048576)
        assert data.endswith(b'\n')
        bridge.stdin.write(data)
        bridge.stdin.flush()
        self.wfile.write(bridge.stdout.readline(1048576))


with tempfile.TemporaryDirectory(dir='/private/tmp', prefix='planetary-test-') as root:
    with subprocess.Popen(image, stdin=subprocess.PIPE, stdout=subprocess.PIPE) as bridge:
        assert bridge.stdout.readline() == b'ready\n'
        endpoint = root + '/recovery.sock'
        env = dict(PATH=os.environ['PATH'], PLANETARY_TEST_STATION=endpoint, TMPDIR=root, HOME=root)
        if 'CHROMIUM_PATH' in os.environ:
            env['CHROMIUM_PATH'] = os.environ['CHROMIUM_PATH']
        with socketserver.UnixStreamServer(endpoint, Bridge) as server:
            threading.Thread(target=server.serve_forever, daemon=True).start()
            try:
                result = subprocess.run(['node', '--experimental-transform-types', '--test', '--test-concurrency=1',
                                         'tests/recovery-loss.local.ts', 'tests/owner-recovery.e2e.ts'], env=env)
            finally:
                server.shutdown()
        if result.returncode == 0:
            with subprocess.Popen(replacement, stdin=subprocess.PIPE, stdout=subprocess.PIPE) as target:
                packet = Path(root) / 'transfer'
                target.stdin.write(packet.read_bytes() + b'\n')
                target.stdin.flush()
                packet.unlink()
                for request in target.stdout:
                    bridge.stdin.write(request)
                    bridge.stdin.flush()
                    target.stdin.write(bridge.stdout.readline(1048576))
                    target.stdin.flush()
                assert target.wait(timeout=10) == 0
                print('Independent Linux restore passed with a clean store, no original key and zero inference.')
        bridge.stdin.close()
        if bridge.wait(timeout=10) != 0:
            sys.exit(1)
        sys.exit(result.returncode)
