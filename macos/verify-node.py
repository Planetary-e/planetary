"""Run the signed app's actual node in an empty, private, disposable home."""
import json
import re
import subprocess
import tempfile
import time
from http.client import HTTPConnection
from pathlib import Path
from urllib.parse import urlsplit


def call(url, path="contribution", payload=None):
    target = urlsplit(url)
    assert target.scheme == "http" and target.hostname == "127.0.0.1"
    connection = HTTPConnection("127.0.0.1", target.port, timeout=85)
    try:
        headers = {"Authorization": "Bearer " + target.fragment,
                   "Origin": "http://" + target.netloc, "Content-Type": "application/json"}
        connection.request("POST" if payload else "GET", "/api/" + path,
                           json.dumps(payload) if payload else None, headers)
        response = connection.getresponse()
        assert response.status == 200, (path, response.status)
        return json.loads(response.read())
    finally:
        connection.close()


def exchange(owner, root):
    state = call(owner, "objectives")
    assert state["connections"]["peer"] and not state["view"]["notes"] and not state["view"]["goals"]
    project = call(owner, "objectives", dict(revision=state["revision"], expires=None,
                   command=dict(kind="new", goal="Review an exhibition with a volunteer",
                                criterion="Confirm whether an accessible lift is available.")))
    current = project["view"]["current"]
    assert not current["contacts"] and not current["canAskGuest"]
    live = call(owner, "connections", dict(revision=project["revision"], expires=None,
                command=dict(kind="connect", project=current["id"], approved=True, via="contributor")))
    launcher = root / "workspace/contributor.html"
    peer = re.search('href="([^"]+)"', launcher.read_text()).group(1)

    def act(url, kind, **fields):
        data = dict(revision=call(url)["revision"], action=dict(kind=kind, **fields))
        if url == owner:
            data["workspace"] = live["revision"]
        return call(url, payload=data)

    act(owner, "allow", approved=True)
    act(peer, "allow", approved=True)
    for _ in range(120):
        phase = call(owner)["phase"]
        if phase != "connecting":
            break
        time.sleep(0.25)
    assert phase == "ready", phase
    question = "Is the lift available on Wednesday?"
    answer = "Only after the inspection at noon."
    act(owner, "ask", approved=True, question=question)
    assert call(peer)["question"] == question and current["goal"] not in json.dumps(call(peer))
    act(peer, "answer", approved=True, answer=answer)
    assert act(owner, "review", approved=True)["answer"] == answer
    act(peer, "withdraw")
    assert "answer" not in call(owner) and answer not in json.dumps(call(owner, "objectives"))
    print("PASS · packaged node, mutual approval, local Resonance question, answer and withdrawal")


if __name__ == "__main__":
    archive = Path(__file__).resolve().parent / "dist/Planetary.app.zip"
    net = Path.home() / "Library/Application Support/Planetary/Local Network"
    with tempfile.TemporaryDirectory() as scratch:
        folder = Path(scratch).resolve()
        subprocess.run(["/usr/bin/ditto", "-x", "-k", archive, folder], check=True)
        app = folder / "Planetary.app"
        subprocess.run(["/usr/bin/codesign", "--verify", "--deep", "--strict", app], check=True)
        contents = app / "Contents"
        home = folder / "home"
        home.mkdir(mode=0o700)
        env = dict(HOME=str(home), TMPDIR=str(home), PATH="/usr/bin:/bin:/usr/sbin:/sbin",
                   PLANETARY_RUNTIME=str(home), PLANETARY_MODELS=str(home / "no-models"),
                   RESONANCE_CHECKOUT=str(net / "checkout"), RESONANCE_DEPENDENCIES=str(net / "dependencies"))
        with subprocess.Popen([contents / "Helpers/node", "--experimental-transform-types", "macos/owner.mjs",
                               "--personal"], stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                              cwd=contents / "Resources/local", env=env) as proc:
            try:
                exchange(proc.stdout.readline().decode().strip(), home)
            finally:
                proc.stdin.close()
                assert proc.wait(timeout=15) == 0
