# 147 · Carry public findings and tasks through a project

31 December 2026 · Mac candidate · [Personal skills](146-personal-skills.md)

## Context

In a developer outreach exercise the agent proposed a search. The separate job returned no sources and the conversation still awaited approval. Pinning the resulting plan left its actions out of Today. Manually copying search excerpts and task titles worked but required the owner to coordinate the agent.

## Decision

Use the existing project loop, public lookup adapter, project meter, conversation and task store. The personal Mac can pause an ongoing ChatGPT turn for a single scoped lookup. The owner sees the destination and terms and can search, skip or stop. Approval is bound to the current job and a one-use ticket. Each request consumes the existing search budget. The node only reads fixed service origins without credentials or redirects. A GitHub read can cover two public README excerpts. A lookup never follows a link returned in content.

The host binds the result to this request before admitting it to the provider projection. Empty, skipped, partial and failed reads are distinct. Source text is untrusted. After the lookup only a text response and its review can finish the job. No second operation can be requested by that content. Raw excerpts remain in the local receipt and stay out of automatic tool discovery and subsequent model history. The answer itself can refer to sources and remains eligible for ordinary conversation history. The portable workspace retains tasks and conversation text, omitting operational receipts. Existing scheduled research and one-off, phone, public workspace and Custom inference scopes receive no new network permission.

An explicit request to create tasks can add an independently reviewed, numbered list in the same workspace save as the answer. This is a deterministic interpretation of English requests and Markdown headings. The model supplies the steps. The host checks boundaries and capacity, and reports what it saved. A turn containing public results requires manual adoption. **Use as plan** on numbered text adopts the steps too. Steps have no authority to schedule work, contact people or publish. New lists append, exact repeats are ignored, and changing or reopening an existing step requires the owner. Plan commands check the selected project, position and expected text. The ordinary task controls remain available.

## Alternatives and limits

A general browsing agent, arbitrary URLs and a second task store would add authority or duplicate existing mechanisms. A single lookup is insufficient for exhaustive research. The snippets and the model's interpretation can both be wrong. Check originals before relying on them. A duration in a title does not create a calendar event. Revisit the list grammar if real plans are repeatedly missed, or a broader research route if the fixed indexes prove insufficient. Never infer task completion from an agent's claim.

## Verification

Run the [offline Mac workflow](../../benchmarks/README.md). Exercise rejection, cancellation, stale requests, search limits, source injection, list capacity, project isolation, editing, reopening and restart. Keep live provider quality separate from simulated responses.
