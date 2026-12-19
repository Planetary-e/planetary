# 061 · Offline Gemma for the personal assistant

19 December 2026 · Mac prototype · Supersedes the application engine in [Decision 030](030-offline-qwen.md).

## Context and alternatives

In [EXP-042](../experiments/EXP-042.md) Gemma 4 E4B at high effort produced 11 usable plans on 18 feasible briefs. Qwen3.5-4B produced nine, and Gemma 4 E2B seven. E4B and Qwen each recognized four of six withdrawals. E4B used 5,159 MiB peak sampled worker memory against Qwen's 3,435 MiB. The earlier [quick pair trial](../experiments/EXP-041.md) also exposed false holds. A pooled score alone cannot predict team performance.

## Decision

Use the [pinned Gemma 4 E4B IT Q4_K_M weights](../local-network.md#local-gemma-setup) in the existing offline llama.cpp worker for approved personal planning, semantic note comparison, delegation, capability review, wording, fit, collaboration and team synthesis. Keep the existing effort settings, deadlines, cache isolation, 16,384-token context and structured output checks. Keep manual work available if the worker fails. No remote fallback, client-selected model, tool access or automatic grant. Discovery embeddings, relay selection and delivery remain independent of inference.

The owner sees the engine before opting in. The disclosure's model field carries the specific model ID or false. A legacy true on a queued message is reduced to manual use and cannot authorize team processing. A restored workspace requires the current ID for model access. Both endpoints should update before exchanging new approvals. Earlier nightly authorizations lapse on the next catalogue read. Existing observations and prior suggestions retain their original scope. A new review requires a fresh owner decision.

## Consequences and review

Keep the Qwen reference weights and recorded studies separate. Compare the models on the same twelve goals in [EXP-076](../experiments/EXP-076.md). Measure exact outcomes, unsupported decisions, availability checks, token use and latency. This comparison covers a constrained task. Reassess the choice after fresh open-ended cases, missed withdrawals, false holds, memory pressure or unacceptable interaction latency. An engine change must never convert a prior refusal or approval into new permission.
