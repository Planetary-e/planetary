# 009 · Optional natural-language suggestions

Accepted for local synthetic evaluation · 14 December 2026

## Context

[Decision 008](008-relevance.md) requires confirmed capability scope. Shared vocabulary and manual entry can burden participants. Raw opaque scores alone can tie for contradictory offers.

## Decision

Offer a separate [text-only path](../../src/text-discovery.ts) for a trusted local pair. Each participant approves a short description and its purpose. Encode affirmative offer language locally and screen for common exclusions, unavailability and delivery conflicts. Compare only current, authorized candidates. Return one opaque, unverified suggestion or abstain. A suggestion carries no authority to open a channel, discover an original, contact anyone, learn a preference or perform a task.

Keep confirmed constraints authoritative. The two paths are separate and the text path cannot act as a fallback after the structured path refuses a match. The browser continues to require a reviewed scope before any contact. A score-only approach is easier to deploy independently, but had lower precision in [EXP-005](../experiments/EXP-005.md). Obtaining private originals automatically would undermine owner control.

## Consequences

The gains require a trusted local process with access to both approved descriptions. Negative phrases, mixed delivery modes, combined requirements and short paraphrases can be misread. The text route cannot certify willingness or skill. Revisit after a fresh multilingual trial with separately authored offers, requests and independent judgments. Evaluate a design that keeps each description on its owner's machine before considering remote use.
