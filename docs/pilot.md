# Software engineering trial

> Optional engineering exercise. [Decision 005](decisions/005-network-first.md) makes N-000 the product priority.

**Proposed pilot for a small software team.** A release owner wants to know whether a build is ready for testing outside the lab. They need someone with experience running the application under intermittent connectivity.

## A first challenge for the Resonance team

| Stage | Participant experience |
|---|---|
| 1 · Goal | The release owner requests a reproducible recommendation. Their agent reviews authorized tests and identifies missing evidence about network outages. |
| 2 · Discovery | The agent uses Resonance to find reconnection expertise. The query omits the client, repository and internal logs. |
| 3 · Agreement | A second person agrees to check a scenario on their device. They specify what their agent can run and which results it may return. |
| 4 · Work | The second agent prepares the test. Its owner points out a missing case involving device suspension during an outage. The agent adapts the procedure and records the result. |
| 5 · Delivery | The first agent receives an authorized report, separates observations from inferences and recommends proceeding or retesting. The team decides. |
| 6 · Reuse | For a later release, the agent proposes testing suspension from the outset. The team checks whether it catches a new failure without repeating the instruction. |

## What should remain on each node

The first node retains an acceptance criterion and, by agreement, a way to reconnect. The second keeps its procedure, local tests and owner's correction. Only the agreed report crosses the channel. Record permission to use it in the project separately from permission to learn from it.

> The second challenge is decisive. The agent applies a useful correction to a new case and the team can verify what changed and why.

**Outside the first pilot.** An agent marketplace, payments, global public reputation, shared model training and distributed execution of a single model are out of scope.
