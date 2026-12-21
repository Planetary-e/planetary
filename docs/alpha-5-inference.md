# Alpha 5 inference and capability audit

[Two-claim checks](decisions/107-conditions.md) use the saved Gemma quick or 256 profile on eligible inputs after explicit approval. The optional split prompt uses one call, with the same 192 or 448 total generated-token ceiling. Local software interprets the labels and can ask the owner about one missing detail. [EXP-127](experiments/EXP-127.md) compares whole and split decisions and replays other assignments offline.

[Preflight advice](decisions/106-preflight.md) runs in the browser with zero inference calls. It uses the owner's existing assignment. [EXP-126](experiments/EXP-126.md) separately evaluates two Gemma budgets and Astra high on the same fictional inputs. Neither the Astra session nor the simulated changes of budget are product routes.

[Reader qualification](decisions/105-reader-qualification.md) adds two local calls per explicit comparison, each on the same plain evidence. A subsequent approved quick lookup takes one local call. The app has no subscription path. [EXP-125](experiments/EXP-125.md) reports warm policy replays, an isolated Astra reference and a separate cold diagnostic.

[Task map v1](decisions/104-task-requirements.md) links the owner and Memory Evolver to historical results by task, model and reasoning budget. It runs locally with zero inference calls. Unmeasured configurations remain unknown. No qualification can grant permission.

[EXP-124](experiments/EXP-124.md) adds a synthetic reference using Astra high with a separate session for each reading. In the product the optional second reading uses the same assigned local model and budget in a fresh worker. Both invocations share a 120-second deadline. Any approved optional fields are repeated exactly.

[EXP-120](experiments/EXP-120.md) compares local readers and a separately authorized Astra reference. The CPU profile and subscription CLI are research controls. Neither is an owner option. No background escalation or provider access was added.

## What runs

The baseline is Git main 6d242a1. The [Alpha 2 inventory](inference-audit.md), [experiments through 089](inference-experiments.md) and [experiments index](experiments/README.md) remain historical evidence. This supplement covers the owner application and distinguishes the attached research harnesses. The new resource selection applies only to objectives. Earlier experiences continue to use their existing contracts.

| Entry | How it works | Generative calls per owner operation |
|---|---|---:|
| [Workspace](../src/objective/workspace.ts), home and report | Source and word overlap, filtering, chronology, correction, dependency cues, contact eligibility and ranking, expiry, tasks, typed costs, exact conflict and outcome checks | 0 |
| [Memory writer](../src/objective/writer.ts) | Memory assignment, speaker and one excerpt only. Validates verbatim spans. Owner supplies classification, use, replacement and deadlines. | 0 manually or 1 approved suggestion |
| [Memory lookup](../src/objective/memory-reader.ts) | Memory assignment, question and up to four current texts. Source labels, eligible topics, or topics and saved headings only with per-lookup approval. Deterministic heading capture makes no inference call. Omitted matches can be inspected without inference. Report a copied excerpt and references or hold. | 0 manually, 1 approved read or up to 2 with an explicit second reading |
| [Memory Evolver](../src/objective/memory-evolver.ts) | Learn ranking weights or a threshold for topic context. Compare ordinary and proposed answers on later questions. Approval, expiry, withdrawal and erasure. | 0 for ranking or teaching, 2 sequential local calls per approved topic comparison |
| [Focus](../src/objective/selection.ts) | Optional question and objective weighting after permission and status filtering. Exact texts only. | 0 |
| [Work check](../src/objective/review.ts) | Criterion, objective or matching follow-up question, one submitted work and up to eight owner-selected texts. Copied span validated. | 1 after approval |
| [Offer check](../src/objective/review.ts) | One requirement and one currently available public skill. Both checks use the local dependency assignment. No outreach. | 1 after approval |
| [Review need](../src/objective/dependency-model.ts) | Exact goal and criterion. Three categories and an optional copied span. An advisory classification can be corrected. | 1 after approval |
| [Draft](../src/objective/reasoning.ts) | Goal, success criterion, optional explicit scope and up to eight confirmed texts. Select a plan with tasks or an example and trial. | 1 after approval |
| [Follow-up](../src/objective/workspace.ts) | Memory assignment when focused, otherwise draft assignment. Separate question and project, same constraints, current project evidence or explicitly widened scope. One answer with advisory trial. Does not become knowledge automatically. | 1 after approval |
| [Evidence check](../src/objective/grounding.ts) | Limited arithmetic, rankings and matching statements, plus declined-name and direct-action filters in the workspace. No general factual verifier. | 0 |
| [Reminder learning](../src/objective/learning.ts) and [step learner](../src/objective/procedure.ts) | Local search for check permutations and constrained slot extraction. Later prospective match, version approval and withdrawal. No gradient updates, code execution or new permissions. | 0 |
| [Contributors](../src/objective/contributor.ts), [mail](../src/objective/letters.ts) and [reviewed session](../src/objective/consultation.ts) | Scripted public listings and peer outcomes, temporary SMTP and optional sender-approved test frames via local Resonance. Mail and paired responses excluded from model input. | 0 |
| [Earlier owner view](../scripts/first-owner.ts) | Separate approved numeric review through [owner router](../src/owner-router.ts), [tool choice](../src/tools/judge.ts) and [advice](../src/tools/advice.ts). Installed tools, arithmetic, semantic dialogue rules, personal feedback, approvals and rollback run locally without generation. | 0 by default, one optional local job per selected review, choice or advice submission |
| [Earlier collaboration](../src/team.ts), [dispatch](../src/dispatch.ts) and [verification](../src/verification.ts) | Legacy standalone roles, loop limits and local embedding paths remain as in the older inventory. A joint draft can add reflection and revision. | Separate launchers, none on the new objective path |

**Development and research.** Development agents wrote software, participant scripts, cases and some grading logic. They are unavailable to the installed owner. EXP-090 through 104 cover private preparation, timing, outcome signals and checklist controls. EXP-105 through 113 exercise procedure invention, crossed generators, tool proposals, testing and local execution. Historical authorized CLI sessions used synthetic prompts and their own measured authentication and usage conditions. Their frozen procedures can be replayed as data. No user login, tool authority or live frontier request is inherited. EXP-114 through 116 introduce the objective paths above. For a reproducible source inventory including wrappers, inspect the pinned revision with

```sh
git grep -nE 'startGemma|startQwen|startStudyCandidate|startBudgetStudy|[.]choose[(]|[.]embed[(]|codex exec' 6d242a1 -- src scripts
git diff 6d242a1 -- src/objective scripts/first-owner.ts src/first-store.ts
```

Source occurrences are not execution counts. Where no measurement exists, latency, success, retries and cost are unknown.

## Current ceiling and measurements

The [local registry](../src/objective/engines.ts) dispatches on the authenticated owner's drafting, checking and memory assignments. The [sandboxed launcher](../src/qwen.ts) checks pinned weights and runs a separate local llama.cpp process with a loopback interface. Gemma 4 E4B IT Q4_K_M was 4,977,171,584 bytes and Qwen 3.5 4B Q4_K_M 2,740,937,888 bytes here. Model availability is checked at invocation. Gemma quick and Qwen request thinking off and at most 192 generated tokens. The default Gemma memory setting requests 256 additional tokens, 448 total. The deliberate setting requests 768 additional tokens, 960 total. Context 16,384, seed and temperature zero, no prompt reuse. Prompt construction, schema checks, stop checks and rejection of truncation are shared. Each owner call has a two-minute outer ceiling, potentially shorter due to source expiry, worker settings or cancellation. The combined budget cannot establish how many tokens were spent reasoning. No hidden reasoning is saved.

A deterministic policy, separate job choices, one worker at a time and no implicit second call are sufficient for this release. No access to paid inference or an owner's online accounts. Failed operations may consume local resources without a recorded usage receipt. See the [matrix](alpha-5-matrix.md) for per-method tokens, startup time, measured RSS, latency, amortization, scoring errors and the Pareto comparison. Device energy and monetary break-even are unknown. See the [provider assessment](alpha-5-providers.md) for remote possibilities and excluded authentication methods.

## Proposed extensions

A model endpoint remains an inference service with no tool or contact authority. Require a trusted adapter with immutable identity, processing location, model, input classification, per-job byte and token bounds, timeout, cancellation, maximum charge, retention and receipt. Resolve the specific endpoint and validated capability before approving an exact payload. Never trust a browser-supplied server address, process path, grant, price or provider credential. Exclude peer material. Abort on changed scope, expired or reused approval, unsupported output bounds, missing quota guarantees or revoked identity. An owner-controlled remote server remains a disclosure. A distributed job would require explicit recipients and independent consent for each projection.

The immediate choices are no model, the pinned local workers and mixed local assignments. A deterministic withdrawal or dispute preempts further action. Suggest other people only for owner review. Retrieval, clarification and a previously verified method remain separate from generation. Automatic high reasoning, cross-owner inference, learned escalation, subscription/API adapters, general long-running model loops and remote deployment remain proposals. No automatic quality or latency optimization has earned promotion.
