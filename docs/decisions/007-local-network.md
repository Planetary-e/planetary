# 007 · Local network for the first visit

Accepted for the synthetic milestone · 14 December 2026

[Decision 014](014-mutual-connection.md) updates the consent flow. [Decision 015](015-node-authentication.md) replaces the original peer transport. Resonance now serves discovery and matching only.

## Context

[Network first](005-network-first.md) and [universal participation](006-universal-participation.md) need a result that a person outside Planetary can help achieve. The venue scenario permits independent advice, refusal, a change of time and an observable decision. No live participant data or provider access is needed.

## Alternatives and evidence

| Choice | Benefit | Cost or limitation |
|---|---|---|
| Shared process and database | Easiest fixture control | Can accidentally turn discovery into a local join. Cannot exercise independent restarts. |
| Separate TypeScript hosts with SQLite and a browser client | Shares language and tooling with Resonance. Separate lifetimes, scoped HTTP and single-writer transactions. | More processes and memory than an embedded prototype. Loopback and an operator launcher require a trusted host. |
| Rust or Go host with browser or native clients | Native packaging and resource control | Extra language boundary, toolchain and mobile binding work before testing the interaction. |
| Python application or a hosted agent framework | Familiar experiment tools or orchestration | Extra UI integration or provider state and tracing. Neither resolves the missing task transport. Python remains useful for existing checks. |

## Decision

Use one npm package with strict TypeScript modules and one lockfile until independent releases justify workspaces. Node 24 hosts one participant per process. React and Vite serve a shared presentation layer. The browser imports contracts as types. SQLite, secrets, MIME and provider SDKs stay on the host. The owner UI is separate from peer operations. The trusted launcher provisions role credentials and links without aggregating stores. Use Node’s test runner and Playwright.

- [Contracts](../../src/contracts.ts) describe the venue slice. [Workflow](../../src/workflow.ts) checks role, stage, lifetime and the authenticated owner’s choice before effects. State revisions prevent blind replay of old forms. Uncertain contact and withdrawal have durable checkpoints. Stable SMTP identifiers and a conditional append support recovery. A one-hour offer is single-use. A new task needs another offer.
- [Knowledge](../../src/agent.ts) is typed local evidence and a reversible checklist. A scripted strategy is enough to test authorization, transfer and rollback. Defer vector retrieval, graphs, generated software, retraining and long-lived ties until measured cases require them. Model changes cannot rewrite consent.
- [Transport](../../src/transport.ts) distinguishes a local simulation from the [optional signed index](../resonance-integration.md). Real desktop task exchange requires a versioned upstream capability. The separate mail service prevents sharing a test inbox database between nodes.
- [Inference](../../src/inference.ts) restricts the optional evaluation path to named synthetic fixtures and a scoped route, model and budget. The [OpenAI SDK](https://developers.openai.com/api/docs/quickstart) uses Responses. The [Ollama adapter](https://docs.ollama.com/api/generate) targets loopback. Both were tested with substituted HTTP only. The [current model guide](https://developers.openai.com/api/docs/guides/latest-model) informs future comparisons. No production model or live submission is selected. Provider metadata, pricing, retention and output quality require a separate evaluation.

## Consequences and review

The local build and restart tests support this split. The manual control in [EXP-002](../experiments/EXP-002.md) matched the revised workflow with fewer actions. Keep validating discovery against simpler coordination before expanding automation.

A Tauri host could manage a sidecar, as in Resonance. A Capacitor WebView cannot run this Node server by itself. A future client needs authenticated pairing with its own host or native storage, networking and lifecycle adapters. Preserve domain contracts and independent state. Replace launcher credentials, loopback addressing and the simulated peer route before moving to distinct machines. Test sleep, disconnection, clock skew and migration with two disposable profiles first. Measure CPU, idle polling energy, battery, storage and latency on modest hardware. Revisit SQLite if writer contention or migration costs become material. The responsive browser check covers layout only.

The MIT project adds React, React DOM, TypeScript, Vite, Playwright, Nodemailer, smtp-server, postal-mime, the OpenAI SDK and type packages. The [lockfile](../../package-lock.json) records MIT, MIT-0, Apache-2.0, BSD-3-Clause and ISC licenses. Preserve dependency notices when distributing bundles. No model weights, restricted WhatsApp material, browser binary or Resonance source is vendored.
