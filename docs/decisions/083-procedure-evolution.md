# 083 · Learn reversible procedures for private checks

20 December 2026 · Alpha 3 local preview · [EXP-102](../experiments/EXP-102.md)

## Decision

**Harness Evolution v6** can change which two private requirements an owner checks first. The owner still decides what is true and what to do. The people contributing through Resonance and email receive no additional requests. The ordinary order stays the default. Keep [v5](082-verified-checks.md) available separately.

A first owner can already find out that a proposed workshop is impossible because the equipment is missing. Could a procedure learned from previous reviews surface that fact earlier? Success means settling this option within two answers, with fewer avoidable misses and no extra questions. No result here establishes whether the workshop occurred.

## Research choices

The following adaptations use a single bounded workflow. The references motivate design choices. Their published performance does not transfer to Planetary.

| Inspiration | Implemented | Boundary |
|---|---|---|
| [Hermes skills](https://hermesagent.com/docs/user-guide/features/skills) | Inspectable procedures, applicability, evidence, versions, stop and delete | Only within one owner's short grant |
| [GEPA](https://arxiv.org/abs/2507.19457) and [Meta-Harness](https://arxiv.org/abs/2603.28052) | Diagnose misses, search combinations, recombine conditional branches, retain candidates, try an isolated frontier proposal and one round of feedback | Fixed selectors and conditions. No arbitrary code or raw owner traces |
| [Darwin Gödel Machine](https://sakana.ai/dgm/) | Reuse alternatives from an earlier generation and re-evaluate them against a fresh cohort | At most two versions. No self-modification of the host |
| [Exo](https://arxiv.org/abs/2611.00463) and [Adaptive Auto-Harness](https://arxiv.org/abs/2606.01770) | Separate proposals, validation, activation, monitoring and rollback | Permissions, scoring, budgets and editing remain in trusted code |
| [CoEvolve](https://arxiv.org/abs/2610.33539) | Compare alternative action sequences on the same authorized observations and bound the effects of missing answers | No cross-owner learning or attribution of team outcomes |
| [RuHarness](https://arxiv.org/abs/2610.36826) and [continual learning evaluation](https://arxiv.org/abs/2610.25858) | Generate extra order tests with preserved labels, test reversal and return, retain a fixed objective | Diagnostic variations reuse evidence. No autonomous change of correctness criteria |
| [Evaluation of harness evolution](https://arxiv.org/abs/2607.12227) | Separate simple controls, memory, search, model contribution, exposure to labels and deployment | The local and frontier search budgets differ |

## How a version qualifies

1. A separate opt-in covers future standalone lists of three to six requirements for up to 24 hours, shortened by participating evidence and project deadlines. Collect eight resolved reviews. A confirmed failure can end a review early. Record unanswered items as unseen. A pause provides no lesson. Never ask for additional labels to train.
2. The [interpreter](../../src/procedure.ts) considers 64 ordered pairs of position and topic selectors. It can combine two different pairs under one condition about external confirmation, urgency, stale evidence or list length. Both branches need at least two training examples to be generated locally. Consider the best unconditional candidate, one reviewed synthetic proposal and up to five archived parents. Fitting favors resolution, avoiding losses, explicit categories and fewer questions.
3. Freeze the candidate before four later reviews. On **each** set require support for each branch, at most one known avoidable miss, no lost successes under cyclic shifts and no paired loss or additional aggregate questions against original order, both ends, reverse and the fitted unconditional rule. Require a strict resolution gain against each distinct control. Permit equality with the same fitted unconditional rule. For unseen answers, give a different control the benefit of every uncertainty and credit the candidate only for known blockers. These are conservative bounds. Four later reviews give weak statistical evidence.
4. Only the exact ready generation can be approved in the current revision. The separate automatic option authorizes passing versions for this trial. The rehearsal always requires manual approval. Do not mix with other question-order trials. Apply only to a new eligible list in the same phase with unchanged urgency. Keep original order if the chosen categories are absent or there are more unclassified items than in training. This count cannot recognize every unfamiliar situation.
5. [Monitor](../../src/evolution.ts) subsequent reviews. If both selected checks passed and another failed, withdraw immediately even with remaining unknowns. A complete all-positive list cannot be settled within two answers and supplies no reason to reverse. A second version requires eight fresh reviews and four more prospective checks after withdrawal or rejection. Stop after two failed versions or 32 recorded reviews. A previous version never silently reactivates.

## Authority and limitations

Only the two indices can change. Eligibility, rank, facts, dependencies, deadlines, external recipients, permission checks and the decision remain outside this interpreter. The same guidance function supplies and validates the displayed question. No candidate can read files, call a model or network, execute programs, grade itself or authorize a send. No credentials enter the preview.

Encrypted owner storage uses format 9 and reads earlier formats. Trial schema 3 stores categorical observations, answer states, context flags, slot references, trial status, procedures, comparisons and times. The trial adds no raw claims. Normal project evidence has its own lifecycle. Replacing an offer detaches its slot and retains categorical history under the original grant. Correcting or removing tracked evidence, revising a tracked project or erasing the workspace clears the trial. Stopping disables it and leaves inspection available until deletion or expiry. The owner download omits trials but can include private project checks. Connected views omit the trial and reject trial commands.

Keep this optional. Ordinary short reviews did not establish sufficient evidence to adopt any version in two synthetic cohorts. The next comparison should estimate the value of a **prospective, owner-approved** comparison of actual question orders with incomplete evidence. Do not widen consent, relax the test after seeing results or gather unused facts to manufacture a win.
