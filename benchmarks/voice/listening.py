"""Make a local, offline listening sheet. No recording, scripts, storage or network."""
from evaluate import results, stats, words, distance
from pathlib import Path
from html import escape
import json, base64, random
rng=random.Random(12)
cases=json.loads(Path('speech.json').read_text())
engines=['native','kokoro','pocketvoice','chatter']
labels=dict(native='Apple',kokoro='Kokoro',pocketvoice='Pocket TTS',chatter='Chatterbox Multilingual v2')
for engine in engines:
    m=results(engine)
    warm=[m[c['path']] for c in cases if c['kind']=='plain' and '-0.' not in c['path']]
    print(engine,'first ms',stats([c['first_ms'] for c in warm]),'total ms',stats([c['ms'] for c in warm]),
          'rtf',round(sum(c['ms'] for c in warm)/1000/sum(c['seconds'] for c in warm),3))
    long_transcripts=[]
    for judge in ['tiny','parakeet']:
        flagged=set()
        transcripts=results(judge+'-rendered')
        errors={'plain':0,'pronounce':0,'matched':0}
        counts=errors.copy()
        for c in cases:
            path='rendered/'+engine+'-'+c['path']
            actual=transcripts[path]['raw']
            ref=words(c['text'])
            if c['kind']=='plain' and len(words(actual)) > len(ref)+3:
                flagged.add(c['path'])
            for k in [c['kind']]+(['matched'] if c['kind']=='plain' and any(d['text']==c['text'] and d['kind']=='pronounce' for d in cases) else []):
                errors[k]+=distance(ref,words(actual))
                counts[k]+=len(ref)
        print(judge,errors,counts)
        long_transcripts.append(flagged)
    print('Both transcripts exceed reference by >3 words:', sorted(set.intersection(*long_transcripts)))
page="""<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Planetary · Voice comparison</title><style>
body{max-width:880px;margin:auto;background:#f8f8fb;color:#171923;font:17px/1.45 system-ui;padding:5vw}
header{color:#5541bd;letter-spacing:2px;font:bold 12px system-ui}h1{font-size:clamp(34px,6vw,56px);line-height:1.04;letter-spacing:-.05em}
section{padding:24px;background:white;border-radius:20px;margin:20px 0;border:1px solid #e6e5ec}
h2{font-size:21px;margin:0 0 16px}article{display:flex;align-items:center;margin:10px 0;gap:12px}
audio{max-width:100%;width:100%;height:44px}summary{cursor:pointer;color:#5541bd}small{color:#54586c}
</style><header>PLANETARY &nbsp; / &nbsp; LOCAL VOICE STUDY</header><h1>Which voice would you talk to?</h1>
<p>Four stock voices, played locally. Listen for rhythm, names and the difference between fifteen and fifty.
Pick your favourite before revealing the order. The order changes each time you move to a new sentence.</p>
<small>Fictional samples · No microphone, network or tracking · Your choice stays with you.</small>"""
for case in cases:
    if case['kind']=='pronounce': continue
    rng.shuffle(engines)
    page+='<section><h2>'+escape(case['text'])+'</h2>'
    for i,engine in enumerate(engines):
        def clip(path):
            data=base64.b64encode((Path(engine)/path).read_bytes()).decode()
            return f'<audio controls preload="none" aria-label="Voice {i+1}" src="data:audio/wav;base64,{data}"></audio>'
        page+='<article><b>'+chr(65+i)+'</b>'+clip(case['path'])+'</article>'
        for other in cases:
            if other['text']==case['text'] and other['kind']=='pronounce':
                page+='<details><summary>Try custom pronunciation</summary>'+clip(other['path'])+'</details>'
    page+='<details><summary>Reveal the voices</summary><p>'+' · '.join(chr(65+i)+' — '+labels[x] for i,x in enumerate(engines))+'</p></details></section>'
Path('Voice comparison.html').write_text(page)
