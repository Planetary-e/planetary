"""Private, disposable work directory only. Never copy clips or text to a report."""

import hashlib
import io
import json

import duckdb
import soundfile

db = duckdb.connect(config={"threads": 2})
rows = db.execute(
    "select language,cohort,silence_spans,audio.bytes from '*.parquet' order by cohort='general' desc,language,id"
)
seen = set()
with open("key.jsonl", "w") as key, open("tasks.tsv", "w") as tasks:
    while row := rows.fetchone():
        lang, group, spans, audio = row
        h = hashlib.sha256(audio).hexdigest()
        duplicate = h in seen
        seen.add(h)
        data, rate = soundfile.read(io.BytesIO(audio), dtype="float32")
        assert rate == 16000 and data.ndim == 1 and len(data) <= 90 * rate
        data.tofile(h + ".pcm")
        if not duplicate:
            print(h, lang, sep="\t", file=tasks)
        print(json.dumps([h, lang, group, len(data) / 16, spans]), file=key)
print(len(seen))
