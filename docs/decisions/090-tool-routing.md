# 090 · Ask what result the owner needs

20 December 2026 · Harness Evolution v16 · [EXP-110](../experiments/EXP-110.md)

## Context

[Decision 089](089-discover-calculations.md) established six reviewed calculations. A formula can pass every arithmetic check and still answer the wrong question. An individual share and a group bill use the same inputs. Their outputs serve different purposes.

## Decision

Keep the direct picker. Offer an optional **Help me choose** guide in [Everyday calculations](../alpha-3.md#everyday-calculations). The person selects the desired result and checks one assumption. An uncertain or negative answer allows another choice or cancellation. A positive answer opens a blank form with a warning that this replaces the previous inputs. Entering all required numbers and submitting **Calculate once** remains a separate step. Known total rain can be entered directly as litres times one. Changing units clears the incompatible fields.

The guide receives no numbers, model, command dispatcher or owner history. Its answer never grants permission. Only the existing local owner handler may validate a submitted operation, check expiry and cancellation, run the reviewed expression and verify the result. The guide adds no durable state or new permission. Reverting the UI needs no migration.

## Alternatives and review

The Judge's expanded routing procedure, revised instruction and deterministic finder stay in research. The strongest direct six-tool model selected 31/36 clear cases but failed 11/24 required declines. Matching the rules and the evolved instruction still produced four incorrect recommendations. The prior three-tool model led on the common subset. No automatic selection, model-driven filling or installation follows from this work.

Measure exact selections, correct clarifications, missed opportunities, wrong suggestions, paired losses and inference cost separately. For the guide, require zero requests before submission, no sample substitution and no loss of existing inputs on cancellation. Human effort and comparative usefulness remain unmeasured. Remove the optional step if the direct picker proves easier and equally reliable. Revisit automated suggestions only after a fresh prospective comparison that includes conflicting goals and multiple turns.
