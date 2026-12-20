# 091 · Evolve when to ask and when to stop

20 December 2026 · Harness Evolution v17 · [EXP-111](../experiments/EXP-111.md)

## Context

[Decision 090](090-tool-routing.md) kept the calculator picker under owner control. A single correct label does not establish that the assistant will handle a later correction. Rewriting the instruction increased the number of wrong suggestions. The next experiment changes the decision procedure around a fixed local model.

## Decision

**Evolver v3** can propose an ordered sequence of tests for a first decision and a second sequence for a reply. This is a bounded research language. The initial designer gets only the six-tool contract, fixed questions and retired fictional examples with measured predictions. It may invent small phrase lists and combine approved signals. It cannot change the signals, classifier, simulator, questions, reference answers, scoring, authorization or calculation code.

The [interpreter](../../scripts/tools/dialogue-policy.ts) copies and validates the whole proposal before use. Each stage has at most ten ordered branches with up to four Boolean conditions per branch. Each of four lists holds at most 24 short literal phrases. No arbitrary patterns, executable expressions, recursion, network, file access or prompts. No match means stop. No supported candidate or conflicting tool identities also means stop. Either selector requesting clarification blocks an immediate suggestion. Only a positive reply reading can yield a suggestion for the original tool. A reply consumes the pending question even when it fails. Free-text classification can be wrong. It has no authority over a real owner.

Use the same pinned Gemma opening and reply predictions across methods. Evaluate the opening separately from successful resolution under confirmation, contradiction, uncertainty and withdrawal. Reject a candidate that loses any previous success, introduces any defined risk or fails to improve strictly. A passing result requires additional independent confirmation before considering adoption. Keep the previous evidence and owner path intact regardless of the verdict.

## Single revision

After the first failure, the developer added a second local check of the suggested output and condition. The revised designer receives these checked labels, retired mistakes and its earlier program. It can supply up to twelve short evidence phrases for each reviewed tool. Their presence is one new Boolean input. A checked stop cannot be overridden. The designer still cannot select a tool without a proposal or change enforcement. The revised rules face a fresh bank against the same checked labels and reply readings. One explicitly invoked revision is supported. There is no background designer or automatic installation.

## Owner experience

The **calculator guide v2** uses explicit owner choices. An owner can stop and see why a calculation may mislead, see what to check when uncertain, reconsider a prior answer or cancel. Only an explicit positive choice opens a blank form. The guide has no command dispatcher, inference or persistent record. Closing it clears the response. Calculation remains a separate local action. The direct picker is unchanged. The manual path can be restored by reverting the guide without a data migration.

## Review

Measure paired exact scenarios, missed or premature questions, unsafe continuations, unnecessary interruptions, inference calls and tokens separately. Check the real guide with synthetic browser interactions. Research scores cannot measure whether the person understood a question, trusted the advice or saved time. Prefer simpler explicit choices while that remains unverified.
