# 145 · Interactive applications and independent local copies

28 December 2026 · Mac candidate · Extends [Decision 144](144-reuse.md)

## Context

A fixed input form cannot express a review step whose next actions depend on a draft. The project worker also stops with the owner node. A separate copy needs a lifetime, a way to stop and its own authority.

## Decision

Use the existing Toolsmith build action, QuickJS sandbox, ledger, source retention, review and portable recovery. The optional app-1 program produces text, durable data, a screen of actions and optionally a computed table. A screen consists of host-rendered controls with typed examples. The current committed screen determines which inputs are legal. Each entry into the interpreter is isolated. Code cannot supply markup, an endpoint, a permission, an interval or a clock.

Replay opening and two consecutive first actions twice on example data. For a timed starting screen, test a tick separately. Give the trace or bounded failure feedback to the author. A failed trial permits repair within the existing work loop. Review precedes adoption. These checks cover a sample path. A plausible wrong calculation can still pass. An update or undo redraws current data and fails if the serialized non-display fields change. Applications must keep durable information outside screen and planetaryView. Restored apps remain disabled through inspection and a blank trial until the owner approves.

The personal preview can issue an independent blank copy. The launcher passes code, an absolute deadline and a timer choice over private IPC. It passes no saved state, runtime configuration, account or project. The new process repeats validation before opening a random loopback port. A random bearer secret in a URL fragment gives full control of that copy. The fixed page removes the fragment and sends the secret in a header. Host, origin when present, body size, media type, current revision and state are checked at the service. Only one mutation proceeds at a time. Reject stale actions. A timer failure pauses automatic work. Expire after at most an hour, allow at most 100 attempted steps and never retry a disputed action. Occupancy is per launcher process. Separate copies are independent after launch.

A second route exports only unencrypted code, format and a content hash. Source literals can contain sensitive information. The recipient inspects the exact file and authorizes its digest before the separate host tests it and creates a fresh session. The digest proves neither authorship nor safety. Deletion of a project cannot retract an exported file or stop an independently launched copy. Neither route is a guest form, a backup or an invitation.

## Alternatives and consequences

Keep an ordinary list for a simple collection and a project service for updates tied to owner data. Shipping a complete website would give generated code browser privileges and require a new deployment trust model. The isolated host trades availability and durable data for a small local boundary. A loopback link works only on the hosting computer. An owner sharing a machine or browser must treat the link as a secret. The host cannot defend against a compromised local account.

## Review

Measure failures on unfamiliar requests, correction effort, harmful state transitions and useful reuse. Require separate identity, deployment, recovery and abuse review before public hosting or durable unattended work. See the [owner steps](../alpha-12.md#run-an-interactive-app) and [host checks](../../tests/twelve-applications.cases.ts).
