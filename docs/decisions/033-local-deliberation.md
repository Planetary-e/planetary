# 033 · Owner-controlled local reasoning loops

15 December 2026 · Mac prototype

## Context

The [offline worker](030-offline-qwen.md) used 2,048 context tokens and one short completion per inference. Owners could run several different checks, but a check could not request another draft. We want to test extra deliberation independently of gathering more evidence or involving another person.

## Decision

An owner can set thinking effort and opt into [local review](../../src/deliberation.ts) independently for one operation. Keep the single-draft, thinking-off default. The private plan and open-ended planning, fit, contribution and combination actions use the same loop. Assumption checks and two-draft reconciliation support effort with their existing steps. Label comparisons, arithmetic, clarification suggestions and recall keep their existing budgets. The [independent constraint check](032-constraint-verification.md) stays blind to drafts, with thinking and prompt caching off in every mode. A stop prevents the entire drafting loop.

The model can accept, request a revision or ask the owner a question. Give it only the original permitted projection, last draft and one correction. For a contributor, replace reviewer correction text with a fixed instruction to consult the records again. It cannot change the evidence, call tools, initiate a conversation or learn a lesson. Review every proposed replacement. Discard drafts on a repeated proposal, an unmet evidence requirement, cancellation, invalidation, inference failure or three unsuccessful reviews. Show the owner the draft count and stop reason. Only an accepted suggestion is available to copy. A model review conveys no permission or guarantee of accuracy.

Each operation launches a verified Qwen process with 16,384 context tokens. This includes instructions, inputs, inferences and the output budget. The browser allows a private planning message of up to 10,000 encoded bytes and a conversation of up to 30,000 characters in the tab. Only the latest preview and explicitly selected notes go to the model. In open collaboration the owner can add a separate 10,000-byte context to the named free-text action. Include that context in the blind check when combining. Keep it out of saved work, transport, note comparison and other actions. The byte limit counts JSON escapes after normalizing whitespace. Longer inputs, additional records or tokenization can still exceed the total budget. Never silently shorten the model request. Iterative operations enable RAM prompt caching with a 256 MiB cache setting for that process only. This setting excludes model weights and active inference memory. Disable context shifting. The worker requests 0, 256 or 768 thinking tokens with 192 additional completion tokens. It requires separate reasoning output when enabled, discards that output and validates only the final structured response. No scratch text is used as input to the next turn. No shared daemon or disk prompt store.

Local time limits are 25 seconds for quick analysis, 120 seconds for medium or iterative analysis or inputs over 700 encoded bytes and 210 seconds for high effort. Shorter task, channel, note and lesson deadlines still apply. Recheck the selection before and after each round, check withdrawals between peer-dependent calls and before displaying results, and stop on changes. Ordinary relay quotas apply. Closing a worker ends its cache lifetime. The OS remains trusted and physical memory erasure is unverified.

## Alternatives and review

We kept the existing TypeScript orchestration so the model selects only a local review action. A general tool loop or a long-lived shared cache would require new authority and isolation analysis. [EXP-034](../experiments/EXP-034.md) records a small comparison, including the cost and failure of applying more thinking to the independent gate. Reconsider defaults after a larger blind evaluation with equal compute ceilings and live owner interventions.
