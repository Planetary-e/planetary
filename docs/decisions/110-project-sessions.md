# 110 · One owner service with separate project permissions

21 December 2026 · Accepted for synthetic local use

[Decision 143](143-project-homes.md) extends this boundary to an owner with multiple home nodes. A control session remains scoped to one project.

## Context

The [owner workspace](../alpha-6.md), paired question and companion used different launch paths. Restarting to ask for help broke continuity. Reusing the desktop login across roles would give participants access to unrelated projects, private records and learning controls.

## Decision

Keep one encrypted owner store and one running owner service. Allow one temporary session at a time for the selected objective. Start only from a current owner approval. Reject a changed project, expired view, extra fields or altered goal. Respect holds, private-only language and an owner decision to work alone. A session never survives a service restart. Saving a desktop change ends the current session. Each companion write invalidates older desktop decisions. A revocation can cross an intervening edit only for the same live grant.

- A separate companion process uses fresh software credentials on loopback. A short pairing check unlocks one bounded project view. The service authorizes and persists each change.
- A one-question contributor has an independent launcher. Both sides approve before the trusted local supervisor starts the real Resonance channel. Withdrawal clears the exchange. Retire the contributor listener after the final response.
- An optional workshop runs the existing isolated nodes and local test mail on macOS. Copy the exact goal to the organizer's temporary private notebook only upon approval. A public proposal and guest contact need separate decisions. The owner service reads no workshop mail, credentials, decisions or relationship history back into the project.

## Alternatives and consequences

Keep the original launchers for regressions. An always-on relay, a universal participant session and automatic outcome capture would add authority to ordinary personal work. The chosen design costs an extra explicit handoff and requires the owner to record their own next step. A separate supervisor and operating system remain trusted. Simultaneous process or machine failure may leave temporary files. No device or account is provisioned remotely.

## Review

Revisit after independently reviewed physical device enrollment, a demonstrated need for simultaneous sessions or a tested, participant-authorized result import. Preserve [role-specific evidence](109-role-evidence.md). [EXP-128](../experiments/EXP-128.md) gives no basis to enable automatic learned routing.
