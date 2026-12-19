# 030 · Offline Qwen for the personal agent

15 December 2026 · Accepted for the Mac prototype

[Decision 033](033-local-deliberation.md) updates the context, thinking and caching limits for local deliberation.

[Decision 061](061-gemma.md) supersedes the application model choice and preserves the Qwen reference studies.

## Context

[EXP-030](../experiments/EXP-030.md) found a strong gain on two numerical studies alongside some additional wrong answers. The owner has retired Apple Foundation Models. This supersedes the engine choices in [011](011-local-language-judge.md) and [022](022-encrypted-recall.md). The consent and memory rules stand. [Decision 028](028-general-collaboration.md) continues to govern peer collaboration.

## Decision

Use the [verified local Qwen3.5-4B worker](../../src/qwen.ts) for personal plans, note comparison and the model operations in open collaboration. The [pinned weights and runtime](../../benchmarks/README.md#comparing-local-reasoning-models) live outside the repositories. Keep the provider behind the reasoning interface. Personal records, permissions and transport remain independent. Historical scores retain their original attribution. New inference runs use Qwen, including the default research commands. The separate optional MLX comparison remains an explicit experiment.

**Think it through** still uses browser rules. The owner can separately ask **Draft a private plan** with the displayed last message and zero to three explicitly selected active notes together. **Compare once on this Mac** makes a separate request per selected note. Earlier turns, context corrections and unselected notes stay out of those calls. Check owner, workspace, revision, selection, cancellation and expiry. Drop late results. The owner can discard a private suggestion. It grants no action, creates no memory and sends no message to a peer. Each peer disclosure still requires its own separate review and model permission.

The application starts a temporary process per approved operation with isolated requests, bounded structured output and no tools. The Mac sandbox denies IP networking. Communication uses a Unix socket in a private temporary directory. Disable the web UI, downloads, prompt caching and extended thinking. No model selection, URL or executable from the browser. The process receives no parent secrets. Model startup counts against the existing application deadline. Missing or altered assets, unsupported platforms and inference failures leave manual options available.

## Alternatives and consequences

A shared long-running worker could reduce startup time but would complicate isolation and withdrawal. Automatic recall would reveal more information than an owner may want to use. There is no remote or system-model fallback. Secure Enclave signing is independent of inference. The current build requires Apple silicon and a compatible macOS sandbox for Qwen. No change to Resonance is required.

## Review

See [EXP-031](../experiments/EXP-031.md) and the [threat model](../threat-model.md#private-agent-notes). Revisit the model, runtime or limits after independent review of open-ended outcomes, failure rates, privacy and cross-platform behavior.
