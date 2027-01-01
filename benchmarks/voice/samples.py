"""Generate fictional speech on macOS, with no microphone or owner data."""
from pathlib import Path
import csv, subprocess, json, sys

here = Path(__file__).parent
transfer='--transfer' in sys.argv
rows = list(csv.reader((here/('transfer.tsv' if transfer else 'prompts.tsv')).read_text().splitlines(), delimiter='\t'))
voices = {'en':['Samantha','Daniel'], 'es':['Mónica','Paulina']}

if __name__ == '__main__':
    folder = Path('transfer' if transfer else 'samples')
    folder.mkdir(exist_ok=True)
    records = []
    for i, (kind, lang, name, text) in enumerate(rows):
        for v, voice in enumerate(voices[lang]):
            if kind=='teach' and v: continue
            path = folder / f'{i:02}-{v}.wav'
            subprocess.run(['say','-v',voice,'-r',str(165+20*v),'-o',str(path),'--data-format=LEI16@16000',text],check=True)
            assert path.stat().st_size>5000, path
            records.append(dict(path=str(path),voice=voice,lang=lang,kind=kind,name=name,text=text))
    Path('transfer.json' if transfer else 'inputs.json').write_text(json.dumps(records,ensure_ascii=False,indent=2))
