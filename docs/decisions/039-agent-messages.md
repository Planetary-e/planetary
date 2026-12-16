# Decision 039 · A responsive Talker and a private reasoning loop

16 December 2026 · Local prototype · Extends [Decision 033](033-local-deliberation.md) and [Decision 038](038-owner-judgment.md)

## Context

A personal request may need computation, the owner's judgment, another person's knowledge or a permission. [EXP-046](../experiments/EXP-046.md) showed that a small model can mix these up. A slow reasoning call should leave the owner free to see progress, correct the request or stop work.

## Decision

Add an opt-in delegation flow to the private agent. Each authenticated workspace has a transient [mailbox](../../src/dispatch.ts) for one active task. A task request includes a unique identifier, owner-entered text, up to three approved note identifiers and the current notebook revision. The browser acknowledges the request locally. It keeps a single request open for the result and checks progress separately. The in-flight Talker handles status, greetings, exact integer arithmetic, stop and proposed edits without waiting on the model. An edit stops the old request and requires review and a new start. Unrelated conversation stays out of inference. Only the original submitted request and any explicit owner clarification are reused.

The [message boundary](../../src/agent-messages.ts) addresses four logical roles. Every inference request has a task identifier, sequence, role and projected job. Validate the matching result before consuming it. Trusted code owns correlation, deadlines and access checks. Each role can be supplied independently. Here all roles share a single short-lived, offline Qwen3.5-4B instance per approved task. Exact standalone integer operations can avoid starting it.

| Role | Input | Responsibility |
|---|---|---|
| Talker | Current request only | Quick conversational reply or delegation. No thinking tokens. |
| Judge | Request and explicitly selected notes | Distinguish local work, recall, owner judgment, collaborator knowledge, additional computing power, required permission and withdrawal. |
| Doer | Approved inputs and any bounded revision feedback | Draft locally. Retain the original constraints. |
| Reviewer | Approved inputs and current candidate | Accept, request a revision or ask for missing information. |

Judge, Doer and Reviewer use the high setting with up to 768 extra reasoning tokens per call. The loop can attempt three drafts within 210 seconds for the whole operation. Repetition and exhausted review stop the loop. These may suggest more computing power. Existing single-step and collaboration controls retain their original profiles. A real workspace uses the same local weights for every role. Independent role replacement is exercised only by the synthetic study.

## Control and privacy

No generated message can send a request, grant access, spend funds, change the notebook or start an external model. A peer suggestion lets the requester copy their own request to an empty private objective. The owner approves saving separately, chooses Resonance discovery or the person-only test email flow and authors any disclosure. A mistaken request for owner input can be redirected with **Someone else knows**. No peer receives the note selection, model's question, local proposal or private correction automatically. The provider route stops at a recommendation. There is no live cloud setting or credential in this UI.

Revalidate live inputs around inference and after worker shutdown. A notebook edit or loss of the request connection interrupts work. Closing the dialog, switching workspaces, clearing an active request or losing verification discards in-flight suggestions. Progress returns only the matching task identifier, ordinal and stage. Nothing resumes on restart. The browser and the model can still misunderstand text. A written refusal and an enforced authorization change are distinct.

## Alternatives and review

Running persistent models for each role raises local memory costs. A single blocking inference loop delays interaction. This prototype shares weights and leaves a small control path in the owner's tab. It supports one substantive task per workspace. Free-form parallel conversations, placement on another personal device and live provider delegation would need their own enrollment, authorization, transport and revocation tests. Keep current task state ephemeral and independent of provider identity. See [EXP-047](../experiments/EXP-047.md) before changing role assignments.
