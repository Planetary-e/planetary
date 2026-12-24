# 130 · Suggest a reusable tool during ordinary work

24 December 2026 · Synthetic preview · Extends [121](121-crystallization.md), [127](127-portable-tools.md) and [129](129-python-tools.md)

## Decision

**Toolsmith discovery v1** uses the existing Doer turn. The owner asks an ordinary question. The Doer can propose code when the last two exchanges and the new question appear to repeat a deterministic task with new inputs. It must still answer the question. A [local check](../../src/eight/tool-discovery.ts) replays the candidate before review. No periodic history scan, additional identity, new provider or background job is required. This first check considers only projects without an active or pending table or program. Existing manual build and update requests remain available.

The two earlier messages must be distinct, recent and in this project. For ChatGPT both must be in the approved conversation window on the current route. One-time approvals, cross-provider handoffs, scheduled runs, drafts and pending external proposals are excluded. Local inference can use up to two short recent local exchanges. Discovery makes no additional history available to an external provider. The model's choice to build can require extra calls within the existing work loop.

The proposed method supplies three sets of typed inputs. Each value must appear in its corresponding question. Toolsmith checks for distinct inputs, two distinct previous results, a reproducible current preview and empty returned state. After the pilot we tightened historical matching to the whole normalized answer. A result quoted inside a rejection is unsafe evidence. Prose around an otherwise correct answer can therefore prevent discovery. Matching prior answers provides consistency evidence. Earlier answers may be wrong. Toolsmith cannot prove that the implementation generalizes or that all the inputs are relevant. The owner can inspect the preview, dismiss it, keep it, request a revision, undo an update or delete it. No program can authorize itself.

Both earlier source fingerprints and the creation turn govern the suggestion and any adopted copy. Losing a source revokes the program. Its deadline cannot outlive the oldest source's seven-day window or a tighter project deadline. The tool can save its last result. A learned version returning nonempty private state fails closed. Explicitly requested tools retain the existing reviewed state contract.

## Owner experience

**Tools & apps v1** projects active tools and pending proposals from open eligible projects. The [index](../../src/eight/execution.ts) exposes titles, identifiers, type, status, run count and expiry to the authenticated desktop owner. The workspace supplies the existing project titles for search. The index contains no program code, inputs, outputs, message bodies, saved state or approval tokens. The owner opens the original project and uses the existing version-checked actions. The index is unavailable during a participant session. No tools are copied to a new project or published.

## Alternatives and review

Use ordinary calculation for a one-off. A shared executable store would require independent grants and a new lifecycle. This preview keeps one active general program and one active table per project with existing revision slots. Consider multiple independent installations per project and longer retention only with evidence of a need and separate controls. [EXP-157](../experiments/EXP-157.md) measures proposal coverage, unnecessary offers, fresh executions and model use. Track incorrect discovery and overlooked opportunities with longer, independently authored histories before widening the criteria.
