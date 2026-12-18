# Decision 050 · Local network control and optional reasoning

18 December 2026 · Synthetic prototype · [EXP-059](../experiments/EXP-059.md)

## Context

The [network study](../experiments/EXP-057.md) found losses in routing and interpretation. [Additional thinking](../experiments/EXP-058.md) sometimes recovered a correct answer at a substantial latency cost. Testing a more capable reasoning model should not require moving discovery, owner state, relationships or authority away from the node.

## Decision

Keep the Talker, Judge, capability lookup, owner notebook, peer selection, authentication, message handling, consent, result checks and execution local. The **Guardian v1** is a node-owned boundary around a single reasoning call. It supports a private draft, one local interpretation, synthesis from approved summaries or an explicitly pooled control. The provider receives only a fixed task instruction, a projected objective and a short list of selected observations plus output format requirements. It never receives the local grant, peer addresses, task identifiers, tools or notebook handles. The node treats the answer as untrusted data. Only local code can choose a contact, send a message or retain a lesson.

Each required originator must independently authorize the exact serialized projection, purpose, task and recipient. The calling node must identify all originators, hold their current grants and supply withdrawal signals. Existing permission to share a reply or use a local model is insufficient. Consent is checked before dispatch and after return. Reusing the same in-process grant object is blocked, even after failure. The implementation uses one-shot in-memory decisions. It does not provide durable authorization across processes. Revocation can stop future use. It cannot retrieve bytes already disclosed.

The personal mailbox accepts an optional trusted capability for an explicitly authorized compute route. An owner-requested second opinion can also accompany a local draft decision. It cannot override a stop, missing information or permission check. No peer packet or browser action can create one. Without that capability the product keeps its local behavior. The concrete frontier adapter lives only in the synthetic CLI. Its provider is fixed for the experiment. No production user content or arbitrary browser prompt is enabled for external reasoning.

## Alternatives and limits

A hosted agent service could keep histories and run tools remotely but would control critical network behavior. A local-only baseline remains necessary to measure the cost and benefit of a delegated decision. Sending the full context automatically violates the principle of minimal disclosure. There is no general anonymization guarantee. A remote operator may see prompt contents, account and transport metadata. Provider-side caching and retention are outside Planetary's control.

Measure accepted and rejected releases, late withdrawals, unsupported answers, local-only completion, matched solution quality, current-source selection and model calls. The [synthetic benchmark](../../benchmarks/README.md#sovereign-reasoning-v1) uses separate authorizations for each exact projection, including any method shared with the reasoning provider. Multi-owner releases are simulated by one operator. Revisit before user deployment with independent consent collection, durable replay protection, provider policy review, content minimization and explicit disclosure previews.
