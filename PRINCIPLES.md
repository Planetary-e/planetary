# Six design principles

These principles express Planetary's vision. The implementation choices below are proposals we can revise. People should experience each principle directly when using the product.

**Start from the work.** A person should be able to describe an objective and carry on with it. Remember the project, conversation, documents and decisions locally. Use available agents, information and tools within the owner’s delegation. Identify who could help and prepare the next step. Ask when a decision changes the outcome or an action crosses a boundary, such as contacting someone, sharing new private information, making a commitment or spending money. Keep controls easy to find and everyday conversation free of setup forms.

## 01 · The agent evolves with its owner

**Keep the method, renew the permission.** Retaining a skill or an independently reviewed program does not extend access to its sources, records or participants. Owners can inspect, correct, withdraw and recover what they keep.

**One experience across devices.** Start on the device you have. A phone can hold its own projects and control work on another node. Keep familiar actions in the same place, show the project's home and explain device limits. Changing screens must never silently move knowledge, authority or execution. See [Decision 143](docs/decisions/143-project-homes.md).

An agent learns from conversations, personal documents, corrections, actions and collaborations. It builds and revises its own *harness*, the tools, instructions and processes it uses to achieve goals. The owner can inspect, test and reverse changes. An agent cannot grant itself new permissions.

## 02 · Knowledge takes many forms

An agent might store a recollection in semantic memory, a relationship in a graph and a method in executable software. The node chooses the representation that suits each case. It retains provenance, permissions, validity and evidence for what it has learned.

**[Crystallize repeatable knowledge](docs/crystallization.md).** Prefer an existing method when it fits. When repeated work has a stable rule, the agent can propose, test and refine an executable tool. The agent may use it directly. People may need different views or no interface at all. Keep ambiguous cases open for judgment. A tool can travel between relationships only with permission and fresh local validation. Measure what people gain after upkeep, including the cost of mistakes.

## 03 · Find the person behind the agent

Mixture of Experts inspires how we select collaborators. Under [universal participation](MISSION.md#universal-participation), people can contribute directly or delegate part of the work to an agent. They may offer judgment, access, experience or real-world action. The network must recognize when a delegated capability suffices and when the person needs to intervene.

## 04 · Relationships learn too

Each node can remember when a collaboration succeeded, how to divide the work and when to ask again. Two people may value the same experience differently. Preserve both perspectives and keep exploring new collaborators.

## 05 · Intelligence shows up in results

Measure whether people achieve an agreed result and whether the effort is worthwhile for everyone involved. Count declines, unnecessary interruptions and work shifted to contributors. Compare with ordinary coordination. Use model benchmarks to investigate specific failures and learning.

## 06 · Each node chooses its technology

Owners can choose local, cloud, distributed or hybrid inference, change providers or work without AI. Preserve authorized memories, relationships and methods across changes. Recheck capabilities and permissions before reuse. An owner’s provider preference confers no rights over another person’s information.

**Intelligence can be shared. Authority cannot be inherited.** Treat every tool as untrusted, even one a trusted agent produced. The receiving node controls what the tool can see and do. A signature, a passing test or an approval cannot extend those limits. [Guardian for tools](docs/decisions/128-guardian.md) applies this rule to shared calculations.

Every node must support [essential operations without AI](docs/decisions/112-sovereign-core.md). A model can propose a contact, a memory or an action. The people involved decide what may be shared or done. Their nodes enforce those decisions even when the model fails or disappears.
