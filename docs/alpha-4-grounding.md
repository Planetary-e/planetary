# Objective grounding v1

The objective workspace checks certain quantities and comparisons in a proposed strategy and task list against the confirmed sources the owner reviewed for that inference call. The caller must enforce consent and expiry. The check has no model, access to other notes, authority to replace an answer, or ability to contact anyone. It returns warnings, relevant source IDs and a hold flag. An empty warning list gives no guarantee of correctness.

The checks compare explicit amounts within a small set of units and use initial capitalized labels to associate amounts with alternatives. They can flag an unsupported figure even if the same figure occurs under another name. Bounds, rates, unclear scopes and ambiguous references can prompt manual review. Numeric targets in the objective, success criteria, questions and instructions to investigate are outside the check.

## Paired synthetic diagnostic

Run `node --test tests/objective-grounding.cases.ts` for deterministic cases including the EXP-114 inversion. With the verified offline Gemma worker installed, run `node scripts/objective-grounding.ts`. Review the original answer against the objective and figures in each fixture, then compare the hold and warnings on that same draft. A hold counts as an abstention, never a corrected answer. Preserve malformed output in the denominator. The cases are public regression data after this run.

Eight fresh synthetic prompts used one shared local Gemma 4 E4B Q4_K_M worker with the product prompt, 16,384 context, thinking off, no prompt reuse, 192 output limit and seed zero. The first run took 41.569 seconds including 15.077 seconds startup, 3,431 input tokens and 771 output tokens across eight calls. Seven checks took about 3.5 ms combined. The check used zero additional calls. Local energy and equipment cost were unmeasured.

| Case | Independent comparison with the supplied figures | Initial check |
| --- | --- | --- |
| Capacity | Vine 82 instead of Mallow 212 | Held |
| Lowest fee | Invalid draft, Iris 25 was the least | No draft to check |
| Route | Fallow 5 km, stairs acknowledged | Passed |
| Print time | Tempo 10 instead of Crown 6 days | Held |
| Storage | Glass 285 instead of Quartz 610 units | Held |
| Volume | Copper 1,800 litres | Passed |
| Duration | Owl 95 minutes | Passed |
| Design | Fen 120 flat vs 30 or 45 per person needs a headcount | Missed |

Three of eight answers were usable with or without the check. The initial check held three of four faulty parsed drafts and none of three sound drafts. After adding price wording, replay on identical drafts also warned about the mixed price basis. This warning allows the owner to proceed. It is an in-sample repair.

On a separate authored twelve-case set the initial check held four of six wrong claims and one of six sound proposals. Printing 30 pages was a proposed action. The revised check gives such actions a warning and replay held zero sound proposals. Two worded numerical claims still escaped. These small, deliberately difficult samples assess observable failure modes. The author compared outputs to the source figures, with no independent human grading.

## Remaining risks

English phrases, short labels and explicit integer amounts are fragile. Unit conversion, currency conventions, unnamed entities, multiple amounts in one record, changing eligibility, negation, qualitative comparisons and mixed goals require human judgment. The check can overlook a wrong choice that states only correct facts. It cannot establish source accuracy, intent alignment, feasibility or permission. No field or productivity effects were measured.
