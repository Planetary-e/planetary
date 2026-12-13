# Planetary

Planetary is an open network where people can find the collaborators they need to turn an idea into reality, even if they have no contacts or experience setting up an AI agent. Each person controls their knowledge, participation and delegation. Our hypothesis is that collective intelligence can grow as individual nodes and their relationships evolve, even with a fixed AI model.

[Universal participation](MISSION.md#universal-participation) means someone should be able to complete a collaboration entirely through WhatsApp or email without creating a Planetary account or using AI. Both channels are [strategic product priorities](ROADMAP.md#universal-participation).

**Product foundations · December 13, 2026.** This repository contains scope decisions, proposed architecture and materials for the first experiment. It has no runnable agent or live integration yet. Planetary is open source under the [MIT license](LICENSE).

## Getting started with Codex

Read [AGENTS.md](AGENTS.md). From the repository root, run `python3 scripts/check.py` with Python 3.10 or later. This checks documentation and synthetic examples offline without installing dependencies.

A suggested first prompt for a new session follows.

> Review [N-000](ROADMAP.md#first-priority-n-000) and [Decision 005](docs/decisions/005-network-first.md). Identify the evidence we need to assess the network's value to both participants. Prepare the next test without assuming either person has an agent.

## Project guide

| Question | Where to start |
|---|---|
| What are we trying to achieve? | [Mission](MISSION.md) and [six principles](PRINCIPLES.md) |
| What does a participant experience? | [User journey](MISSION.md#from-an-idea-to-a-result) and [milestones](ROADMAP.md) |
| What comes first? | [Product roadmap](ROADMAP.md) |
| What does each system own? | [Architecture](ARCHITECTURE.md) and [Resonance integration](docs/resonance-integration.md) |
| Who can access what? | [Privacy and anonymity](PRIVACY.md) |
| How will we know it works? | [Research](RESEARCH.md), [experiments](docs/experiments/README.md) and [benchmarks](benchmarks/README.md) |
| Which decisions are settled or open? | [Decision log](docs/decisions/README.md) |

[Resonance](https://github.com/Planetary-e/resonance) is an independent project. Protocol development and field validation continue in its own repository. Planetary's mission and principles guide the product. The example software, schedule, technologies and experimental thresholds remain open to revision.

## Contributing

Contribute code, reproducible experiments, architecture reviews or synthetic examples. See the [contribution guide](CONTRIBUTING.md) and [open-source decision](docs/decisions/004-open-source.md). Participants retain control of their data and relationships.
