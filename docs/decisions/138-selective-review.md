# 138 · Measure the value of reviewing the same draft

27 December 2026 · Research only · Extends [137](137-first-decision.md)

## Why

The four private reviews in [EXP-168](../experiments/EXP-168.md) accounted for about 89% of the additional tokens compared with direct Astra. Grading the final answers alone left us unable to tell whether those reviews had fixed an error. Repeating the task with a fresh first call can change the draft before the Reviewer sees it.

## Decision

Use the existing project dispatcher and Judge. The model can ask for verification, defer, propose text or request work. The host can require additional review of a proposed composition. Its decision uses separately graded performance for the same model, effort and version of the method, together with length limits and bilingual caution cues. The regular edit evidence remains separate. These checks are hand-written. The model supplies the candidate and the proposed route. No additional inference call is made to estimate confidence.

Only a host-injected synthetic rehearsal can use this policy. No ordinary application setting or incoming message can populate the profile. The research profile cannot qualify a Mac route at provider-default effort. Removing the short profile or appending a failed observation restores review for compositions. Removing the injected strategy restores ordinary dispatch. Authorization, disclosure, cancellation, action review and the handling of recurring work remain outside the shortcut.

For [EXP-169](../experiments/EXP-169.md), reuse each identical inference request within one synthetic example only. Reject a diverging replay. Count original calls once and reconstruct each policy's cost from the calls it needs. Preserve the unrevised candidate for blind scoring, even if the Reviewer subsequently asks for changes. Distinguish fixing an error from rewording a correct answer.

## Limits

The additional checks apply to compositions. A mistaken edit label can bypass them. The cues miss some spelled-out counts and cannot identify all ambiguous wording. An omitted qualification may leave no textual warning at all. The Reviewer is a separate call to the same model and may repeat the mistake. Passing a small calibration sample is insufficient for automatic activation. A changed rule needs a new version, fresh calibration and a new evaluation. No cross-model or production qualification follows from this rehearsal.
