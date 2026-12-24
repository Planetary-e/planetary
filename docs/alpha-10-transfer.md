# Alpha 10 · A blank method travels between two owners

[Decision 121](decisions/121-crystallization.md) asks whether another person can reuse a method without taking the first person's records. This is a synthetic local integration test of the product's method functions. The [Mac preview](alpha-10.md) can save and test a blank file. Resonance exchange is exercised through this test only. No remote function runs and nobody subscribes to updates.

## Run on a prepared Mac

Use Node 24, sandbox-exec and the [pinned Resonance setup](resonance-integration.md). Set both paths. The transport case skips when either path or macOS is absent.

```sh
export RESONANCE_CHECKOUT=../resonance
export RESONANCE_DEPENDENCIES=/absolute/path/to/prepared/checkout
npm run test:alpha:10:transfer
```

[The trial](../tests/ten-transfer.local.mjs) uses two [isolated owner processes](../scripts/ten-transfer-node.mjs) with separate temporary encrypted SQLite stores, software test keys and distinct model settings. Neither worker can open the other database or the evaluation key. The synthetic supervisor knows both fixtures, simulates approvals and manages the transport. It is trusted. The sandbox permits access to the shared interpreter and the two public arithmetic definitions imported by Toolsmith. During development, denying those definitions prevented the worker from starting. The exception for these two files applies only to the transfer trial.

## Signed table exchange

The fourth case in [EXP-155](experiments/EXP-155.md) sends the same blank calculation with an ML-DSA-65 signature. A synthetic supervisor supplies a separately compared signing code and fresh test results. The fixed host checks provenance and all results before the receiver can adopt it. The release packet is 7,411 bytes. Definitions above the existing 8,192-byte channel limit are rejected. No chunking, larger quotas or Resonance changes.

## What crosses the boundary

1. The source owner reviews eight examples. The [project logic](../src/eight/follow.ts) induces four rules from these decisions. The receiving owner reviews six different items, one per signal. No signal repeats there, so local synthesis produces no proposal.
2. The existing pinned [loopback pair](../src/objective/resonance-pair.mjs) performs a real Resonance match using a fixed synthetic fingerprint, reviewed invitation and authenticated handoff. This tests discovery of an available method **within that pair**. The fixture cannot measure semantic search or rank unfamiliar providers.
3. [Blank method exchange v1](../src/tools/follow-exchange.mjs) sends a typed request, a separately approved fingerprint and the approved canonical definition. The 45-second session permits one pass through these steps. The operator and recipient must approve the same fingerprint. No owner record, source, credential, grant, private example or metadata about the original project goes in the definition. The four choices and even a fingerprint from a small set can reveal preferences. Consent covers those disclosures. A failed transfer never triggers an automatic resend.
4. The recipient checks all six signals and its six local examples in the bounded interpreter. A different local policy rejects the import. A previous rejected trial, the sender's approval and an expired decision cannot activate the copy. A fresh local decision activates it. Source retirement stops future use there. The recipient's copy survives independently and can be retired locally.
5. The operator of the receiving node authorizes one question to a fictional participant through the existing loopback test mailbox. A scripted reply supplies a dispatch ticket. A simulated owner checks the ticket against a separate log and records verified delivery. Only the typed observation reaches the operation. No message is sent back to the source node.

## Observations

One macOS run on the pinned checkout took 2,432 ms including setup, restarts and local mail. A second run took 3,429 ms alongside earlier negotiation checks. Three application handoffs carried discovery and a 185-byte definition. The recipient passed 12 checks, retained its own settings, used the copy after restarting and retired it across another restart. In the new project it kept one request open, flagged one ambiguous obligation for review, recognized one delivery and suppressed one withdrawn item. The email changed only the open request to delivered. The participant received one question and replied once without registration. Separate denial checks used a transport double, including revocation during handoff.

There were zero model calls and no paid inference. The classification and communication checks used typed examples and scripted people. They do not measure free-text understanding or adoption. With only four rules, a checklist or a direct email could be simpler. This run establishes independent execution before the receiving owner had enough repetitions for local synthesis. It does not establish a time or cost advantage over writing the rules locally.
