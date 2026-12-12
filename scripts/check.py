"""Check project documentation and synthetic fixtures without network access."""
import json
import re
from pathlib import Path

root = Path(__file__).resolve().parents[1]
errors = []
docs = list(root.glob("*.md")) + list((root / "docs").rglob("*.md")) + [root / "benchmarks/README.md"]
for path in docs:
    body = path.read_text(encoding="utf-8")
    if not body.startswith("# "):
        errors.append(f"Missing heading in {path.name}")
    for link in re.findall(r'\]\(([^)]+)\)', body):
        if link.startswith(("https://", "#")):
            continue
        target = (path.parent / link.split("#")[0]).resolve()
        if not target.is_relative_to(root) or not target.is_file():
            errors.append(f"{path.name}: broken link {link}")
cases = json.loads((root / "benchmarks/fixtures/cases.json").read_text())
if len({c["id"] for c in cases}) != len(cases) or len(cases) < 4:
    errors.append("Missing or repeated cases")
for case in cases:
    if case["private_marker"] in case["report"] or case["attempts"] < 1:
        errors.append(f"Invalid fixture {case['id']}")
    status = "denied" if not case["grant"] else "expired" if case["now"] >= case["expires"] else "delivered"
    if case["expected"] != {"status": status, "executions": int(status == "delivered")}:
        errors.append(f"Inconsistent expectation {case['id']}")
if errors:
    raise SystemExit("\n".join(errors))
print(f"OK: {len(docs)} Markdown documents, local links and {len(cases)} synthetic fixtures")
