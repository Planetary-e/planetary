"""Replace Hub references with the pinned non-cloning model files at build time."""
from pathlib import Path
import re
for name in ("english", "spanish"):
    yaml = Path(f"packages/pocket_tts/config/{name}.yaml").read_text(encoding="utf-8")
    for key, suffix in (("weights_path", "safetensors"), ("weights_path_without_voice_cloning", "safetensors"),
                        ("tokenizer_path", "json")):
        yaml = re.sub(rf"(?m)^( *{key}: ).+$", rf"\g<1>pocket/{name}.{suffix}", yaml)
    assert "hf://" not in yaml
    Path(f"pocket/{name}.yaml").write_text(yaml, encoding="utf-8", newline="\n")
