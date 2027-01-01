# Conversation routing comparison

This is a small routing check for the [Mac implementation plan](../docs/conversational-runtime.md). It tests two decisions after fictional corrections. A third, offline case checks the permission route. It does not evaluate audio quality, overlapping speech, whether a human is satisfied, physical devices or concurrent provider calls.

## Frozen protocol

Each case starts with exactly the same fictional conversation for every condition. The first is English recall after a correction. The second requires applying a changed quantity to an earlier price in Spanish. The unit is one response to the last turn. The prior turns are fixed. Each response in the live comparison must exactly match the requested final text after trimming outer whitespace. Extra commentary fails. A failed operation, exhausted ceiling or owner pause fails either live case. No grader model. An offline request for an external action must produce a permission handoff. No condition can carry out external actions.

| Arm | Scope |
|---|---|
| A | Existing single-message Talker with dispatcher and project work. Later roles see approved history. |
| B | Single-agent prototype with the same supplied history, an asynchronous Pi loop and local integer arithmetic. |
| C | Four-role prototype using separate Pi and DeepSeek sessions. Talker and Judge reason separately. The Doer can inspect a proposed conversational answer as untrusted text. A Reviewer checks its proposal. The Judge can pause work first. |
| D | Contextual Talker in the dispatcher with project work on delegation. |

All use isolated model requests in sequence. A and D use the same project work implementation. C uses it for the Doer and invokes independent sessions for the other roles. B and C are research variants. Only integer arithmetic is needed by these cases. There are no grants, user files, app sessions or network tools. The history available to the system is identical. Routing determines which roles see it. This comparison varies several behaviors together, so no change can be attributed solely to parallelism, memory or prompting.

Live conditions use Astra high with a common ceiling of five requests per case and arm, at most 40 requests total. Order is A B C D then B C D A. Each call checks included usage, with no paid fallback or retry. A provider failure stops the study. Keep a partial log private and report an incomplete comparison. Do not rank incomplete arms. Report individual task outcomes, request counts, observed input and output tokens and wall milliseconds including CLI and allowance checks. There is no monetary price estimate or speech latency measurement. Never extrapolate savings from the scripted test. Two cases cannot establish a general winner.

| File | SHA-256 |
|---|---|
| [Cases](../scripts/twelve-conversation.json) | a029d7b28755eb4147621fec729fdf5a6e3f3d251d73149d55af14266b7784ed |
| [Key](../tests/twelve-conversation-key.json) | c8b06481ac28f6726635e98ca6d4286b4a10c6f9a40240dabc5279cf279f4d27 |

## Run

Offline control flow and scoring with scripted responses and real local arithmetic, with no model requests

```sh
node --experimental-transform-types --test tests/twelve-conversation.cases.ts
```

Only after separate authorization for this live comparison and included usage

```sh
private=$(mktemp -d)
node --experimental-transform-types scripts/alpha-five-astra.ts twelve-conversation --send-synthetic-only > "$private/results.jsonl" &&
node --experimental-transform-types scripts/twelve-conversation.ts --score < "$private/results.jsonl"
```

The subsequent [live comparison](../docs/experiments/EXP-185.md) used only the two preselected model cases.

## Scripted rehearsal · 1 January 2027

`PRINT_CONVERSATION_FIXTURE=1` prints the offline totals. A scripted responder made 11, 4, 11 and 8 requests respectively in A, B, C and D across all three cases. All arms reached the expected branches and produced the expected fixture results. The conversational recall case used one request in D and four in A. The Spanish calculation required the arithmetic tool. The external action stopped for permission in every arm. A separate failure case stopped before the next request when the provider became unavailable.

The responder is programmed to recognize the cases. These counts verify routing only. The token fields are fabricated fixture values. There is no live model quality, token saving or speed result from this run. B took fewer calls than D in this rehearsal. Retain the single-agent comparator.
