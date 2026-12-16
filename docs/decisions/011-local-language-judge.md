# 011 · Evaluate a local language model separately from contact decisions

Accepted for synthetic evaluation · 14 December 2026

## Context

The [one-question policy](010-local-clarification.md) can miss useful matches and still suggest unsuitable offers. A generative model may distinguish the activity someone wants from similar wording. It may also misunderstand exclusions or select an offer when it should abstain. A node might lack a suitable local model altogether.

## Decision

[Decision 030](030-offline-qwen.md) supersedes the original engine choice below.

Keep the [language model comparison](../experiments/EXP-007.md) optional and isolated from ordinary discovery. Continue to run the existing baseline before any experimental judgment. Compare direct model choice with accepting a suggestion only when both methods select it. Both choices are unverified. Keep fixed permission checks and the human decision to contact a participant independent of either output.

Use an [injected local evaluator](../../src/local-reasoning.ts) with a small list of permitted options, each tied to an approved publication. Keep the Apple implementation behind a separate helper. Never require that runtime for other nodes or redirect data to a remote model on failure. Retain the same user-facing question and evaluate the impact of its wording separately.

## Consequences

The experiment requires a trusted local operator with explicit access to the shortlisted offer texts. An opaque search hit alone grants no such access. An installed model and supported system service are additional dependencies for the experimental command only. A model can decline correctly by withholding nearly everything, so any future deployment decision needs a minimum useful-match target alongside precision, false-positive risk, prompt burden and latency.

Before testing with independent participants, address [revocation, local access and original disclosure](../threat-model.md#on-device-language-model-experiment). Reconsider the model's role after comparing other models or other tasks on newly reserved cases with independent judgments. Keep any changes to search wording subject to requester review.
