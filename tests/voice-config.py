"""Exercise the release transform without real weights or a UTF-8 default."""
from pathlib import Path
import subprocess
import sys
import tempfile

script = Path(__file__).resolve().parents[1] / "macos/voice-config.py"
with tempfile.TemporaryDirectory() as work:
    root = Path(work)
    config = root / "packages/pocket_tts/config"
    config.mkdir(parents=True)
    (root / "pocket").mkdir()
    # The closing quotation mark contains byte 0x9d, undefined in cp1252.
    title = '# “Exposición”\n'
    for name in ("english", "spanish"):
        (config / f"{name}.yaml").write_bytes(
            (title + "weights_path: hf://test\r\n  tokenizer_path: hf://test\r\n").encode("utf-8"))
    subprocess.run([sys.executable, "-I", "-B", "-X", "utf8=0", "-X", "warn_default_encoding",
                    "-W", "error::EncodingWarning", script], cwd=root, check=True)
    for name in ("english", "spanish"):
        result = (root / f"pocket/{name}.yaml").read_text(encoding="utf-8")
        assert result == title + (f"weights_path: pocket/{name}.safetensors\n"
                                  f"  tokenizer_path: pocket/{name}.json\n")
