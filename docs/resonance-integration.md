# Integrating Planetary with Resonance

The reference is [revision 8e38db6](https://github.com/Planetary-e/resonance/tree/8e38db6007361dcbb5224b7464337174ec36b72e) on `development`. See the [README](https://github.com/Planetary-e/resonance/blob/8e38db6007361dcbb5224b7464337174ec36b72e/README.md) and [desktop evidence](https://github.com/Planetary-e/resonance/blob/8e38db6007361dcbb5224b7464337174ec36b72e/docs/evals/v04-client-held-application-integration-2026-12-03.md). This is a documentation review awaiting tests from Planetary.

## Proposed application contract

These names describe a future Planetary adapter. Whether Resonance exposes corresponding functions remains to be verified.

| Logical operation | Documented basis | What to verify |
|---|---|---|
| publishCapability | Signed expiring publication with original on device | Can the format advertise a contribution without identifying the owner? |
| discoverCollaborators | Local desktop search and ranking | Semantic match between need and capability, false positives and visible information |
| requestDisclosure / decideDisclosure | Request, grant or deny access to the original | Separate reading the offer from permission to perform work |
| exchangeTask / receiveResult | Private channel and acknowledgment tied to content delivery | Support for arbitrary application messages, correlation, limits and resumption remains unknown |
| withdrawCapability / closeRelation | Publication withdrawal and channel management | Distinguish withdrawal, ending a relationship and canceling a task |

## Feasibility test before choosing an SDK or local process

1. Reproduce the stated revision or document the change. Identify public desktop entry points. Evaluate the CLI separately because it retains its v2 protocol flow.
2. Using two isolated test profiles, publish a synthetic offer, find it, deny the first request and grant another. Record only permitted events and sizes.
3. After consent, test a synthetic task round trip with a relationship-scoped identifier, expiry, operation and authorized artifact. Simulate disconnection before acknowledgment and restart. Verify a single execution or explicit reconciliation of uncertain state.
4. If the channel can deliver only the original, record the gap as a transport requirement. Keep the simulator while resolving it. Keep private task content out of the discovery index.

Track transport, task acceptance, execution and verification separately. Stop on refusal or expiry. Check uncertain outcomes before retrying. Notification recovery remains under evaluation. Local tests still require field follow-up.
