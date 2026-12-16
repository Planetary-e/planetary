# 028 · One collaboration workflow for different objectives

15 December 2026 · Local prototype for synthetic data

## Context and alternatives

The visit rehearsal can verify a reliable exchange, but a venue checklist encodes much of the answer. Separate templates for each new problem would repeat that limitation. A single model with all the notebooks could solve some questions more easily, at the cost of pooling private information. Use that approach only as a control with invented records.

## Decision

Use [one state machine](../../src/collaboration.ts) for any short objective. The requester defines a private success criterion and the contributor describes an offer. The [browser](../../web/collaboration.tsx) uses the [existing deferred route](027-deferred-collaboration.md) with one enrolled peer. A generic availability category enables discovery. Inspect the signed offer after channel consent. Each owner can refuse the connection. Require separate approval of a single question and one answer with evidence. The requester records a private verdict. Either party can withdraw. [Decision 029](029-follow-up.md) adds one optional clarification before the verdict. A revision after the verdict requires a new exchange.

A person without an agent can instead receive the owner's exact question through a separately accepted test email thread. The requester reads the reply personally. The model cannot access mail. There is no automatic forwarding between these paths.

On a supported Mac, each owner can choose up to three active notes and ask the on-device model to check relevance or reason. Local planning uses the objective and success criterion. Fit assessment, contribution and synthesis require an explicit model grant on the corresponding disclosure and a fresh check for closure. A local suggestion has no authority to send, save, accept or select another participant. The contributor can explicitly copy a proposal to an empty editor, revise it and supply a source. The sender always reviews outgoing wording.

For questions involving three labelled alternatives, contributors can disclose an eligible set. A requester can independently evaluate the same question with their own selected inputs. Only after inference does [the comparison](../../src/choices.ts) intersect the two sets. The owner sees unresolved choices and can reject the result. The ordinary text path has no required labels or capability taxonomy.

[Local lessons](../../src/experience.ts) are owner-written changes to a method or a coordination convention, with evidence, verdict and a 24-hour limit. Each is a separate encrypted version. Select an earlier one or forget it. Saving a coordination convention and later applying it require both parties to opt in on their connection. The original enrollment must match. A note confers no authority to contact, disclose or run a model. Only its instruction is input to inference. Owners can retain their own process feedback after the task closes. There is no peer rating or shared history service.

### Optional review of two drafts

[EXP-026](../experiments/EXP-026.md) found repeated proposals in sequential handoffs. Offer [a private draft followed by reconciliation](../../src/reconciliation.ts) alongside the ordinary comparison. The first call sees only the objective, criterion, selected notes and personal method. Refresh the channel and check the participant, disclosure, notebook and lesson versions before comparing against an approved answer. Validate the local state again on completion. The second call can combine the proposals directly or look for a conflict first and request clarification. Direct combination is the initial selection within this optional review. Only a person can start a new exchange.

A requester can record which evidence to check first as an editable coordination lesson. Selecting a matching version sets a visible, overridable order. The preset controls the prompt order instruction once. A custom lesson remains untrusted context. Keep this optional while [EXP-027](../experiments/EXP-027.md) evaluates the strategy. The simulated reviewer in that study has access to synthetic evidence from both sides. The live application has no such reviewer.

## Consequences and review

The optional Mac worker and model-free review use the same commands and transport. The deterministic rehearsal remains available separately. The prototype supports one pair per workspace, one initial question, one optional follow-up and no direct external actions. It cannot verify human-written evidence, prevent deliberate copying or assure delivery during a partition. See the [walkthrough](../local-network.md#collaborate-on-an-open-objective), [limitations](../threat-model.md) and [experiments](../experiments/README.md). Revisit the default procedure after comparing genuinely open-ended outcomes, voluntary human teams and a separately metered frontier model.
