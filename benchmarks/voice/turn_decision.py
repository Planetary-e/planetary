"""Run one local MLX decision per pause. The input file contains only observed text."""
from hashlib import sha256
from contextlib import redirect_stdout
import json
from pathlib import Path
import sys
import time


def main():
    root = Path("elephant").resolve()
    adapter = (root / "decision_mlx.py").read_bytes()
    if sha256(adapter).hexdigest() != "c8939ede53305dfca1e81ad05817c97ee43aa980ac20906bac4550fd57c83918":
        raise ValueError("Unexpected MLX adapter")
    sys.path.append(str(root))
    from decision_mlx import DecisionEngine, SystemOneRequest
    import mlx.core as mx

    start = time.perf_counter()
    with redirect_stdout(sys.stderr):
        model = DecisionEngine(root)
    print("load_s", time.perf_counter()-start, file=sys.stderr)

    def predict(context):
        request = SystemOneRequest(state=context, questions={"done": {
            "type": "noul",
            "instructions": "Has the user finished their conversational turn so the assistant "
                            "should respond now? Judge the meaning in context. The transcript "
                            "can contain errors. Ignore punctuation. A brief answer can be complete. "
                            "If the speaker appears to be pausing mid-thought, answer no."
        }})
        begin = time.perf_counter()
        response, _ = model.decide(request)
        return dict(text_score=response.answers["done"].noul,
                    decision_ms=1000*(time.perf_counter()-begin),
                    tokens=response.usage.input_tokens)

    print("warmup", predict({"assistant": "Where?", "user": "In Madrid"}), file=sys.stderr)
    with open("turn-text.jsonl") as stream:
        for i, line in enumerate(stream):
            print(json.dumps(predict(json.loads(line))), flush=True)
            if (i+1) % 40 == 0:
                print(i+1, "prefixes", file=sys.stderr)
    print("peak_MiB", mx.get_peak_memory()/2**20, file=sys.stderr)


if __name__ == "__main__":
    main()
