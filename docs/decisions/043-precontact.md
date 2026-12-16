# Decision 043 · Pre-contact assessment v1

16 December 2026 · Team prototype · Extends [Decision 042](042-offer-review.md)

## Context

A high similarity can reflect shared vocabulary and a low score can hide a paraphrase. Inspecting an offer requires alerting the contributor and obtaining channel approval. Before contact, a match notice supplies a similarity score without the text needed to verify the service. An owner can sometimes avoid a poor match by clarifying what they need before the first search.

## Component record

| Field | Definition |
|---|---|
| Name | Pre-contact assessment |
| Version | v1 |
| Responsibility | Ask one optional private question about a discovery description and prioritize current matches for that same wording. |
| Authority boundary | Use one explicitly selected field for local inference. Compare existing scores in the requester’s tab. No authority to edit, publish, request a channel, access an offer, store a lesson or select a collaborator. |
| Performance indicator | Unnecessary channel requests per search alongside the fraction of eligible requests reaching the intended contributor. Report owner questions, edits, missed matches and offer disclosures separately. See [EXP-051](../experiments/EXP-051.md). |

## Decision

The requester can choose **Check wording privately** for one field at a time. The [local check](../../src/precontact.ts) uses the existing [opening classifier](../../src/before-search.ts). Qwen selects a fixed question about the outcome, type of help, essential conditions or audience, or indicates that the description appears specific. It never sees the objective, success criterion, peers, scores or other fields. Edits cancel in-flight checks and discard earlier advice. A check times out after 90 seconds. The owner can stop, amend the wording, keep it, skip a route or abandon the search. No answer is collected separately. Only an explicit search sends a fingerprint of the final wording.

The [ranking code](../../src/match-priority.ts) uses the following rules on current results with identical wording.

- Give priority to all highest scores at or above 0.75. They can still be wrong.
- For a weak leader, suggest tentative review only at or above 0.725 with a lead of at least 0.01 over any other result. With 512 bits these require at least 372 matching bits and a six-bit lead when there is a runner-up.
- Suggest holding weaker or closely tied weak leaders and waiting on lower scores. Leave all authorized manual controls in place, including the distinct weak-channel action.

Scores can arrive at different times. Advice reflects only current observations. Reloading can lose the in-memory wording and leave manual review. There is no automatic second search. Existing discovery metadata and fingerprints can reveal topics. Neither assessment nor a channel request authorizes task disclosure.

## Interaction with existing reviews

After contact, [Offer review](042-offer-review.md) and [team synthesis](041-team.md) recheck permission before and after inference. The workspace now allows an ordinary relay quota wait for these checks, outside its owner command queue. Cancellation, changed evidence or expiry still withhold the result. Pre-contact assessment uses no extra relay reads.

## Alternatives and review

We kept the ordinary manual path because owners can know facts the classifier lacks. A second query with different wording could disclose additional interests to a relay. Inferring another owner’s skills from a number alone risks overconfidence. A private score check avoids both extra queries and premature access to an offer.

Keep v1 advisory. Revisit the floor and margin with independent cases if valid paraphrases are frequently withheld. Evaluate revisions against [Offer review v1](042-offer-review.md) and report results separately for specific and ambiguous requests.
