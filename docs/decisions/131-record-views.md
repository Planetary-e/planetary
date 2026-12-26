# 131 · Project tools with editable records and guest input

24 December 2026 · Synthetic preview · Extends [121](121-crystallization.md), [127](127-portable-tools.md), [128](128-guardian.md) and [130](130-tool-library.md).

## Context and alternatives

Alpha 10 can execute an isolated function, retain state and show a result. Its single active program slot, text result and one undifferentiated input form make simultaneous work and limited guest contributions difficult. Those are implementation limits. Source expiry, explicit adoption, isolation, revocation, untrusted inputs and the separation between inference and authority remain requirements.

We considered [JSON Forms](https://jsonforms.io/docs/) for schema-driven forms and [TanStack Table](https://tanstack.com/table/latest/docs/overview) for large interactive tables. Both leave authorization, expiry and state changes to the host. The current bounded scalar editor and small lists fit the project's existing React stack. Revisit those libraries if schema and accessibility requirements grow. Neither new library was installed.

## Decision

Keep Toolsmith's build action, stable field types, reviewer, two example executions, owner approval, encrypted execution ledger and Tools & apps surface. Add a restricted declarative program called records-1. The model may describe views and a subset of input fields suitable for a guest. Trusted code validates and interprets the description. There is no generated HTML, remote script, expression evaluation, state access across tools or transport permission. All filters use literal values. Grouping and search are presentation. A numeric age changes only when its input changes.

Allow eight independent programs, one pending program proposal per project and one previous version per program. The newest installation occupies the original primary slot. Match updates by normalized name, require a compatible record schema and use the live rows on rollback. A pause preserves data. Source removal and seven-day expiry still invalidate the installation. Explicitly selected links apply one compatible view to another's output. No chaining, grants, combined storage or new inference. Manual cross-project reuse releases the inspected description for approval within this owner's workspace. A copy starts empty, drops guest configuration and depends on the originating installation. Source deletion removes dependent copies and their data. Review labels and filter literals before release. Never import arbitrary executable code from a peer.

The project host searches local inventory. Only an all-local route may receive that inventory automatically. Owner-initiated revision drafts can explicitly include fields and view definitions. The host suppresses exact duplicate record offers with the same serialized fields and specification, ignoring the program name. This is a conservative equality check. It cannot establish semantic equivalence. General JavaScript and Python retain their original sandbox and replacement rules for same-name revisions.

## Guest boundary and limitations

A separate loopback origin hosts one short-lived, single-response form. Host authorization binds one active installation and project context. A link fragment plus a separately delivered code opens only the authorized question and scalar fields. A fresh proof is required for the one permitted submission. Five failed code attempts can deny availability. Possession of both factors allows impersonation. No identity assurance is claimed. Web and test email are competing paths to one untrusted review item. No automatic writing, invitation delivery, analysis, learning, clinical decisions or registration. Email header checks are routing evidence only. Restart and expiration drop pending responses. No durable guest inbox or public deployment.

Prefer an ordinary reply or spreadsheet for occasional work. Revisit if repeated use cannot justify preparation and correction cost, if legitimate parallel work gets lost, or if guest permissions cannot be explained. See the [walkthrough](../alpha-11.md).
