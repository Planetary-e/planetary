# 023 · Verified Resonance handoff for a local transport comparison

14 December 2026 · Accepted for synthetic comparisons

## Context

[Decision 020](020-resonance-channels.md) kept communication in an isolated trial. The six integration questions in [EXP-014](../experiments/EXP-014.md) now have upstream resolutions at [067a6325](https://github.com/Planetary-e/resonance/tree/067a63256af3830f85d50b9f4f7d66494dddcfad). Several require the caller to choose specific policies. The ordinary chat defaults still have different semantics.

## Decision

Use the exported Node hybrid manager with signed relay pins. Set invitation review before publication sync. The synthetic responder must approve the selected match and offer. Keep Planetary connection acceptance, task release and sharing independent. Use a separate control protocol for first contact. The two owners explicitly permit loopback candidates in UDP trials. Each computes the local hybrid transcript digest, checks the final acceptance ID and proves possession of a separately enrolled ML-DSA-65 key against a fresh single-use challenge. Both pins are verified independently of Resonance. Grant no authority to a match, receipt, channel key or proof.

Use the versioned application API with handoff retention, bounded payloads and an exclusive deadline capped by the original owner grant. After a local stop, use `cancelAndClose` on a pending message before reconnecting or retrying. Ordinary close can flush pending work. A previous attempt can still have an unknown outcome.

Compare the direct path and asynchronous mailbox against the unchanged native implementation. In the optimized experiment each side accepts one scoped task exchange on an established connection. The adviser returns an explicitly shared result through the channel. The native peer uses its ordinary authenticated request and result retrieval calls. A separate regression exercises the original multi-step Planetary workflow.

## Alternatives and consequences

Using ordinary chat would preserve additional content and miss application-level controls. A relay-only strategy leaves an avoidable failure when an already connected pair loses its relay. Direct communication exposes addresses, adds negotiation and may incur a timeout before falling back. Keep the existing running transport in place. The candidate runs in the test harness only.

## Review

[Decision 025](025-resonance-session.md) extends this work to separate processes and durable receipts.

[EXP-017](../experiments/EXP-017.md) reports paired results and limitations. Before adoption, extend the SQLite reopen control to a durable, idempotent application handoff across process failure, safely bind restored sessions to current enrollment and consent, test new participants and revocation across independent nodes and operating systems, and qualify address disclosure, latency and quotas. Keep private agent memory outside all transports.
