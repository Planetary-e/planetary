"""TinyASR streaming captions. Loaded only inside the private Windows listener."""
import ctypes as c
import json
from pathlib import Path


class Captions:
    def __init__(self, language):
        home = Path.cwd().parent / "Voice"
        self.lang = language.encode()
        self.session = None
        self.lib = c.CDLL(str(home / 'tinyasr.dll'))
        def bind(name, result, *args):
            method = getattr(self.lib, 'tinyasr_' + name)
            method.argtypes, method.restype = args, result
            return method
        ptr, string, size = c.c_void_p, c.c_char_p, c.c_size_t
        load = bind('load_file', ptr, string, string, ptr, size)
        threads = bind('set_threads', None, ptr, c.c_uint32)
        self.create = bind('session_new', ptr, ptr, string, ptr, c.c_uint32, c.c_int, ptr, size)
        self.release = bind('session_free', None, ptr)
        self.push = bind('session_push', string, ptr, ptr, size)
        self.finish = bind('session_finish', string, ptr)
        name = "en-es.tzf" if language == "es" else "en-ru.tzf"
        self.error = c.create_string_buffer(512)
        self.model = load(str(home / name).encode(), str(home / 'vad.onnx').encode(), self.error, 512)
        if not self.model:
            raise ValueError()
        threads(self.model, 4)

    def decode(self, pcm, start=False):
        if start:
            if self.session:
                self.release(self.session)
            self.committed = self.partial = ""
            self.session = self.create(self.model, self.lang, None, 4, 0, self.error, 512)
        if not self.session:
            raise ValueError()
        events = self.finish(self.session) if pcm is None else self.push(self.session, pcm.ctypes.data, len(pcm))
        for event in json.loads(events):
            def words(key):
                return ''.join(('' if w.get('join') else ' ') + w['text'] for w in event.get(key, []))
            if event['type'] == 'commit':
                self.committed += words('words')
                self.partial = ''
            if event['type'] == 'replace':
                self.committed = words('words')
                self.partial = ''
            if event['type'] == 'partial':
                self.partial = words('open') + words('tail')
        if pcm is None:
            self.release(self.session)
            self.session = None
            self.partial = ''
        return (self.committed + self.partial).strip()
