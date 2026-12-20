# 087 · One Evolver, separate procedures for each role

20 December 2026 · Research policy and read-only Alpha 3 evidence · [EXP-107](../experiments/EXP-107.md)

## Decision

Use the strongest reasoning model explicitly selected and permitted for method design. In the current synthetic research configuration this is GPT-6.3 Astra at high effort. This is a declared choice based on the available evidence. Planetary cannot rank every provider or assume the owner's account supports it. If that model is unavailable, skip evolution and retain the working procedures. Never delegate design to the target merely because it is available.

[Evolver v2](../../src/evolution-policy.ts) designs a separate change for each executor, task, reasoning setting and contract revision. Each design session receives only its own contract and synthetic development outcomes. An independent deterministic evaluator tests it on the intended executor against that same executor's original instructions. A changed scope, changed proposal or stale test reference invalidates replay. Require strictly more correct answers, zero previously correct answers lost and zero defined risky outputs even to request another independent test. No result authorizes adoption.

| Responsibility | Current assignment | Authority |
|---|---|---|
| L0 enforcement | Local application code | Controls consent, scope, expiry, revocation, state and actions. Outside the search space. |
| L1 routine routing | Local Gemma, fast profile in this trial | Suggest which step is appropriate. Cannot contact or spend. |
| L3 planning | Astra high in isolated research | Suggest a plan. Cannot commit resources. |
| L5 Evolver | Astra high in separate isolated sessions | Propose an instruction for either role. Cannot alter tools, tests, permissions, model selection or itself. |

## Rationale and limits

In [EXP-106](../experiments/EXP-106.md) Gemma's drafts suppressed clarification in all 12 ambiguous cases when followed by Astra. Sharing one instruction across models, optimizing an aggregate score, or letting the cheapest model write the whole harness are poor defaults. A stronger designer can still fail. Record each executor's gains, losses, risky answers, latency and use separately. Prefer a local algorithm when an exact solution is easy.

This refines [Decision 086](086-semantic-evolver.md). Keep earlier experiments reproducible, including Gemma-as-inventor controls. The new design workflow has no Gemma author path. Existing deterministic learning procedures continue independently. No production service reads a developer login. [Alpha 3](../alpha-3.md) shows a frozen comparison and keeps its existing rules and optional local second opinion.

The broader prototype already uses local Gemma for [intake and routing](../../src/dispatch.ts), [question selection](../../src/precontact.ts), [assessing fit](../../src/applicability.ts), [capability suggestions](../../src/capabilities.ts) and [drafting and synthesis](../../src/team.ts). Actual discovery and delivery use the existing network integration and local permission checks. Earlier prototypes also use Gemma for more demanding reasoning. Preserve those paths. This decision describes how to improve each role progressively, with routing and planning as the first two targets.

Before personal deployment require a supported owner-authorized adapter, separate grants for design and execution, budget accounting, continued local operation when disabled, new evidence on each intended configuration, an inspectable proposal and reversible adoption. No sharing of real owner observations has been authorized.
