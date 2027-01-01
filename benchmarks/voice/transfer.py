import json
from pathlib import Path
from vocabulary import correction, suggest, contextual
from evaluate import results, score

for engine in ['tiny','stream','parakeet']:
    teacher=results(engine)
    observed=results(engine+'-transfer')
    approved=[]
    for row in json.loads(Path('inputs.json').read_text()):
        if row['kind']=='teach':
            edit=correction('demo',row['lang'],teacher[row['path']]['raw'],row['text'],row['name'],row['path'])
            if edit: approved.append(edit)
    cases=json.loads(Path('transfer.json').read_text())
    controls=[c for c in cases if c['kind']=='control']
    for name,method in [('raw',None),('literal',suggest),('scoped',contextual)]:
        out={}
        for case in cases:
            path=case['path']
            raw=observed[path]['raw']
            if method:
                assert method(raw,'other',case['lang'],approved)==raw
                assert method(raw,'demo',case['lang'],[])==raw
            out[path]=dict(raw=method(raw,'demo',case['lang'],approved) if method else raw)
        modified=[c['path'] for c in controls if out[c['path']]['raw']!=observed[c['path']]['raw']]
        print(engine,name,score(cases,out),len(modified),modified)
