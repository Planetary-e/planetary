# 107 · Check material conditions before relying on an answer

Alpha 5 synthetic preview · 21 December 2026 · [Owner guide](../alpha-5.md#check-two-claims-separately) · [EXP-127](../experiments/EXP-127.md)

## Why

[The previous study](106-preflight.md) showed that a model can copy a
literal quote yet omit a restriction. Wording alone sent too much work
back to the owner. A general ranking of models leaves the owner guessing
about the kind of mistake to look for.

## Decision

Add an **optional second opinion** inside the four existing owner flows.
Ask what supports each of two claims, using the same evidence in a single
local model call. The owner can compare the claims manually without making
that call. Where the work or request contains exactly two short sentences,
the form starts with those sentences for editing. This convenience does
not infer which requirements are material. Otherwise the owner supplies
the two statements. There is no requirement to use this experiment.

The [local decision rule](../../src/objective/conditions.ts) selects a
single clarification only when the model finds one condition supported and
the other unknown. A contradiction or two unresolved claims call for
checking the evidence. A positive opinion still requires owner verification.
A syntactically invalid answer cannot count as support. A model can be
confidently wrong. Silence, an answer or agreement between models cannot
grant authority.

| Owner surface | Permitted evidence for this separate operation |
|---|---|
| Remember a statement | One typed excerpt. Validate the speaker locally against withdrawn participants. Exclude the separate speaker field from inference. |
| Look up a fact | Three plain confirmed project facts displayed for the current question. No expanded scope or second reading in this form. |
| Check the actual work | Two or three confirmed project facts selected by the owner. Only the two displayed claims enter from the work. |
| Would this offer help? | One current matching offer. Never include a private reply, history or separate contact name. |

Each evidence string and each distinct claim must fit in 170 characters.
A name in the approved text remains visible to the model. The node checks
the active project, supplied identifiers, exact text, participant withdrawal,
expiry and processing choice before starting one call. Record checks use
the current eligible project pool. The check does not retrieve more notes.
Attributions, saved headings and topics cannot extend the approved evidence.
The normal deadline and cancellation guards apply. Inspect
[the command handler](../../src/objective/workspace.ts) and
[the browser control](../../web/condition-check.tsx).

Use the owner's saved local assignment only. Gemma quick and Gemma 256 are
the tested local profiles. The memory setting applies to writing and
reading. The dependency setting applies to review and matching, where only
quick is selectable among these two. Other profiles and manual mode retain
their existing paths. There is no implicit budget increase. Approval covers
one displayed operation. No automatic retry, cloud account, invitation,
workspace fact, learning event or additional permission follows. Persist
aggregate usage only. Result visibility ends at the next workspace change
or after five minutes. Clear unsaved drafts separately.

## Choosing an executor

The shared task map gives credit for a contrast pair only when **all four
claim judgments** are correct. A profile that passes all six pairs earns a
recommendation for replication on this exact test. The primary research
metric also reports the less stringent combined verdict. A model can give
the right combined answer for the wrong reason. Evidence from a different
prompt, profile or task cannot establish suitability.

Alternative routes in the [replay](../../scripts/alpha-five-limits-report.ts)
use historical role priorities or an unresolved condition. The experiment
compares role-based allocation with equal expected reference use under
random assignment. The hypothetical targeted reference receives both claims
and the evidence. The offline scorer consumes only one of its answers.
This is no evidence for a reduced-disclosure protocol. No actual product
route calls Astra. Compare against a stronger reference on pinned fiction
without borrowing credentials for owner use.

## Review criteria

Before automating delegation require fresh owners, evidence of net benefit
after preparing claims, a comparison with the owner's actual unaided
decision, controls for unrecognized mistakes, and a separately supported,
authorized provider path. Keep deterministic scope and authority checks
outside learned routing. A change to this experiment must leave the
ordinary owner workflow usable.
