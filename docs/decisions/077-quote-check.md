# 077 · Check prices and capacity before a recommendation

19 December 2026 · Alpha 3 local preview

## Context

[EXP-095](../experiments/EXP-095.md) found that correcting one simulated participant could expose errors in another. The earlier product enforced a spending ceiling on an entered total. A person had to add mandatory fees themselves and could not set a minimum reach. A model could suggest a choice the deterministic ranking would exclude.

## Decision

**Quote check v1** validates a confirmed base cost, mandatory fees, available budget after reserve and minimum reach. Whole euro inputs and reach must be within 0–100,000, including the total. Costs of earlier offers are inclusive. Itemized offers require an explicit fee, including zero. Blank fees cannot be submitted. The owner checks the source and still decides whether to accept the offer as evidence. An over-limit quote can be recorded for comparison without qualifying for selection. It reopens the decision and clears a saved group choice for that project. Keep the prior reach, price and order tie breakers.

Apply the same rules in the private brief, optional local review, temporary contact check and connected shortlist. The group receives the reviewed question and option labels only. The owner can change a minimum after the shared review ends. Old builds cannot enforce a nonzero minimum. Use a distinct authenticated portfolio format while one is present and retain read support for prior formats. After removing every minimum, any saved group choices still require the format from [075](075-outcome-memory.md).

**Owner router v2, private comparison** sends only eligible letters, total costs and reach to an explicitly requested local review. A new request scope binds this smaller input. A model cannot add an alternative, decide, spend, send or save. Show usage and a disagreement warning if its selection differs from the current deterministic best. Skip inference on empty shortlists. The original numeric prompt remains available to the historical study only.

## Alternatives and review

Use direct arithmetic for known amounts. An agent can help interpret language but cannot certify a price or a volunteer's availability. A blanket hold on every offer when one quote is incomplete would suppress otherwise verified choices. Exclude the incomplete option instead. Do not silently interpret an unavailable fee as zero.

[EXP-096](../experiments/EXP-096.md) measures exact eligible sets, joint choices, incorrect selections, holds, recipient requests and model usage. It includes a controlled vocabulary checklist usable by either workflow. Prefer explicit checks on this narrow task. Revisit language assistance after testing independent descriptions, uncertainty and corrections. Validate effort with people under [076](076-coordination-effort.md) before claiming savings.
