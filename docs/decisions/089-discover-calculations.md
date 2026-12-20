# 089 · Find missing calculations in mixed experience

20 December 2026 · Harness Evolution v15 · [EXP-109](../experiments/EXP-109.md)

## Decision

Extend [Decision 088](088-owner-tools.md) with a research path that can identify the missing calculation itself. Keep three decisions separate. What work recurs? What calculation would solve it? Which tool, if any, fits this new request?

- **Toolsmith v2** receives an interleaved fictional history in an explicitly authorized, isolated research session. It can group examples, decide to abstain and propose short integer expressions with provenance. Measure exact evidence groups, erroneous proposals, held-out agreement, design time and tokens. Its role ends at proposal.
- **Tool runner v3** accepts a separate bounded language for these arithmetic expressions. Measure incorrect answers, rejections and execution time. It shares the existing worker limits. The earlier volunteer tool format, import validator, library and sharing permissions are unchanged.
- **The owner** chooses one of six reviewed calculations and supplies the inputs in the standalone [Alpha 3 interface](../alpha-3.md#everyday-calculations). There is no model call. No router or generated instruction may select the operation on the owner's behalf. A local Gemma experiment showed frequent abstention and an erroneous suggestion.

## Trust boundary

The research command has three fixed synthetic inputs. It cannot consume an owner history, arbitrary prompt, filename or executable from the product. Raw proposals remain research artifacts. The owner app offers only a reviewed catalog with independently defined field order, units, range limits and result checks. No implicit installation, subscriptions, network delivery, changes to memory or relationship learning. Adding a new family still requires an engineer to review its meaning, validate a scoring rule and integrate an independent certificate.

The owner endpoint accepts an operation identifier and exactly four finite nonnegative whole numbers. Existing authenticated session, origin, revision, abort and expiry checks apply. Requests cannot supply code or a new operation. Only a fixed expression and numbers reach the worker. Limit the expression to 20 tokens and 100 characters, inputs to 100,000 or less, a worker batch to 128, and each user calculation to one row. The instruction set has four input slots, zero, addition, subtraction, multiplication, min, max and ceiling division by a positive integer. Require safe integer intermediates. No dynamic evaluation, loops, tools, network or file instructions. A separately implemented local condition must hold before showing a result. For example, an equal contribution must cover the amount due and one euro less per person must fall short unless the answer is already zero.

## Alternatives and review

The simpler local search matched all generated formulas once given the correct groups. With unlabeled examples it sometimes grouped unrelated requests that shared an output. A word-based control recovered some missed groups. A combined rule failed on the final mixed history. This supports investigating semantic grouping, with modest evidence from one confirmation history. It provides no economic case for repeated frontier calls or arbitrary code execution. Hand-written arithmetic remains faster.

Keep the six examples as inspectable, optional local tools. Keep the two confirmation families in research. Revisit automatic routing after prospective tests on independent requests, including when to decline. Revisit owner-specific discovery only with explicit data selection, a private local alternative, measured review burden and independent tests against simple methods. Human benefit remains unmeasured.
