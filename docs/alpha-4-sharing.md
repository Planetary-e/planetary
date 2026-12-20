# Alpha 4 · Can two owners safely compare a learned order?

20 December 2026 · Isolated synthetic transport check

**Result.** A sender copied an ordered list of five public reminder identifiers to a recipient who was offline at send time. Two temporary Resonance stores and a loopback relay exchanged the order over a reviewed hybrid relationship. The receiving node kept its normal order until its own tests passed and its owner approved the local version. Restoring the default worked. There was no model call or external service.

## Reproduce

Use Node 24, the local Planetary dependencies, the [existing Resonance setup](local-network.md) and a separate prepared dependency directory matching the pinned checkout and lockfile. Run in Planetary.

```sh
node --experimental-transform-types scripts/objective-share.ts --synthetic-only ../resonance /path/to/prepared/resonance
```

The [script](../scripts/objective-share.ts) reuses the [two-node test fixture](../tests/resonance-fixture.mjs) and [application handoff](../src/resonance-handoff.mjs). Discovery uses seeded fingerprints. A single trusted supervisor simulates two distinct owners with separate software identities, local trust pins and encrypted stores. It runs both sides of the test on the same machine and removes its temporary files. Do not supply real profiles or credentials.

The final run took 986 ms on the development Mac, measured after loading the adapter. An earlier integration run took 1,000 ms. Both used the unchanged Resonance revision `bfa248da85b1784ba3713c9a0b7d2c5bbe7143be`. The loader rejected an incomplete local dependency setup before the successful runs. These times cover the local exercise, including enrollment and handoff, and have no human response time in them.

## What crossed the boundary

The synthetic sender approved one order for its own use and granted a separate one-time send. The recipient independently permitted inspection of exactly the order it was testing. Each grant was bound to the local enrollment, channel, fresh challenge, purpose, direction, payload fingerprint and a 55-second deadline. The script checked missing, revoked, expired, wrong-direction, altered and replayed grants. A fresh mutually authenticated session scoped both decisions. Neither grant crossed the channel.

The entire application payload was 49 bytes before framing, encryption and transport overhead. It contained only `["fallback","source","limits","consent","review"]`. The recipient checked a full permutation and the canonical bytes. No scope, examples, outcome records, private text, identity fields or approvals were in that payload. Ordering can itself disclose a preference. Transport metadata and the peer relationship remain observable within the limits of the existing channel. After handoff, both application queues and chat histories were empty. This does not establish forensic deletion.

## What this establishes

The receiver had two prior local corrections and its own provisional order. A copy could not substitute for local evidence. A blank learner, an untested order, a failed later outcome, a different qualified order and a stale version all failed activation. A separate successful later correction made the local candidate eligible. Only a separate local approval activated it.

This exercises agreement and transport in a test process. Both owners were scripted to converge on the same order. No sender policy was installed, the sender's context never became the receiver's scope, and the experiment provides no evidence that sharing accelerated learning. An interactive exchange between separate devices and evaluation of genuinely novel procedures remain open.
