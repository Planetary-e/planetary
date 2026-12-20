# 086 · Learn a review procedure from mistakes

20 December 2026 · Research and optional Alpha 3 practice · [EXP-105](../experiments/EXP-105.md)

## Context

[Joint preparation](085-joint-preparation.md) can copy useful wording across projects. An owner may need to add a new condition, retire one or clarify which version applies. Blind acceptance would have produced six wrong shortlists in a harder synthetic trial. Existing methods can rearrange questions and intersect exact wording. Can an agent invent a better instruction for interpreting change?

## Decision

**Harness Evolution v9** introduces **Evolver v1**, a research role. Its input is a fixed synthetic error record, a description of available operations and a classification contract. It may invent two procedures in natural language, name a suspected cause, predict measurable improvements, propose a missing tool and supply four diagnostic questions. No menu of candidate procedures is supplied. Developers still design the task, examples, action vocabulary, feedback, controls and thresholds.

1. The [research adapter](../../scripts/evolver/frontier.ts) uses separate tool-disabled sessions for design and test authorship. A single automatic revision after rejection can read the original rejected procedure, its aggregate evidence and retired mistakes. The blind test author receives the task specification and domain instructions alone. The blind author and inventor use the same model family. Their errors can correlate.
2. The [trial](../../scripts/evolver/trial.ts) scores both procedures against 16 known examples on a fixed offline model. Select the most correct, then the least risky, then first proposed. Diagnostic probes cannot promote a method. The frozen procedure faces two separate sets of 24 and 32 examples. Neither test set contributes to selection. Revising consumes fresh test cases.
3. [Independent scoring](../../src/evolver.ts) requires strict improvement over the original classifier in each set and at least a tie with an explicit developer hint in each. Reject any newly risky answer against either control, missed ambiguity, or changed original training replay. Risk means keeping a list that needs changes, appending when rebuilding is necessary, or acting on an unresolved rule. Even a pass is a proposal for owner review. Existing errors can persist.
4. Only list and change enter the classifier as data. The only possible output is one of four labels. No procedure, model, diagnostic or test author can run generated software, override a frozen answer key, read a portfolio, authorize contact, edit a project or promote a method. Tools are design notes. There is no recursive revision or owner inference endpoint.

## Subsequent test

[EXP-106](../experiments/EXP-106.md) separates procedure authorship from execution. Both roles can use either model in isolated synthetic research. Each executor has its own unchanged baseline. The test compares four individual drafts and never installs them. This leaves the product authority and the original EXP-105 selection rules unchanged.

## Alternatives and consequences

Keep manual review and [v8](085-joint-preparation.md) in control. A short developer instruction may be cheaper. A second model or multi-call decomposition would change inference cost and complicate attribution. The [practice panel](../../web/evolver.tsx) displays frozen fictional examples and past model decisions. Closing it clears the practice response. It has no project commands.

Revisit deployment only with independently adjudicated outcomes on new projects, a clear advantage over simpler instructions, measured owner burden, a separate per-owner grant and reversible activation. A generated tool requires an independent isolation and evaluation decision.
