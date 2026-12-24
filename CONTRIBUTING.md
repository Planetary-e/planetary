# Contributing to Planetary

For the running prototype use the [local setup and verification guide](docs/local-network.md). Keep generated data and credentials outside both repositories.

Write issues, pull requests and project documentation in English. Start with the [principles](PRINCIPLES.md), [roadmap](ROADMAP.md) and [privacy rules](PRIVACY.md). Work on Resonance transport belongs in [its own repository](https://github.com/Planetary-e/resonance).

For [tools that grow out of repeated work](docs/crystallization.md), describe the original interaction, the stable rule and its exceptions. Say who can run, change and share it. Show the simplest alternative, the cost to each participant and how to undo a mistake.

## Your first contribution

1. Create a branch from main in your fork. Run `python3 scripts/check.py` from the root with Python 3.10 or later. The check needs no API key.
2. Pick a specific change. You could implement [P-001](docs/P-001.md), propose a synthetic case or review the [experimental design](docs/experiments/EXP-001.md).
3. Add tests or reproducible evidence. Distinguish observations, simulations and hypotheses. Explain alternatives and consequences for architectural changes.
4. Repeat the check and run applicable tests and `git diff --check`. Include reproduction steps, the goal, the expected result and limitations in your proposal.

## Before publishing

Review the history of the commits you submit. Exclude secrets, identities, real conversations, logs and private documents. If you discover a possible leak, keep sensitive details private. Use GitHub's private security reporting channel if enabled or contact maintainers privately.

Only share material you have the right to contribute under the [MIT license](LICENSE). Identify the origin and terms of third-party components.
