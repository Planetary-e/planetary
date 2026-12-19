# 071 · Harness Evolution v1

19 December 2026 · Optional local prototype

## Context

The private agent shows related notes in notebook order. The first match can be a distraction. A person may want a learned order while retaining every warning, the ability to omit a note and the option to work without a model.

## Decision

Limit the first procedure change to ordering visible, authorized matches for the latest message. The owner opts in and can name the most useful note once per distinct message. The [process](../../src/harness.ts) compares notebook order against topic overlap, matching note category, and overlap with a category tie breaker. Ties within an order keep the original position. Earlier unrelated matches stay in place. The other parts of reflection and all input selections are unchanged.

Each choice records which methods would have put it first. Select the most paired wins with zero losses on two labels, resolving ties by the sequence above. If none qualifies, start a new pair. Freeze the candidate for two later labelled messages. Require a gain and no loss again. Show the comparison, limited evidence, review cost and risk. Only the owner can adopt. Keep the original and the decision history, including rejected proposals, during this view. On a subsequent rated loss against the original, restore it and pause. The owner can restore anytime or clear the whole exercise. There is one active change at most. A skipped rating is no evidence.

The [view](../../web/recall-order.tsx) keeps scores in memory. It remounts on changes to workspace, notebook revision or eligible note identities. Closing, switching away, clearing the conversation or disabling recall drops the exercise. Existing notebook refresh and expiry checks still apply. Ratings use the current view and refuse to keep a result past the earliest expiry. This is a local display, with the same refresh interval as note recall. There is no API for changes, no persistence, model input, new authority, mail processing, execution of generated code or cross-owner learning.

## Alternatives and consequences

A fixed ordering has no teaching burden. [EXP-088](../experiments/EXP-088.md) tests that simpler alternative directly. Keep the default unchanged. Model modification and durable methods would introduce new consent, deletion and migration obligations. Require stronger evidence before extending this to agent decisions. Distinct phrasing does not prove independent evidence. One loss can discard a useful rule, while unreported regressions can go undetected.

## Revisit

Compare with an equally informed fixed rule, ordinary manual choice and fewer requested corrections on new objectives. Require lower total effort with consenting people before broad adoption. Any longer retention needs a separate owner decision and explicit handling of corrections, expiry, revocation and rollback.
