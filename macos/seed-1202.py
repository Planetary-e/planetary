"""Optional rehearsal using a specific previous archive and an unused test profile."""
from hashlib import sha256
from http.client import HTTPConnection
from pathlib import Path
from subprocess import DEVNULL, PIPE, Popen, run
from tempfile import TemporaryDirectory
import json
import re
import select
import sys


def seed():
    archive = Path("macos/dist/Planetary-0.12.0-public.zip").read_bytes()
    if sha256(archive).hexdigest() != "8e6c45e2bfc356b62a74be19a9baeefab9759b5c2aeb7d378c50bc1df72db9f5":
        raise RuntimeError("Unknown previous build")
    profile = Path(sys.argv[1]).resolve()
    profile.mkdir(mode=0o700, exist_ok=False)
    with TemporaryDirectory() as scratch:
        file = Path(scratch) / "prior.zip"
        file.write_bytes(archive)
        run(["/usr/bin/ditto", "-x", "-k", file, scratch], check=True)
        app = Path(scratch) / "Planetary Public 0.12.0.noindex/Planetary.app"
        run(["/usr/bin/codesign", "--verify", "--deep", "--strict", app], check=True)
        # Reproduce the Mac wrapper's actual FIFO pipes. Node spawn creates
        # socket pairs instead, which this service correctly refuses.
        with Popen([app / "Contents/Helpers/node", "--experimental-transform-types",
                    "macos/owner.mjs", "--personal", "--daily"],
                   cwd=app / "Contents/Resources/local", stdin=PIPE, stdout=PIPE, stderr=DEVNULL,
                   env={"HOME": scratch, "TMPDIR": scratch, "PLANETARY_RUNTIME": str(profile)}) as child:
            try:
                if not select.select([child.stdout], [], [], 20)[0]:
                    raise RuntimeError("Earlier build timed out")
                line = child.stdout.readline(200)
                ready = re.fullmatch(rb"http://127\.0\.0\.1:([0-9]+)/objectives#([a-f0-9]{64})\n", line)
                if not ready:
                    raise RuntimeError("Earlier build could not open")
                port = int(ready[1])
                headers = {"Authorization": "Bearer " + ready[2].decode(), "Content-Type": "application/json",
                           "Origin": f"http://127.0.0.1:{port}"}

                def request(command=None):
                    conn = HTTPConnection("127.0.0.1", port, timeout=10)
                    try:
                        conn.request("GET" if command is None else "POST", "/api/objectives",
                                     None if command is None else json.dumps(command), headers)
                        response = conn.getresponse()
                        if response.status != 200:
                            raise RuntimeError(f"Earlier workspace returned {response.status}")
                        return json.load(response)
                    finally:
                        conn.close()

                for command in [
                    dict(kind="new", goal="Review Planetary public work", criterion=""),
                    dict(kind="record", attached=True, text="Review the public roadmap next",
                         topic="project update", category="observation", source="Project conversation",
                         days=30, replace="", approved=True),
                ]:
                    state = request()
                    request(dict(command=command, revision=state["revision"], expires=state["view"].get("expires")))
                child.stdin.close()
                if child.wait(timeout=10) != 0:
                    raise RuntimeError("Earlier build failed to close")
            finally:
                if child.poll() is None:
                    child.kill()
    print("PASS · synthetic project and observation saved by build 1202")


if __name__ == "__main__":
    seed()
