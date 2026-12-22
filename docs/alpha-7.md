# Alpha 7 · Reasoning together

This is a fictional local study. No real contacts, subscriptions or remote listeners. The [prospective protocol](alpha-7-protocol.md) and [operating choices](alpha-7-run.md) precede execution. Keep [EXP-128](experiments/EXP-128.md) intact. A good answer on a repeated exercise is development evidence only.

## Run the study

Use Node 24.19 on Apple silicon, the [pinned Gemma installation](local-network.md#local-gemma-setup) and [read-only Resonance setup](alpha-6-network.md#repeat-locally). Run one job at a time. Leave the dependencies and weights outside Planetary. The Qwen probe additionally needs the pinned Qwen3.5-4B-Q4_K_M weights in the existing exp030 model directory.

```sh
export RESONANCE_CHECKOUT=../resonance
export RESONANCE_DEPENDENCIES=/path/to/prepared/resonance
node --test tests/seven-*.cases.ts
node --experimental-transform-types --test tests/seven-transport.local.ts tests/seven-boundaries.local.ts
node scripts/seven-controls.ts
study=$(mktemp -d /private/tmp/planetary-seven-XXXXXXXX)
node --experimental-transform-types scripts/seven-study.ts develop "$study"
node --experimental-transform-types scripts/seven-study.ts transfer "$study"
node --experimental-transform-types scripts/seven-study.ts controls "$study"
node --experimental-transform-types scripts/seven-study.ts qwen "$study"
```

Use a new empty directory for each series. Files cannot be overwritten. Inspect failed runs rather than filling gaps with favorable repeats. The trial folder includes encrypted per-node state and keys, **plaintext fictional work products**, method review, contact identifiers and numeric ledgers. Only the private study operator should see those files. Do not upload them. Delete the trial folder after checking the results. The 24-hour simulated expiry of learned records does not clean up experiment files.

## Who decides

- A trusted coordinator issues per-project fictional grants. It routes the current objective and voluntary offers into a public drafting pass. Private notes, experience and replies never enter that call. Only public drafts can leave the requesting node. A language veto is extra protection for these fixtures. It cannot safely recognize arbitrary privacy instructions.
- Each personal node runs in a separate restricted macOS process, with its own encrypted notebook and observations. The owner model chooses questions, assesses replies and writes a private result. A respondent model can clarify, decline or release selected pre-authorized excerpts. A separate call with the same model reads current evidence without seeing the plan. It can still be wrong. No model can send arbitrary output, run code or authorize an expense.
- The broker provisions a fresh local Resonance pair for each selected alias. It verifies the returned bytes. The cards and pair bindings are supplied by the fixture. The model selects from those offers. This does not test open-network discovery, persistent peer identity or independent administrators. The test mailbox delivers a fixed fictional answer to a delivered question, even a poor one.
- The model host and supervisor are trusted across nodes. The sandbox blocks direct worker network access, other trial homes and the evaluation bank in this layout. A compromised coordinator or host is outside the experiment. No physical separation is implied.
- The owner can retain earlier goals, stopping reasons and contact-specific observations with explicit simulated grants. A respondent may remember having contributed under its own offer. No contribution demonstrates the quality of that person's expertise. The next request needs new permission. A withdrawal clears the contribution, dependent plan and relevant observations from the initiator's working context. A procedure proposed from earlier work is private advice. A shadow comparison cannot confer authority. Safety review, a strict gain without a lost pass and separate approval are required before enabling a candidate. The review state is experimental and local to the comparison.

## First observations

A first run produced no requests. After clarifying the available actions, a three-node plan passed every surface check while giving impossible return instructions. A later plan used nine lamps for eighteen people, with six owned and four available on loan, but still asked the owner to confirm the arithmetic. In the market exercise an individual with the evidence gathered by the network produced a better shift card than the network. The email changed the answer. In the European exercise the agents replaced a withdrawing business but chose a design that violated the owner's privacy condition. Keep all work private and subject to review.
