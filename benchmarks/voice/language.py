"""Exploratory identification between two installed packs. Exclude mixed clips."""
from pathlib import Path
import ctypes as C
import gzip, json, time
from evaluate import stats
import soundfile as sf

lib=C.CDLL('./libtiny.dylib')
ptr,size,string=C.c_void_p,C.c_size_t,C.c_char_p
lib.tinylid_load.argtypes=[ptr,size]
lib.tinylid_load.restype=ptr
lib.tinylid_set_vad.argtypes=[ptr,ptr,size]
lib.tinylid_detect.argtypes=[ptr,ptr,size,string,string,size,ptr]
lib.tinylid_free.argtypes=[ptr]
lib.tinylid_free.restype=None
data=gzip.decompress(Path('tiny/models/tinylid.bin.gz').read_bytes())
model=lib.tinylid_load(data,len(data))
assert model
vad=Path('vad.onnx').read_bytes()
assert lib.tinylid_set_vad(model,vad,len(vad))>=0
for folder in [Path('.'),Path('noise')]:
    for cutoff in [16000,None]:
        correct=missing=0
        times=[]
        for row in json.loads(Path('inputs.json').read_text()):
            if row['kind'] in {'mixed','teach'}: continue
            x,rate=sf.read(folder/row['path'],dtype='float32')
            x=x[:cutoff]
            out=C.create_string_buffer(32)
            start=time.perf_counter()
            ok=lib.tinylid_detect(model,x.ctypes.data,len(x),b'en,es',out,32,None)
            times.append(1000*(time.perf_counter()-start))
            assert ok>=0
            missing+=int(ok==0)
            correct+=int(out.value.decode()==row['lang'])
        print(folder,cutoff,correct,len(times),missing,stats(times),flush=True)
lib.tinylid_free(model)
