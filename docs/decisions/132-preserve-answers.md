# 132 · Preserve answers when suggesting record views

26 December 2026 · Synthetic preview · Extends [130](130-tool-library.md) and [131](131-record-views.md).

## Context and alternatives

In [EXP-159](../experiments/EXP-159.md) direct answers and building a reusable program had different success criteria. The study could stop a build before review. Requiring software to obtain an answer penalizes one-off work. Using another model or a separate background conversation for every potential tool adds latency, disclosure and cost. A spreadsheet is sufficient when a person already has the desired filter.

## Decision

When the latest three authorized messages each contain a structured batch, prefer answering the current question. The existing Reviewer can optionally compose one literal record filter as feedback on an accepted answer. It may decline. Host code constructs a bounded view with the original fields and no guest access, arbitrary code or saved rows. It replays the filter on the three distinct inputs and requires the complete ordered identifiers in every reply, including the current one. The explicit empty result NONE must not collide with an identifier. At least one included and one excluded entry are required across the batches. Historical consistency cannot establish truth.

An absent or invalid optional suggestion is discarded without retrying or replacing the accepted answer. Actual review failures and cancellations retain their usual handling. The reviewer itself can still fail, and a suggestion can add tokens. Existing scalar shortcuts and explicit software requests keep their own contracts. No background provider call, automatic installation or model switching is added.

Only the existing eligible history can participate. The local inventory blocks a pending offer, a same-name update, a duplicate filter on the same schema and more than eight installations. Other installed tools need not suppress unrelated views. Previous expiry, revocation and approval rules apply. New evidence does not authorize onward sharing. The owner can inspect the literal condition, decline, approve, pause or remove the tool.

## Consequences and review

The initial parser accepts a single JSON array of flat records inside each message. After EXP-161 we added a plain comma-separated suffix with single-word cells to the same parser. The composer collapses line breaks. Only complete equal-width rows with simple headers qualify. The chat text, disclosure route and private spreadsheet path are unchanged. Existing data types, text limits and the five-field grammar apply. Free prose, natural-language explanations of the result, nested data and inconsistent columns should usually leave no view. A verified filter does not automatically apply to a new intention. Revisit after independent tests of less structured work, changing meanings and real owner burden. [EXP-161](../experiments/EXP-161.md) separates immediate answers, offers and held-out execution.
