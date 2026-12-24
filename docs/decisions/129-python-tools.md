# 129 · Python for personal tools

24 December 2026 · Synthetic preview · Extends [127](127-portable-tools.md) and [128](128-guardian.md)

## Decision

Toolsmith can generate a second kind of owner-only program. A request to build a Python tool goes through the same Doer, two isolated example executions, review and project approval as JavaScript. The build action carries the language in its existing question field. The host resolves a closed list. An omitted language marker represented by “none” keeps the original JavaScript convention. Unknown choices fail. The runtime belongs to the reviewed definition and fingerprint. Replacing a tool starts empty. Rollback restores the previous version and its data.

**Monty adapter v1** runs a Python subset in a disposable [WebAssembly worker](../../src/tools/python-child.mjs) using [Pydantic Monty](https://github.com/pydantic/monty) 1.7.0. The host binds a flat input dictionary and the project's tool state as values. It accepts a JSON result with text and replacement state. It validates the result before saving. Programs receive no mounts, network, process environment, host operations, package manager or authority to contact anyone. Clock and random initialization are fixed. The operator can load a small text or CSV file into an input, inspect it and edit it before running. Only the text enters the tool.

The [host](../../src/tools/software-host.ts) starts one child per execution. The interpreter gets an 8 MiB memory budget, depth 64, eight suspensions and a 200 ms feed budget. The parent caps stdout at 32 KiB and stops the child after three seconds or cancellation. Interpreter limits do not bound total process memory. The trusted adapter needs Node worker threads for WASM. [Node permissions](https://nodejs.org/api/permissions.html) add defense in depth. Neither these restrictions nor a successful example certifies containment or correctness. No third-party Python, scripts, installers or downloaded model weights are accepted. Guardian exchange continues to admit only bounded blank tables.

A failed preview can report a fixed category for syntax, unsupported operations, data errors or resource exhaustion. The agent gets no guest error text, stack, printed content or saved records. The current proposed code, example and result can reach the authorized reviewer. A local run needs no inference. Treat all outputs as untrusted. The seven-day maximum, project restrictions and deletion behavior remain unchanged.

## Alternatives and grounds for review

Use ordinary table formulas for transferable arithmetic. Keep JavaScript as the default for general requests. [EXP-156](../experiments/EXP-156.md) measured fewer completed Python programs and longer replay time. System Python, dependency installation and native bindings would introduce additional authority and deployment requirements. A reproducible need for real libraries and independently reviewed isolation would justify revisiting this choice. Track complete programs, exact outputs, replay time, failed edits and any disclosure of guest diagnostics.
