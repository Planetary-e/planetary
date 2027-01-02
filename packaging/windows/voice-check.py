"""Release test using the installed workers, fictional speech and no microphone."""
from pathlib import Path
import base64
import json
import subprocess
import sys

home = Path(sys.argv[1]) / 'Speech'
sys.path.insert(0, str(home / 'packages'))
import numpy as np
from scipy.signal import resample_poly


def check(role, lang, requests):
    lines = ''.join(json.dumps(item) + '\n' for item in requests)
    result = subprocess.run([home / 'python/python.exe', '-I', '-B', '-X', 'utf8',
                             'speech.py', role, lang], cwd=home, stdout=subprocess.PIPE,
                            input=lines, encoding='utf8', timeout=240, check=True)
    ready, *outputs = map(json.loads, result.stdout.splitlines())
    assert ready == {'ready': True} and all('error' not in row for row in outputs)
    return outputs


for lang, phrase, word in [('en', 'The exhibition opens on Monday.', 'monday'),
                           ('es', 'La exposición empieza el lunes.', 'lunes')]:
    *chunks, done = check('speak', lang, [{'op': 'render', 'text': phrase}])
    assert done['done'] and chunks and all(c['rate'] == 24000 for c in chunks)
    speech = b''.join(base64.b64decode(c['audio']) for c in chunks)
    pcm = resample_poly(np.frombuffer(speech, '<f4'), 2, 3).astype('<f4')
    assert np.isfinite(pcm).all() and len(pcm) > 4000
    data = base64.b64encode(pcm).decode()
    frames = [{'op': 'activity' if i else 'beginActivity', 'captions': True,
               'pcm': base64.b64encode(pcm[i:i+4000]).decode()} for i in range(0, len(pcm), 4000)]
    *vad, heard, turn = check('listen', lang, frames + [
        {'op': 'final', 'pcm': data, 'captions': True}, {'op': 'turn', 'text': phrase, 'pcm': data}])
    assert vad[0]['frames'] and heard['original'] and word in heard['text'].casefold()
    assert all(0 <= turn[k] <= 1 for k in ('acoustic', 'semantic'))
    print(lang, 'speech round trip passed')
