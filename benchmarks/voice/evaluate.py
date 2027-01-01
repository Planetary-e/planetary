import json, unicodedata, re, statistics, math
from pathlib import Path
from vocabulary import correction, suggest
import soundfile as sf

def words(s):
    folded = ''.join(c for c in unicodedata.normalize('NFD',s.lower()) if not unicodedata.combining(c))
    return re.findall('[a-z0-9]+',folded)

def distance(a,b):
    prev=list(range(len(b)+1))
    for i,x in enumerate(a,1):
        curr=[i]
        for j,y in enumerate(b,1):
            curr.append(min(prev[j]+1,curr[-1]+1,prev[j-1]+(x!=y)))
        prev=curr
    return prev[-1]

def stats(xs):
    return [round(statistics.median(xs),1),round(sorted(xs)[math.ceil(.95*len(xs))-1],1)] if xs else []

def results(key):
    rows = [json.loads(s) for s in Path(key+'.jsonl').read_text().splitlines()]
    assert len({r['path'] for r in rows})==len(rows)
    return {r['path']:r for r in rows}

def score(cases, values):
    edits=total=hits=terms=0
    for case in cases:
        out=values[case['path']]['raw']
        edits+=distance(words(case['text']),words(out))
        total+=len(words(case['text']))
        if case['name']!='-':
            terms+=1
            hits+=int(bool(re.search(r'(?<!\w)'+re.escape(case['name'])+r'(?!\w)',out)))
    return dict(wer=round(100*edits/total,2),edits=edits,words=total,names=hits,terms=terms)

def measure(engine, records, noisy):
    baseline=results(engine)
    key=engine+('-noise' if noisy else '')
    observed=results(key)
    approved=[]
    cases=[]
    for r in records:
        if engine=='apple' and r['lang']!='en': continue
        if r['kind']=='teach':
            edit=correction('demo',r['lang'],baseline[r['path']]['raw'],r['text'],r['name'],r['path'])
            if edit: approved.append(edit)
        else: cases.append(r)
    lex={r['path']:dict(raw=suggest(observed[r['path']]['raw'],'demo',r['lang'],approved)) for r in cases}
    # Exploratory ablation after the first pilot. Separate spelling from capitalization.
    lexical_only=[e for e in approved if e.heard.casefold()!=e.written.casefold()]
    spelling={r['path']:dict(raw=suggest(observed[r['path']]['raw'],'demo',r['lang'],lexical_only)) for r in cases}
    outputs={'raw':observed,'corrected':lex,'spelling':spelling}
    if engine in ['tiny','stream']: outputs['bias']=results(key+'-bias')
    latencies=[observed[r['path']]['ms'] for r in cases]
    report=dict(count=len(cases),aliases=len(approved),ms=stats(latencies),
                rtf=round(sum(latencies)/1000/sum(sf.info(r['path']).duration for r in cases),4))
    if engine=='stream':
        for name in ['flush_ms','first_partial_audio_ms']:
            items=[observed[r['path']][name] for r in cases if name in observed[r['path']]]
            report[name]=stats(items)
            report[name+'_n']=len(items)
    def group(group): return [r for r in cases if r['kind']==group]
    for mode, out in outputs.items():
        overall=score(cases,out)
        for label in ['en','es','mixed','numbers','repair','control']:
            subset=group(label) if label not in ['es','en'] else [r for r in cases if r['lang']==label]
            if subset: overall[label]=score(subset,out)
        overall['number_pairs']=sum(bool(re.search(r'\b(15|fifteen|quince)\b.*\b(50|fifty|cincuenta)\b',
                out[r['path']]['raw'],re.I)) for r in group('numbers'))
        overall['changed_control']=sum(out[r['path']]['raw']!=observed[r['path']]['raw'] for r in group('control'))
        overall['degraded_control']=sum(score([r],out)['edits']>score([r],observed)['edits'] for r in group('control'))
        overall['changed']=sum(out[r['path']]['raw']!=observed[r['path']]['raw'] for r in cases)
        report[mode]=overall
    return report

if __name__=='__main__':
    records=json.loads(Path('inputs.json').read_text())
    for engine in ['apple','tiny','stream','parakeet','whisper','metal']:
        for noisy in [False,True]:
            key=engine+('-noise' if noisy else '')
            if not Path(key+'.jsonl').exists(): continue
            if len(results(key)) < (30 if engine=='apple' else 56): continue
            r=measure(engine,records,noisy)
            print(key,r['ms'],r['rtf'],r.get('flush_ms'),r.get('first_partial_audio_ms'),
                  [(mode,r[mode]['wer'],r[mode]['names'],r[mode]['changed_control'],r[mode]['degraded_control'])
                   for mode in ('raw','corrected','spelling','bias') if mode in r])
            Path(key+'.metrics.json').write_text(json.dumps(r,indent=2))
