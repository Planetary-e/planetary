# 127 · Separate a tool’s interface and data from its language

24 December 2026 · Synthetic preview · Extends [126](126-table-tools.md)

## Context and decision

A table formula cannot maintain a changing register. Toolsmith now also accepts a generated function through the existing project Doer, Pi loop and Reviewer. The [contract](../../src/tools/software.ts) describes an explicit version, runtime, name, input fields and source. Each invocation receives typed values and private JSON state and returns display text and replacement state. The Mac app renders ordinary controls. The language never supplies markup. A host-maintained allowlist rejects unsupported runtimes. Changing an implementation requires a new reviewed version. Approval starts empty. Preserving live data across versions will require a separately checked migration.

The first [adapter](../../src/tools/software-host.ts) uses [QuickJS compiled to WebAssembly](https://github.com/justjake/quickjs-emscripten) inside a disposable child. This fits the existing Mac bundle without relying on a system interpreter. No host functions, network, package manager or files are offered to guest code. The child has an empty environment and read access limited to its adapter and dependencies. [Node permissions](https://nodejs.org/api/permissions.html) provide defense in depth. Untrusted source is evaluated only in the guest. The interpreter has an 8 MiB heap, 256 KiB stack and a 150 ms interrupt threshold. The parent enforces a three-second deadline and bounded output. These controls do not certify a sandbox or prove correctness.

Toolsmith runs the proposed example twice from empty state. A matching pair permits review. The same model can perform both roles. The current draft, example and result can return to the approved provider for review. Saved state, local reruns and prior source are outside this projection. The original conversation can still enter authorized history. Generated code may contain sensitive literals or print anything it receives. Keep this preview fictional and owner-only. No export or guest execution of arbitrary source. The narrower [table program](126-table-tools.md) retains its separate offline guest path.

The project ledger holds one active program, a pending offer and one previous version. The host checks approval, project revision, session and expiry around each run. Failure keeps prior state. Removing the source turn, expiry, closure and clock rollback invalidate dependent tools. Project tool state stays outside chat and portable recovery.

## Alternatives and grounds for review

Use ordinary formulas for a stable table. Prefer an isolated Python environment when a measured analysis requires specific libraries. Require a reproducible package set, independent containment tests and explicit data access before accepting generated Python. A Rust implementation compiled to WebAssembly could suit repeated expensive work with a narrow import interface. Measure the compilation and distribution costs first. The browser can render the same contract with any of these implementations. At this decision there was no Python or Rust production adapter, native build service, client-facing deployment or automatic package download. [Decision 129](129-python-tools.md) adds an experimental Python subset.

[EXP-154](../experiments/EXP-154.md) tests small functions. Prefer simpler existing tools when their cost and behavior are already understood. Reconsider the language choice on larger data, richer user input, concurrent writes or genuine library requirements.
