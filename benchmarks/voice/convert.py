"""Prepare the same noisy clips for Apple's file path and speech samples for blind ASR."""
from pathlib import Path
import numpy as np
from scipy.signal import resample_poly
import soundfile as sf
from evaluate import results
import json

if __name__=='__main__':
    folder = Path('noise')
    (folder/'samples').mkdir(parents=True,exist_ok=True)
    records = Path('inputs.json').read_text()
    (folder/'inputs.json').write_text(records)
    for i, row in enumerate(json.loads(records)):
        x,rate=sf.read(row['path'],dtype='float32')
        if row['kind']!='teach':
            x+=np.random.default_rng(42+i).normal(0,np.sqrt(np.mean(x*x)/10),x.size).astype(np.float32)
        sf.write(folder/row['path'],x,rate,subtype='FLOAT')
    out=Path('rendered')
    out.mkdir(exist_ok=True)
    generated=[]
    for engine in ['native','kokoro','pocketvoice','chatter']:
        metrics=results(engine)
        for row in json.loads(Path('speech.json').read_text()):
            path=Path(engine)/row['path']
            if engine=='native':
                x=np.fromfile(str(path)+'.pcm',dtype=np.float32)
                rate=metrics[row['path']]['rate']
                sf.write(path,x,int(rate))
            x,rate=sf.read(path,dtype='float32')
            assert rate>0 and x.ndim==1 and np.isfinite(x).all()
            target=out/(engine+'-'+path.name)
            sf.write(target,resample_poly(x,16000,rate),16000)
            generated.append(dict(row,path=str(target),engine=engine))
    Path('rendered.json').write_text(json.dumps(generated,ensure_ascii=False))
