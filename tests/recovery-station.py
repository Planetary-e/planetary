"""Only inside an offline disposable Linux test container."""
from pathlib import Path
import json
import os
import runpy
import shutil
import signal
import subprocess
import sys
import time
from tpm2_pytss import ESAPI

if not Path('/.dockerenv').exists() or Path('/dev/tpmrm0').exists() or Path('/dev/tpm0').exists():
    sys.exit(1)
os.umask(0o077)
station = runpy.run_path('/app/scripts/recovery-station.py')
base = Path('/tmp/station')
root = base / 'records'
root.mkdir(parents=True)
nv = Path('/tmp/nv')
nv.mkdir()


def start():
    for name in ('tpm', 'tpm.ctrl'):
        (nv / name).unlink(missing_ok=True)
    child = subprocess.Popen(['/usr/bin/swtpm', 'socket', '--tpm2', '--tpmstate', 'dir=/tmp/nv',
                              '--ctrl', 'type=unixio,path=/tmp/nv/tpm.ctrl', '--server', 'type=unixio,path=/tmp/nv/tpm',
                              '--flags', 'not-need-init,startup-clear'], stdin=subprocess.DEVNULL,
                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(100):
        if (nv / 'tpm').exists():
            return child
        time.sleep(.02)
    raise RuntimeError('No simulator socket')


def device():
    return ESAPI('swtpm:path=/tmp/nv/tpm')


chip = start()
with device() as tpm:
    station['provision'](tpm, root)
pid = os.fork()
if pid == 0:
    station['serve'](root, device)
    sys.exit(0)
address = base / 'records.sock'
for _ in range(100):
    if address.exists():
        break
    time.sleep(.02)
assert address.exists()
print('ready', flush=True)
fault = None
try:
    for line in sys.stdin.buffer:
        op = line.strip()
        if op in (b'drop-update', b'lose-consume', b'lose-revoke', b'lose-update', b'offline', b'online'):
            fault = None if op == b'online' else op.decode()
        elif op == b'restart':
            chip.terminate()
            chip.wait(timeout=5)
            chip = start()
            with device() as tpm:
                station['current'](tpm, root)
        elif op == b'substitute':
            (previous,) = (f for f in root.iterdir() if len(f.name) == 64)
            (latest,) = (f for f in (base / 'current').iterdir() if len(f.name) == 64)
            assert previous.name != latest.name
            previous.rename(root / latest.name)
        elif op == b'snapshot':
            shutil.copytree(root, base / 'snapshot')
        elif op == b'rollback':
            root.rename(base / 'current')
            (base / 'snapshot').rename(root)
        elif op == b'resume':
            root.rename(base / 'discarded')
            (base / 'current').rename(root)
            shutil.rmtree(base / 'discarded')
        else:
            method = json.loads(op)['op']
            if fault == 'offline' or fault == 'drop-' + method:
                fault = 'offline'
                reply = b'{}'
            else:
                reply = station['exchange'](address, op)
                if fault == 'lose-' + method:
                    assert json.loads(reply)['ok']
                    fault = 'offline'
                    reply = b'{}'
            sys.stdout.buffer.write(reply + b'\n')
            sys.stdout.buffer.flush()
            continue
        print('{}', flush=True)
finally:
    os.kill(pid, signal.SIGTERM)
    os.waitpid(pid, 0)
    chip.terminate()
    chip.wait(timeout=5)
