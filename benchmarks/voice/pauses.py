"""Exploratory wall-clock-free endpointing test. Audio advances 80 ms per push."""
from asr import tiny
from pathlib import Path
import numpy as np
import soundfile as sf
import json
from evaluate import stats

model=tiny(True)
rows=json.loads(Path('inputs.json').read_text())
for gap in [0,320,720]:
    # Exploratory grace periods following an observed premature endpoint.
    # Treat a 20 ms window above an RMS threshold as resumed speech.
    delays={g:[] for g in [0,240,480,800]}
    early=dict.fromkeys(delays,0)
    for row in rows:
        if row['kind']=='teach': continue
        audio,sr=sf.read(row['path'],dtype='float32')
        # Last above-threshold sample approximates speech end. Use the quietest
        # 20 ms region near the middle to insert a deliberate pause.
        last=np.flatnonzero(abs(audio)>0.01)[-1]+1
        mid=min(range(int(.35*last),int(.65*last),80),
                key=lambda i:np.sum(audio[i-160:i+160]**2))
        audio=np.concatenate((audio[:mid],np.zeros(gap*16,'f'),audio[mid:last],np.zeros(1600*16,'f')))
        _,info=model(audio,row['lang'],None)
        events=[ms for ms,p in info.get('eou',[]) if p>.5]
        end=last/16+gap
        for grace in delays:
            decisions=[]
            for ms in events:
                chunk=audio[ms*16:(ms+grace)*16]
                if not grace or not np.any(np.mean(chunk.reshape(-1,320)**2,axis=1)>0.01**2):
                    decisions.append(ms+grace)
            if any(ms<end for ms in decisions): early[grace]+=1
            final=[ms-end for ms in decisions if ms>=end]
            if final: delays[grace].append(float(final[0]))
    for grace, samples in delays.items():
        print('gap',gap,'grace',grace,'premature',early[grace],'missed',48-len(samples),'delay',stats(samples),flush=True)
