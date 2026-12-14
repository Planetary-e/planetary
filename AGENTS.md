# Working on Planetary with Codex

Read [engineering progress](docs/progress.md) before resuming the local network. Run the [verification commands](docs/local-network.md#verification) for affected paths. The optional Resonance checkout stays read-only. Use the project roles in `.codex/agents/` for bounded assignments and independent reviews when requested. Preserve participant separation, consent checks and synthetic-only operation.

## Before changing the project

1. Read the [mission](MISSION.md), [principles](PRINCIPLES.md), [architecture](ARCHITECTURE.md), [privacy requirements](PRIVACY.md) and [decisions](docs/decisions/README.md). Identify the requested task, inspect Git status and preserve other people's changes.
2. When asked to start development without a specific priority, consult [N-000](ROADMAP.md#first-priority-n-000) and [Decision 005](docs/decisions/005-network-first.md). Prioritize both participants' experiences. P-001 is an optional engineering exercise. For other tasks, follow the explicit request.
3. Run `python3 scripts/check.py` from the root and record pre-existing failures. The check requires only Python 3.10+ and the standard library. The production language remains open.

## Design criteria

- Start with the person, with or without an agent. Test collaboration with someone replying through their own channel without a Planetary account. Explain each participant's human contribution, what they delegate and what they retain. Distinguish human corrections, model inferences and verifiable observations.
- An agent may change its methods. Preserve the previous version, supporting evidence and scope. Harness changes never expand permissions or data access on their own.
- Keep durable state independent of the AI provider. Avoid coupling collaboration logic to a model SDK or Resonance internals.
- Isolate transport through the [proposed contract](docs/resonance-integration.md). Never copy another node's code or open its data store. If an operation is missing, document a reproducible case and the gap.
- Use synthetic data for tests, examples and traces. Keep conversations, personal documents, credentials, environment files and execution dumps out of Git. Avoid live providers and relays for local tasks. If permission is unclear, block the affected operation and explain what is missing.
- Distinguish proposals, implementations, local tests and field results. Deterministic examples validate software behavior. Claims about collective intelligence or anonymity require separate evidence.

## Delivery

This public repository uses the [MIT license](LICENSE). Review the [contribution guide](CONTRIBUTING.md) and the entire change before publishing.

Write all repository documentation, instructions, examples and decision records in English. Keep interface names consistent. Update documentation when behavior changes. Record cross-cutting decisions in the [decision log](docs/decisions/README.md) and empirical results in [experiments](docs/experiments/README.md).

Run `python3 scripts/check.py`, task-specific tests and `git diff --check`. Inspect new files with `git status --short`. Summarize changes, commands, results, limitations and the next open question. Documentation alone cannot establish that a milestone is complete.
