# 112 · What must work without an inference provider

22 December 2026 · Design requirement · [Local synthetic acceptance](../experiments/EXP-135.md) passed · [Owner recovery preview](113-owner-recovery.md)

## Context

[Owner choice](002-models.md), [local control of reasoning](050-sovereign-reasoning.md) and [personal continuity](097-personal-continuity.md) support [the People’s Network](060-peoples-network.md). A choice of models means little if losing a subscription also costs someone their projects, contacts or ability to cooperate.

## Decision

The **sovereign core** is the part of each personal node that must work without any model or inference account. The owner can run it on a device or a server they control. A person using ordinary email needs neither a node nor an agent.

| The owner and their node retain | Assistance a model may provide with permission |
|---|---|
| Identity, keys, authentication, recovery and an audit of actions | Explaining a recovery step |
| Projects, commitments, source records, corrections and the authorized history of each relationship | Interpreting a document, suggesting a memory or identifying a conflict |
| Choosing an inference route, limiting cost and selecting exactly what may leave the node | Estimating difficulty or recommending a method |
| Discovery, mutual connection, recipient selection, messaging and withdrawal through independent channels | Assessing a shortlist, drafting a question or proposing negotiation terms |
| Checking permission and executing an action under a current grant | Planning work, checking a proposal or warning about a risk |
| Retaining, testing, approving, disabling and reversing versioned methods and tools | Designing a procedure, a test or a tool |

A suggestion cannot authorize its own use. The node checks each affected participant’s terms before disclosure and again before using the result. Deterministic rules enforce the boundary even when a model is wrong. The owner can decline AI, do the work manually or pause it. A provider outage never widens a grant, enables another provider or authorizes spending.

## Acceptance test for independence

Use three independently controlled fictional nodes, a guest on ordinary test email and a replaceable inference test double. Start with an active project, a pending request, a learned method, a correction and records with different sharing and retention limits. Record the expected state and permissions. Disable local inference and block access to every inference provider, including sign-in. Restart all three nodes. Keep Resonance and test email reachable so the test isolates loss of inference.

1. **Open and resume.** Authenticate independently of the provider. Find the project, read source records and corrections, inspect commitments and pending decisions, and continue manually.
2. **Cooperate.** Exchange a message with an existing peer. Discover the third node’s offer through Resonance, accept a new connection on both sides and exchange a contribution. Let the guest reply or decline without joining. Check that nobody needs AI to read or answer.
3. **Stop and recover.** Revoke a grant while work is pending. Restart and deliver a delayed model result through the test fixture. It must cause no change to the project, message, purchase or renewed permission. Inspect what was sent, what stopped and which copies cannot be recalled.
4. **Keep the learning.** Inspect, disable and restore a learned method. Run a compatible deterministic tool. Clearly identify any step that needs unavailable inference. Preserve the method for later use.
5. **Leave and switch.** Export authorized knowledge, projects, relationship records and methods with their provenance and restrictions. Restore on a clean owner-controlled node using independent identity recovery. Verify corrections, deletions, expiry and withdrawals. Select a different test provider only after this check. Revalidate compatibility and obtain any required new grants. Resume the same project with the new test provider without sending it the owner’s archive.

Record pass, fail or untested for each step. Require zero calls to inference providers during the outage, no unauthorized effects and no loss of permitted state. Missing evidence leaves the requirement open. This test assumes working communication channels. It does not establish offline delivery, provider-side deletion or anonymity.

## Alternatives and consequences

Making a hosted agent the only route to people or their history makes cooperation depend on a vendor. Requiring a local language model excludes people with limited hardware. An independent core permits both local and hosted reasoning, at the cost of maintaining manual paths and portable records.

## Review

Repeat the test when identity, storage, permissions, routing or provider integration changes. [EXP-134](../experiments/EXP-134.md) tested **quality** with a local model. It did not run this outage test. Require [separate evidence](../../RESEARCH.md#quality-when-switching-inference) before claiming that two configurations deliver equivalent work. Neither result substitutes for the other.
