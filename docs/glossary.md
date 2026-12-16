# Planetary vocabulary

Use these names in design conversations, incident reports and experiments. They describe the local prototype. A name identifies a responsibility and stays useful when the model, device or implementation changes.

## People and assistants

- **Owner** — the person who controls their assistant, knowledge, delegation and disclosures.
- **Personal assistant** — the whole system serving one owner, including its agent roles, memory, tools and controls. In the current interface, **Your private agent** opens the personal assistant.
- **Requester** and **contributor** — positions in one collaboration. A person can take either position and can participate without an assistant.
- **Node** — a running installation that hosts workspaces. A **workspace** scopes local state and permissions. Count people, nodes, workspaces and agent roles separately.

## Agent roles

These are the four roles addressed by the [private message protocol](../src/agent-messages.ts). In the [local delegation loop](decisions/039-agent-messages.md) they can share one Qwen instance. A benchmark with four roles may involve only one owner.

| Role | Question it handles | Measure |
|---|---|---|
| Talker | Can I reply immediately, or should I delegate? | Response time and incorrect handoffs |
| Judge | Can we proceed locally, recall a fact, ask the owner, seek a peer, request compute or permission, or stop? | Routing errors and avoidable owner questions |
| Doer | What can I produce with the approved evidence and tools? | Task success and unsupported claims |
| Reviewer | Is the draft ready, does it need revision, or is evidence missing? | Errors caught and valid drafts rejected |

The Judge recommends a route. The Reviewer evaluates a draft. The owner decides what may leave the workspace. A model recommendation never grants permission.

## Processes

These names describe work performed by models, people or software. Only some workflows use each process. For example, a team can review an offer without running the four-role delegation loop.

| Process | What happens | What to check |
|---|---|---|
| [Capability learning](decisions/040-capability-learning.md) | The owner selects experiences during onboarding or daily use. | Is each claim supported and correctable? |
| [Consolidation](../src/capabilities.ts) | Optional local review proposes a capability summary, on demand or overnight. | Which useful details were lost or invented? |
| [Publication](../src/resonance-browser.mjs) | The owner separately approves offer wording for discovery. The relay receives a fingerprint and metadata. | What could an observer infer? |
| [Discovery](resonance-integration.md) | Resonance returns candidate matches for a need. | Was the intended person retrieved? |
| [Ranking](../src/match-priority.ts) | Planetary highlights the highest similarities for identical search wording, including ties. | Where did the intended person rank? |
| [Threshold filtering](../src/team.ts) | The team interface separates ordinary matches from weak ones that need explicit review. | Which valid candidates were withheld? |
| [Pre-contact assessment v1](decisions/043-precontact.md) | Check one need privately before searching and use existing same-wording scores to prioritize channel review. | How many unnecessary contacts, owner questions and missed contributors result? |
| [Channel approval](decisions/041-team.md) | Both sides decide whether to open a private channel. Verification precedes reading the released offer. | How many people were alerted and how many offers were disclosed? |
| [Offer review](decisions/042-offer-review.md) | With permission, local inference compares one need with one released offer before invitation. | Which applicable offers were missed or unrelated ones endorsed? |
| [Clarification](decisions/029-follow-up.md) | A participant can ask for one missing fact. [Owner consultation](decisions/038-owner-judgment.md) can resolve a private preference locally. | Did the smallest useful question resolve the uncertainty? |
| [Assumption challenge](decisions/031-reciprocal-challenge.md) | A participant tests a proposed approach against selected evidence. | Was a hidden dependency found? |
| [Constraint verification](decisions/032-constraint-verification.md) | Check whether a restriction blocks the objective, one approach or neither. | Did a prohibited plan pass or a feasible goal get rejected? |
| [Synthesis](decisions/041-team.md) | Combine permitted evidence into a private draft for owner review. | Does the result use complementary evidence and respect every hard constraint? |
| [Method and relationship learning](../src/experience.ts) | Owners record scoped, expiring lessons about how to work or collaborate. | Do the lessons help on unseen tasks? |

## Substrates

A substrate is a shared service or resource that several processes rely on.

| Substrate | What it supplies |
|---|---|
| [Memory](../src/understanding.ts) | Private notes, the separate capability catalogue and owner-approved lessons, each with its own scope. |
| [Inference](../src/qwen.ts) | Model execution. Record the model, version, thinking effort and budget separately from the role or process. |
| [Local messaging](../src/dispatch.ts) | Task dispatch, progress and cancellation within a workspace. |
| [Network communication](decisions/025-resonance-session.md) | Peer channels and delivery. The team prototype uses Resonance. The project also has native transport and an agentless test mail path. |
| [Authorization](../src/collaboration.ts) | Enforced boundaries on who can do what, with which evidence, until when. Checks also run in the workspace and around inference. |

## Evaluation

[Component evaluation v1](decisions/045-intelligence-evaluation.md) measures success rates and paired changes with fictional evidence only. It can run isolated local models and loopback tests. It cannot grant permissions or promote a baseline. See [EXP-053](experiments/EXP-053.md).

[Platform evaluation v1](decisions/044-evaluation.md) compares feature behavior and costs against a versioned reference. It reports trade-offs and coverage gaps for human review. See the [run guide](../benchmarks/README.md#platform-evaluation-v1).

## Component records

For each significant new or revised component, use its existing version if available. Otherwise start at v1. Advance the version when its behavior or authority changes and preserve the earlier definition with its evidence.

| Field | Example |
|---|---|
| Name | Offer review (process) |
| Responsibility | Assess whether a verified offer covers one privately stated need. |
| Authority boundary | With both owners’ approval, compare the need and the released offer locally. The requester retains the decision to invite. The process cannot contact anyone or save a lesson. |
| Version | v1, the quick comparison and optional medium-effort recheck described in [Decision 042](decisions/042-offer-review.md). |
| Performance indicator | Fraction of eligible requests where review endorses the intended offer. Report irrelevant endorsements and offer disclosures alongside it. [EXP-050](experiments/EXP-050.md) recorded 21/24, zero irrelevant endorsements and 47 disclosures across 48 new requests when reviewing the highest scores including ties. |

## How to describe a result

Name the process, its input, the observed result and the cost. Include the responsible role only when one actually ran. Distinguish a missing grant, an owner declining to participate, a model abstention and a wrong answer.

In [EXP-050](experiments/EXP-050.md), **Discovery** ranked the intended contributor first on 24 of 24 eligible new requests. **Threshold filtering** kept 18. **Offer review** of the highest scores, including weak scores and ties, supported 21 and endorsed no irrelevant offers. That simulation required 47 offer disclosures across 48 requests. **Before contact** we can measure discovery, ranking and filtering. **After disclosure** we can also measure offer review.
