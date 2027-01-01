"""One engine per process. Speech files, weights and output live outside the repository."""
import ctypes as C
import sys, json, time, resource
from pathlib import Path
import numpy as np
import soundfile as sf

clock = time.perf_counter

def bind(lib, name, result, *args):
    f = getattr(lib, 'tinyasr_'+name)
    f.restype, f.argtypes = result, args
    return f

def tiny(stream):
    lib = C.CDLL('./libtiny.dylib')
    ptr, string, size, number = C.c_void_p, C.c_char_p, C.c_size_t, C.c_uint32
    err = C.create_string_buffer(512)
    load = bind(lib, 'load_file', ptr, string,string,string,size)
    assert lib.tinyasr_version() >= 10
    models = {}
    for lang, name in [('en',b'en-ru.tzf'),('es',b'en-es.tzf')]:
        models[lang] = load(name,b'vad.onnx',err,512)
        if not models[lang]: raise RuntimeError(err.value)
        bind(lib,'set_threads',None,ptr,number)(models[lang],4)
    prefix = 'session_' if stream else 'file_'
    create = bind(lib,prefix+'new',ptr,ptr,string,*([ptr,number,number] if stream else [number]),string,size)
    context = bind(lib,prefix+'set_context',None,ptr,string,string,string,C.c_float)
    push = bind(lib,prefix+'push',string if stream else None,ptr,ptr,size)
    finish = bind(lib,prefix+'finish',string if stream else None,ptr)
    read = bind(lib,'file_next',string,ptr)
    free = bind(lib,prefix+'free',None,ptr)
    def recognize(audio,lang,hint):
        session = create(models[lang],lang.encode(),*([None,4,0] if stream else [4]),err,512)
        if not session: raise RuntimeError(err.value)
        words, info = [], {}
        def handle(chunk):
            for event in json.loads(chunk):
                if not stream: words.append(event)
                elif event['type']=='commit': words.extend(event['words'])
                elif event['type']=='replace': words[:] = event['words']
                elif event['type']=='eou' and not finishing:
                    info.setdefault('eou',[]).append([round(end/16),round(event['p'],4)])
                elif event['type']=='partial' and (event['open'] or event['tail']):
                    info.setdefault('first_partial_audio_ms', round(end/16))
        try:
            if hint: context(session,hint.encode(),None,None,0)
            if stream:
                finishing=False
                for start in range(0,len(audio),1280):
                    end = min(start+1280,len(audio))
                    handle(push(session,audio[start:].ctypes.data,end-start))
                t = clock()
                finishing=True
                handle(finish(session))
                info['flush_ms'] = (clock()-t)*1000
            else:
                push(session,audio.ctypes.data,len(audio))
                finish(session)
                while part := read(session): handle(part)
        finally:
            free(session)
        return ''.join(('' if w.get('join') else ' ')+w['text'] for w in words).strip(),info
    return recognize

def load(engine):
    if engine=='parakeet':
        import onnx_asr, onnxruntime as rt
        opts=rt.SessionOptions()
        opts.intra_op_num_threads=4
        model=onnx_asr.load_model('nemo-parakeet-tdt-0.6b-v3','para',quantization='int8',
                                  providers=['CPUExecutionProvider'],sess_options=opts)
        return lambda audio,lang,hint:(model.recognize(audio,sample_rate=16000),{})
    if engine in ['whisper','metal']:
        from pywhispercpp.model import Model
        model=Model('./whisper.bin',n_threads=4,print_progress=False,print_realtime=False,
                    print_timestamps=False,no_context=True, context_params={'use_gpu':engine=='metal'})
        return lambda audio,lang,hint:(' '.join(s.text.strip() for s in
            model.transcribe(audio,language=lang,initial_prompt=hint or "")),{})
    assert engine in ['tiny','stream']
    return tiny(engine=='stream')

if __name__=='__main__':
    engine = sys.argv[1]
    t = clock()
    model = load(engine)
    print('load_ms',round((clock()-t)*1000),file=sys.stderr)
    corpus = json.loads(Path(sys.argv[2] if len(sys.argv)>2 else 'inputs.json').read_text())
    # No evaluation labels or sentences reach the decoder.
    terms = list(dict.fromkeys(r['name'] for r in corpus if r['kind']=='teach'))
    for i, row in enumerate(corpus):
        if '--bias' in sys.argv and row['kind']=='teach': continue
        x, rate = sf.read(row['path'],dtype='float32')
        assert x.ndim==1 and rate==16000 and x.flags.c_contiguous
        if '--noise' in sys.argv and row['kind']!='teach':
            x += np.random.default_rng(42+i).normal(0,np.sqrt(np.mean(x*x)/10),x.size).astype(np.float32)
        start=clock()
        raw,info=model(x,row['lang'],', '.join(terms) if '--bias' in sys.argv else None)
        print(json.dumps(dict(path=row['path'],raw=raw,ms=(clock()-start)*1000,**info)),flush=True)
    print('peak_bytes',resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,file=sys.stderr)
