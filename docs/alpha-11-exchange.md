# Alpha 11 · Request a calculation or exchange a method

[Two local rehearsals](../tests/eleven-transfer.local.mjs) extend [the Alpha 10 pair](alpha-10-transfer.md). Both use the archived [EXP-153](experiments/EXP-153.md) Astra calculation. The participants, data, decisions, independent expected results and change to the formula are scripted. No model or real person participated in these runs.

## What crossed the boundary

- **One result.** A requester disclosed two rows of five fictional numbers. The operator approved one invocation of its own installation. The interpreter used the supplied values and the operator's column order. Only a request fingerprint and the aggregate result of 8,200 came back. Separate grants covered each direction. Neither side could repeat its operation after restart. A transport double also exercised changed inputs, mismatched and revoked approvals, and uncertain delivery. Releasing inputs discloses them to the operator. Even a digest can identify a small input.
- **A reusable definition.** One pair exchanged a request, a separately approved fingerprint and a signed blank formula package. [Guardian](decisions/128-guardian.md) refused a mismatch with the recipient's own calculation. A separate valid preview was declined. Another local review and approval installed the method. The imported package could not be published directly.
- **A change offered back.** The recipient used the admitted formulas with its own column names. A locally authored revision replaced the final change metric with total operating surplus divided by total sales. A fresh owner approval and signature were required. The same pair exchanged roles and repeated the three handoffs. The original owner checked all ten outputs on its own rows before adoption. After restart a third row produced the expected aggregate of 25,200 / 40,000. Each side undid its own change independently. A different metric can help one question and lose useful information for another. Ordinary arithmetic or sharing a spreadsheet is simpler for an isolated calculation.

## Scope and reproducibility

Two macOS sandboxed processes used separate encrypted temporary stores. Neither could read the other store. A trusted synthetic supervisor provisioned the pair, simulated separate key comparison and owner approvals, and used actual loopback Resonance. Discovery occurred within a known pair. There was no semantic search, independent hardware, general remote execution endpoint, automatic update, transfer of executable source, adoption study or claim of improved human productivity. The [worker](../scripts/ten-transfer-node.mjs) and numeric request are test-only. Existing desktop sharing restrictions remain in force.

On Node 24 with the [pinned setup](resonance-integration.md), run

```sh
export RESONANCE_CHECKOUT=../resonance
export RESONANCE_DEPENDENCIES=/absolute/path/to/prepared/checkout
node --experimental-transform-types --test --test-concurrency=1 tests/eleven-transfer.local.mjs tests/ten-transfer.local.mjs
```

Check for seven passes and zero skips. On other platforms or without both paths the transport cases skip. The two-way test uses explicit two-minute synthetic leases from initialization. It waits 61 seconds for the ordinary relay quota before fresh approvals and authentication. Existing 45-second exchange grants and the 8,192-byte packet ceiling are unchanged.

One run on pinned Resonance `bfa248d` passed all seven tests with zero skips. The one-shot exchange took 1.84 seconds for two application packets of 56 and 91 bytes. The two-way exchange took 63.33 seconds including the quota wait and used six application packets of 32, 105, 7,411, 32, 105 and 7,400 bytes. These measurements include setup and checks but exclude transport overhead from byte counts. The recipient also refused an unchanged formula presented as a revision. Both rehearsals used zero new inference calls. There is no measurement of total economic cost or time saved by people.
