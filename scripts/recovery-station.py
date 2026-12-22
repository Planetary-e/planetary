"""One owner, one active backup. No network listener or automatic TPM provisioning."""
import hashlib
import hmac
import json
import os
from pathlib import Path
import runpy
import socket
import stat
import sys

LIMIT = 1024 * 1024
INDEX = 0x015001A7
DOMAIN = b'planetary/recovery-station/v1'


def check(ok):
    if not ok:
        raise ValueError()


def digest(value):
    return hashlib.sha256(value).digest()


def encode(obj):
    return json.dumps(obj, separators=(',', ':'), sort_keys=True).encode()


def private(path):
    entry = path.lstat()
    check(path.is_absolute() and path.resolve() == path and stat.S_ISDIR(entry.st_mode)
          and entry.st_uid == os.getuid() and entry.st_mode & 0o077 == 0)


def exchange(path, request):
    private(path.parent)
    entry = path.lstat()
    check(stat.S_ISSOCK(entry.st_mode) and entry.st_uid == os.getuid())
    with socket.socket(socket.AF_UNIX) as sock:
        sock.settimeout(8)
        sock.connect(str(path))
        sock.sendall(request + b'\n')
        return receive(sock)


def receive(sock):
    with sock.makefile('rb') as stream:
        result = stream.readline(LIMIT + 1)
        check(result.endswith(b'\n') and len(result) <= LIMIT)
        return result[:-1]


def station_location(root):
    private(root)
    private(root.parent)
    repo = Path(__file__).resolve().parents[1]
    for path in (repo, repo.parent / 'resonance'):
        check(root != path and path not in root.parents)


def provision(tpm, root):
    # Only an explicit administrator command can define this dedicated
    # index. Never remove, change or adopt a pre-existing index.
    from tpm2_pytss import TPM2B_NV_PUBLIC, TPMS_NV_PUBLIC, TPM2_ALG, TPMA_NV, TPM2_NT
    station_location(root)
    check(not any(root.iterdir()))
    attributes = TPMA_NV.AUTHREAD | TPMA_NV.AUTHWRITE | TPMA_NV.NO_DA | (int(TPM2_NT.EXTEND) << 4)
    cfg = TPM2B_NV_PUBLIC(nvPublic=TPMS_NV_PUBLIC(nvIndex=INDEX, nameAlg=TPM2_ALG.SHA256,
                                                    attributes=attributes, dataSize=32))
    key = os.urandom(32)
    store(root, 'auth', seal(tpm, key))
    nv = tpm.nv_define_space(key, cfg)
    tpm.tr_set_auth(nv, key)
    advance(tpm, root, nv, bytes(32), {}, None)


def seal(tpm, key):
    return runpy.run_path(str(Path(__file__).with_name('tpm.py')))['transform'](tpm, b'\x01' + key)


def unseal(tpm, blob):
    return runpy.run_path(str(Path(__file__).with_name('tpm.py')))['transform'](tpm, b'\x02' + blob)


def store(root, name, data):
    tmp = root / (name + '-' + os.urandom(16).hex())
    with tmp.open('xb') as f:
        f.write(data)
        f.flush()
        os.fsync(f.fileno())
    tmp.replace(root / name)
    sync(root)


def sync(root):
    fd = os.open(root, os.O_DIRECTORY)
    try:
        os.fsync(fd)
    finally:
        os.close(fd)


def advance(tpm, root, nv, prior, record, old):
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    key, nonce = os.urandom(32), os.urandom(12)
    capsule = encode(dict(key=seal(tpm, key).hex(), nonce=nonce.hex(),
                          data=AESGCM(key).encrypt(nonce, encode(record), DOMAIN + prior).hex()))
    step = digest(DOMAIN + capsule)
    head = digest(prior + step)
    # Stage and fsync before the irreversible operation. Only the TPM can
    # select the live record after an interruption between these writes.
    store(root, head.hex(), prior + capsule)
    tpm.nv_extend(nv, step)
    check(bytes(tpm.nv_read(nv, 32)) == head)
    if old:
        old.unlink()
        sync(root)


def current(tpm, root):
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    from tpm2_pytss import TPM2_ALG, TPM2_NT
    nv = tpm.tr_from_tpmpublic(INDEX)
    info = tpm.nv_read_public(nv)[0].nvPublic
    check(info.dataSize == 32 and info.nameAlg == TPM2_ALG.SHA256 and
          (int(info.attributes) >> 4) & 15 == int(TPM2_NT.EXTEND))
    tpm.tr_set_auth(nv, unseal(tpm, (root / 'auth').read_bytes()))
    head = bytes(tpm.nv_read(nv, 32))
    path = root / head.hex()
    data = path.read_bytes()
    prior, capsule = data[:32], data[32:]
    check(digest(prior + digest(DOMAIN + capsule)) == head)
    box = json.loads(capsule)
    key = unseal(tpm, bytes.fromhex(box['key']))
    plain = AESGCM(key).decrypt(bytes.fromhex(box['nonce']), bytes.fromhex(box['data']), DOMAIN + prior)
    return nv, head, path, json.loads(plain)


def fingerprint(value):
    check(len(bytes.fromhex(value)) == 32 and len(value) == 64)
    return digest(value.encode()).hex()


def handle(tpm, root, request):
    import fcntl
    private(root)
    with (root / 'lock').open('ab') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        nv, head, path, row = current(tpm, root)
        q = json.loads(request)
        op = q['op']
        station = digest((root / 'auth').read_bytes()).hex()
        if op == 'status':
            return encode(dict(ok=True, station=station, epoch=head.hex()))
        if op == 'resolve':
            check(q['station'] == station)
            if q['epoch'] == head.hex():
                # Fence any delayed original request before reporting failure.
                advance(tpm, root, nv, head, row, path)
            return encode(dict(ok=True, committed=row.get('receipt') == q['receipt']))
        if op not in ('read', 'check'):
            check(q['epoch'] == head.hex() and q['station'] == station)
            fingerprint(q['receipt'])
        if op == 'issue':
            check('ticket' not in row)
            fingerprint(q['secret'])
            fingerprint(q['reader'])
            row = dict(writer=fingerprint(q['proof']), reader=q['reader'], secret=q['secret'], ticket=q['ticket'])
        else:
            check(row)
            field = 'reader' if op in ('read', 'consume') else 'writer'
            check(hmac.compare_digest(row[field], fingerprint(q['proof'])))
            if op == 'read':
                return encode(dict(ok=True, ticket=row['ticket'], secret=row['secret']))
            check(digest(row['ticket'].encode()).hex() == q['expected'])
            if op == 'check':
                return encode(dict(ok=True))
            if op == 'update':
                row['ticket'] = q['ticket']
            else:
                check(op in ('consume', 'revoke'))
                row = {}
        if row:
            check(isinstance(row['ticket'], str) and len(row['ticket']) <= LIMIT // 2)
        row['receipt'] = q['receipt']
        advance(tpm, root, nv, head, row, path)
        return encode(dict(ok=True))


def serve(root, device):
    station_location(root)
    path = root.with_name(root.name + '.sock')
    with socket.socket(socket.AF_UNIX) as server:
        server.bind(str(path))
        try:
            server.listen(4)
            while True:
                conn, _ = server.accept()
                with conn:
                    conn.settimeout(8)
                    try:
                        request = receive(conn)
                        with device() as tpm:
                            reply = handle(tpm, root, request)
                    except Exception:
                        reply = b'{}'
                    try:
                        conn.sendall(reply + b'\n')
                    except OSError:
                        pass
        finally:
            path.unlink(missing_ok=True)


if __name__ == '__main__':
    os.umask(0o077)
    try:
        _, command, location = sys.argv
        directory = Path(location)
        if command == 'client':
            payload = sys.stdin.buffer.read(LIMIT + 1)
            check(len(payload) <= LIMIT)
            sys.stdout.buffer.write(exchange(directory, payload))
        else:
            from tpm2_pytss import ESAPI
            def hardware():
                return ESAPI('device:/dev/tpmrm0')
            if command == 'serve':
                serve(directory, hardware)
            elif command == 'initialize-015001a7':
                with hardware() as device:
                    provision(device, directory)
            else:
                raise ValueError()
    except Exception:
        sys.exit('Recovery station unavailable or refused this request.')
