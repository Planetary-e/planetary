# Decision 040 · Owner-controlled capability learning

16 December 2026 · Local prototype · Extends [Decision 039](039-agent-messages.md)

## Context

A participant can describe what they do without predicting which skills will matter later. A generic availability signal cannot distinguish those skills. Publishing a private notebook would disclose evidence, interests, relationships and limits that the person never offered.

## Decision

Use an [encrypted catalogue](../../src/capabilities.ts) per owner workspace. A participant can answer an onboarding question, select their own latest message or record an observation from their day. A narrow English and Spanish cue in the tab can propose reviewing an experience. Saving requires an explicit action. Do not retain other turns, email, agent suggestions from other tasks or peer messages automatically. This is self-report. Evidence may be inaccurate and a confirmed capability conveys neither willingness nor credentials.

The dedicated SQLite row authenticates its domain, workspace and revision with the existing local notebook key. The owner can inspect, correct, pause, resume or forget entries. The catalogue holds at most 24 entries for up to seven days each. Source changes remove dependent suggestions, including confirmed ones. Each suggestion expires with its earliest source. A paused source stays encrypted until forgotten or expired. No model or peer can call the authenticated owner API.

Manual review and explicitly enabled nightly review share one bounded local Qwen operation. The node checks at startup and once a minute for the next local 02:00, with catch-up after downtime while permission is valid. A grant lasts seven days. The worker takes up to four observations, prioritizes unreviewed sources and fills remaining slots with earlier context. It may return one private suggestion or abstain. A full catalogue requires owner cleanup. New material can wait for a later review. The node retries an unsuccessful scheduled attempt at most hourly. It checks revision, cancellation and expiry around inference. This is a soft schedule while Planetary runs. It cannot wake a powered-down computer.

## Discovery and control

A confirmed statement can be copied into an empty offer editor after a fresh owner and revision check. The owner then decides whether to approve an independent, editable offer with its own deadline. No source identifiers, quotes or inferred permissions populate a network message automatically. Correcting a private entry never updates or withdraws an independently approved offer. Withdraw that grant separately. Delivered copies may remain.

Keep the general availability path for existing collaborations. If verified local model files are configured, both parties can select capability matching. The contributor approves the exact offer and the requester supplies a separate short description of the needed capability. Neither operation reads the catalogue. The [adapter](../../src/offline-embedding.mjs) verifies the pinned Nomic files, disables downloads and uses Resonance's matching embedding and public monthly projection. Only a signed publication with a 512-bit fingerprint, mailbox and associated metadata reaches the loopback relay. A relay may guess topics and correlate similar descriptors. This is no anonymity guarantee. Missing files or an invalid model block this operation without fallback.

The browser retains one enrolled pair per collaboration. It requires a match, separate approval of a private channel, verification before offer disclosure, both people's acceptance and owner-approved task messages. A lexical match cannot grant work, model use, retention or permission to contact someone. The person-only mail path remains available.

## Alternatives and review

Automatic transcript ingestion risks absorbing another person's facts. Automatic replacement of confirmed descriptions can erase useful distinctions. Retain the originals and evaluate proposals separately. Review the [discovery results](../experiments/EXP-048.md) before introducing wider distribution, automatic publication or automatic selection among matches.
