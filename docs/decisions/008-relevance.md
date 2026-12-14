# 008 · Confirm capability scope before recommending an offer

Accepted for local synthetic use · 14 December 2026

## Context

[EXP-003](../experiments/EXP-003.md) found identical scores for an adviser and a person who specifically excluded the task. The [desktop interface](../resonance-integration.md) returns opaque candidates. It gives Planetary no evidence of willingness or current availability.

## Decision

Keep Resonance as the retrieval stage. In Planetary require an owner-approved scope, a current offer and every requester-confirmed requirement. A current exclusion overrides a skill. Availability must be affirmative and delivery modes compatible. Preserve the retrieval order among eligible candidates. Return no recommendation when evidence is missing. Never infer permission to disclose an original or initiate contact.

The [local desktop adapter](../../src/relevance.ts) binds matching permission to a fresh publication receipt in one disposable pair. The owner can revoke matching independently of withdrawal. Only the trusted driver controls both endpoints. In the [browser rehearsal](../../src/venue.ts), Lee chooses an exact summary and scope. Lee’s node checks the fixed request before returning that summary and again on accepting a request. Alex explicitly approves contact and the organizer rechecks the offer before sending details.

## Alternatives and consequences

Raising a threshold cannot split a tie. Fetching originals automatically would bypass owner choice. A directory of declared capabilities alone is a strong control at small scale. [EXP-004](../experiments/EXP-004.md) measures the value of curated constraints, with no free-text extraction or certification of skill. Missing declarations can hide good advisers. The cost of review, vocabulary mismatches and inaccurate declarations remain open.

Before enabling independent devices, test an authenticated, revocable and purpose-limited way to establish eligibility without exposing either party's complete profile. Revisit this decision if a representative blinded trial shows lost useful matches, disproportionate authoring effort, metadata leakage or a simpler approach that meets both parties' needs.
