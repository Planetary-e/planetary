# Integrating Planetary with Resonance

In [Alpha 10](alpha-10-transfer.md), two sandboxed nodes use the existing loopback match and private channel to exchange a blank definition. Approval to inspect and adoption remain separate. Discovery is limited to the paired synthetic offer.

Planetary owns the collaboration workflow, permissions and learning. The running demo uses Resonance for optional signed discovery. A [separate assessment](experiments/EXP-017.md) evaluates its Node API for private communication. A match is an unverified suggestion. It grants no permission to contact a peer or disclose an original. The [Planetary handshake](decisions/014-mutual-connection.md) requires an invitation and acceptance before task communication. Alex separately releases the reviewed task. Sam controls a different mailbox connection. The default browser uses native communication. [Browser channel mode](local-network.md#use-resonance-for-the-entire-peer-exchange) uses Resonance for the full peer exchange. In the [independent node trial](experiments/EXP-020.md), Resonance carries the private peer exchange and Planetary enforces consent. The working reference is `development` at `bfa248da85b1784ba3713c9a0b7d2c5bbe7143be`, with a clean tracked checkout. [Resonance source](https://github.com/Planetary-e/resonance/tree/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be) · [Planetary repository boundary](decisions/001-repositories.md)

The [asynchronous browser variant](local-network.md#collaborate-across-disconnections) uses the same pinned Node API with default relay quotas. It supports non-overlapping availability for requests, findings and human decisions. See [EXP-022](experiments/EXP-022.md).

[Open collaboration](local-network.md#collaborate-on-an-open-objective) uses the same relay defaults and signed handoff. Its generic category is shared by the enrolled pair. No objective or notebook is embedded in the publication. Both owners decide whether to collaborate after inspecting the proposed relationship. Semantic ranking across a population is outside this rehearsal.

## Discovering reusable methods · Proposed

Under [Decision 121](decisions/121-crystallization.md), a node might seek a capability, request one result or acquire a reviewed blank definition. Treat these as separate permissions. Reveal only approved discovery information. Keep execution and local trust decisions in Planetary. Demonstrate each supported exchange over real transport before claiming it. Document missing operations and keep the independent Resonance checkout read-only.

## Run the signed index in the browser demo

For a prepared sibling with installed dependencies, run the following from the Planetary root.

```sh
npm run demo:resonance -- ../resonance
RESONANCE_CHECKOUT=../resonance npm run e2e
```

If the read-only checkout has no installed dependencies, supply the path to a separate, trusted installation with an identical lockfile as a second positional argument to the demo. For the browser test set `RESONANCE_DEPENDENCIES` to that path. The default `npm run demo` never loads a sibling. This development adapter uses Node 24’s experimental TypeScript transform and [a loader](../src/resonance-loader.mjs) that resolves the workspace packages through their declared exports. Use only a trusted checkout. Matching lockfiles do not attest the installed modules.

The [optional adapter](../src/resonance.mjs) in Lee's process signs an expiring lease, inserts it into a local Resonance relay index and runs complementary Hamming search. Alex sees the approved public summary only after a match. Both sides use a fixed synthetic venue category. No semantic embedding, relay socket or original-disclosure channel participates in that search. Withdrawal or reservation for a pending invitation removes the entry. The index and signing keys are volatile. A restarted node reconstructs an unexpired offer locally with fresh keys. Planetary carries discovery calls, connection decisions, requests and findings over [mutually authenticated TLS](decisions/015-node-authentication.md) on loopback. Only the discovery calls reach the index. When an adviser has [multiple peers](decisions/016-multiple-peers.md), each workspace creates an independent index. An offer published for one peer stays out of the other indexes. The optional mode passed the full three-perspective browser test, including an assertion that the match came through this adapter. Missing dependencies or an unapproved revision stop this mode.

## Run semantic discovery offline

The optional [desktop adapter](../src/desktop-discovery.ts) is available through the [Resonance module](../src/resonance.mjs). It uses the two desktop HTTP APIs for publication, discovery and withdrawal. A hit has no reviewed offer summary. The browser continues to use its existing demonstration transport.

Use Node 24.19 and the clean pinned checkout above. Supply a trusted dependency installation with the same lockfile, or repeat the checkout path if dependencies are installed there. Use an existing external model root containing `nomic-ai/nomic-embed-text-v1/` with `config.json`, `tokenizer.json`, `tokenizer_config.json` and `onnx/model.onnx`. The [driver](../scripts/semantic-discovery.mjs) verifies these files against the pinned [manifest](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/packages/mobile/scripts/model-manifest.json) before starting services. Missing files abort the run. No API key or download is required.

```sh
npm run semantic -- ../resonance /path/to/prepared/resonance /path/to/model-root
```

Use a trusted machine with loopback sockets enabled and environment proxy routing disabled. The [child launcher](../scripts/desktop-host.mjs) runs the entry declared by the desktop start script using Node's experimental TypeScript loader. It disables remote model access and starts two fresh profiles and a separate relay on ephemeral IPv4 loopback ports. The parent controls all three. It checks cross-profile rejection with disposable tokens, rotates them before publication and removes temporary state on completion. No existing profile is needed. The test stops before channel creation.

Allow about three minutes. The driver waits through two 61-second intervals to respect the relay's publication limit. It compares raw and eligible results from each search on the [original](experiments/EXP-003.md) and [independent](experiments/EXP-004.md) cases. Exit 0 means the predefined comparison passed, 1 indicates a setup or protocol failure, and 2 indicates a completed comparison that failed the relevance criteria. Inspect `baseline` and `holdout` in the JSON report for raw and filtered counts, losses and per-query results.

The Planetary [matching policy](../src/relevance.ts) binds a time-limited approval to the desktop publication receipt in a trusted local pair. The driver simulates reviewed choices for synthetic participants. The desktop receives only the ordinary publication and search fields. No skill list, exclusions or private task data are added to the protocol. This local driver has access to both sets of choices. It provides no remote consent transport.

## Evaluate natural-language suggestions

Use the same trusted checkout, dependency installation and external model directory as above. The first command scores the development controls and three frozen banks offline. The second runs the small text-only desktop test using fresh loopback services.

```sh
npm run text -- ../resonance /path/to/prepared/resonance /path/to/model-root
npm run semantic -- ../resonance /path/to/prepared/resonance /path/to/model-root --text
```

Append `--development` to the first command for only the earlier 19 requests. Full evaluation prints aggregate JSON lines, including a digest per bank and pooled counts. Exit 2 indicates failed quality criteria. The raw arm uses the leased index's default 0.70 minimum followed by the desktop's 0.65 minimum. It checks active signed publications. Exact order can change when publication IDs break score ties.

The [optional adapter](../src/desktop-discovery.ts) accepts ordinary text via separate publish and search actions, each requiring an approved purpose and expiry. It receives its local encoder from the trusted launcher. No model is downloaded. It gives the requester an opaque reference marked unverified or an empty result. The browser retains the explicit scope controls from [Decision 008](decisions/008-relevance.md). See [EXP-005](experiments/EXP-005.md) for the comparison and its limits.

## Try one private follow-up

With the same three paths, run a disposable offline rehearsal. Use invented text only. Terminal input may remain in scrollback.

```sh
npm run clarify -- ../resonance /path/to/prepared/resonance /path/to/model-root --try
```

Try “Repair café help” and then “Check hall occupancy and step-free entrances for a repair café.” Press Enter on a blank line to skip. The rehearsal uses three synthetic offers and an in-memory signed index. No fields, capability tags or account setup are required. The optional [review action](../src/text-discovery.ts) checks the initial search once, then processes the answer locally. A suggestion is unverified and nobody is contacted.

Omit `--try` to reproduce [EXP-006](experiments/EXP-006.md). The [runner](../scripts/dialogue-benchmark.mjs) validates the three bank hashes before scoring and prints aggregate counts. Exit 2 indicates a missed quality target. The separate `npm run semantic` command with `--text` above checks a real desktop pair, counts search calls and tests revocation during a question. The [local privacy assumptions](threat-model.md#local-clarification) require a shared trusted evaluator. [Resonance issue 49](https://github.com/Planetary-e/resonance/issues/49) requests session-bound local refinement for independent clients.

## Evaluate a local language model

This optional [experiment](experiments/EXP-007.md) uses the same three paths. New runs require [offline Qwen](local-network.md#local-qwen-setup). EXP-007 records the historical system-model results.

```sh
npm run reason -- ../resonance /path/to/prepared/resonance /path/to/model-root --pilot
npm run reason -- ../resonance /path/to/prepared/resonance /path/to/model-root
```

The first command evaluates a 30-row sample of EXP-006. The second runs the frozen comparison on three new banks. Allow several minutes. Only synthetic bank data is supported. Launch from a trusted checkout in a session permitted to access the local model service. A sandbox can report the model as available yet block generation. Inspect call and failure counts before interpreting any quality score. A setup error exits 1. A completed full comparison below the quality thresholds exits 2. A pilot always reports its result without enforcing those thresholds.

The [runner](../scripts/reason-benchmark.mjs) performs all retrieval with the pinned Resonance packages in memory and the existing Nomic model. The [Qwen worker](../src/qwen.ts) reviews only permitted synthetic descriptions in a separate process. Review the [privacy assumptions](threat-model.md#on-device-language-model-experiment) before considering any extension. The browser uses [Gemma](local-network.md#local-gemma-setup) for approved assistant tasks. This shortlist evaluator stays experimental.

## Review a search before retrieval

Use the previous three paths and the same Mac requirements. Only synthetic requests are appropriate. The interactive rehearsal uses invented venue offers and performs no relay communication.

```sh
npm run before -- ../resonance /path/to/prepared/resonance /path/to/model-root --try
```

Try “I need help with a venue.” The local model may ask one question. If asked, try “A repair café with 40 attendees and step-free entrances.” Inspect the resulting draft. Type `EDIT` to replace it, for instance with “Check hall occupancy and step-free entrances for a repair café.” Verify the new preview. Type `SEARCH` to approve it or press Enter to cancel. The approved wording includes the answer unless you edit it. The preview expires two minutes after planning begins. No contact follows a match.

To try the same approval flow with the short-opening rule, append `--short` to the `--try` command above. It asks a general outcome question when the opening contains fewer than ten whitespace-separated words. It uses Nomic for the approved search and does not start either language model. This control is selected explicitly. The launcher never falls back to it after a failed model call.

The following commands run the development sample, the full Qwen comparison, or the full comparison with both models.

```sh
npm run before -- ../resonance /path/to/prepared/resonance /path/to/model-root --pilot
npm run before -- ../resonance /path/to/prepared/resonance /path/to/model-root
npm run before -- ../resonance /path/to/prepared/resonance /path/to/model-root /path/to/trusted-mlx-installation
```

For the optional Elephant-1 9B MLX 4-bit comparison, supply an existing trusted installation outside Git with `venv/bin/python` and `model/` containing the [verified files](../scripts/elephant-before.py). Appending `--try` to that command uses Elephant for the rehearsal. No dependency or weight download is attempted. The full command can take tens of minutes. Exit 1 indicates an unavailable model or setup error. Exit 2 indicates no tested model met every quality criterion. The 30-request pilot reports the same metrics without enforcing the quality gate. See the [experiment](experiments/EXP-008.md) and [privacy assumptions](threat-model.md#pre-search-review).

## Compare local ranking

Use the verified model and the same three paths as above. The first command tries the optional ranker with a private follow-up. The second asks before searching for short openings and lets you edit or decline the preview. Use invented text only. Terminal history can retain input. Neither command contacts a peer.

```sh
npm run clarify -- ../resonance /path/to/prepared/resonance /path/to/model-root --try --ranked
npm run before -- ../resonance /path/to/prepared/resonance /path/to/model-root --try --short --ranked
```

Omit `--ranked` to restore the earlier reviewer. No generative model is required. The first two comparisons below use real local embeddings and signed in-memory discovery. They print aggregate results and return exit 2 if the primary comparison misses a quality criterion. The last command checks a private follow-up, expiry-sensitive receipts and revocation with two disposable desktop profiles and a loopback relay. Use `--text` for its baseline.

```sh
npm run rank -- ../resonance /path/to/prepared/resonance /path/to/model-root --development
npm run rank -- ../resonance /path/to/prepared/resonance /path/to/model-root
npm run semantic -- ../resonance /path/to/prepared/resonance /path/to/model-root --ranked
```

See [EXP-009](experiments/EXP-009.md) and the [trusted-process limits](threat-model.md#local-ranking). This experiment grants no permission to fetch an original or contact anyone.

## Evaluate peer communication

[Decision 023](decisions/023-resonance-handoff.md) updates the [original experiment](experiments/EXP-014.md). The [paired comparison](experiments/EXP-017.md) exercises the six upstream changes at the pinned revision, a scoped application protocol with handoff retention, independently enrolled device proofs, delivery without simultaneous connectivity and direct UDP. Run from Planetary with fictional profiles only.

```sh
npm run test:channel -- ../resonance /path/to/prepared/resonance
npm run benchmark:transport -- ../resonance /path/to/prepared/resonance
```

The optional direct trial needs worker dependencies available under the source tree. Use an isolated copy as described in [EXP-017](experiments/EXP-017.md). Never turn on ICE for a participant based on a match alone.

The [independent node rehearsal](experiments/EXP-020.md) uses the encrypted mailbox on one Mac and an offline Linux container. Each endpoint owns its database, pins, signing keys and consent. The runner explicitly selects this route. It never falls back to native TLS or initiates direct address negotiation.

```sh
npm run test:resonance-nodes -- ../resonance /path/to/prepared/resonance
```

## Capability map

| Capability | At the reference revision | Where Planetary can use it |
|---|---|---|
| Scoped identity and cryptography | `@resonance/core` exports generation and verification for publication and relationship keys, signed records, shared secrets and encrypted messages. The two probes exercise signed discovery and hybrid pairwise communication through public exports. | Pass opaque publication and generation references through the discovery adapter. Keep durable user identity, authorization and relationship policy in Planetary. [Core exports](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/packages/core/src/index.ts) |
| Capability publication and expiry | The desktop keeps originals client-side and sends a signed leased index with scoped keys, a fingerprint and a keyed commitment. The probe verifies index acceptance, exact duplicate handling, expiry and signed withdrawal in the relay index. | Use the discovery original for a reviewed offer description. Keep task input and private source records on the respective participant nodes. [Client-held design](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/docs/developers/v0.4-client-held-discovery-architecture.md) |
| Discovery and semantic matching | Desktop uses local Nomic embeddings, query rewriting, scoped binary fingerprints and local ranking of results merged from relays. The relay has complementary Hamming search. The probe verifies ranking on fixed bit patterns. The desktop experiment found false matches in a small English development set. Other languages and field quality remain unmeasured. | Translate a concrete contribution into a minimal need, retain route limitations and make any reported relevance explainable to the requester. [Embedding](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/packages/core/src/embedding.ts) · [Desktop evidence](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/docs/evals/v04-client-held-application-integration-2026-12-03.md) |
| Channel setup and disclosure consent | The default desktop path uses signed storage receipts and an offline request to establish a channel. `ContentGrantStore` binds the grant to the requester, channel and exact original. An older synthetic probe tested a grant and a denial on a fixture channel. | Map the owner's explicit action and the result of reading an original. Capture the different approvals for task scope, execution, sharing a finding and later use in Planetary. [Content store](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/packages/node/src/content-grant-store.ts) · [Default channel evidence](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/docs/evals/v04-desktop-channel-discovery-recovery-2026-12-09.md) |
| Private message delivery | The desktop client-held content record recognises signed requests, grants and committed-original responses. The Node v2 channel exposes versioned application payloads, local handoffs and encrypted mailbox delivery. | Keep owner approvals in Planetary. Test delivery through the Node adapter separately before migration. [Desktop routes](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/packages/app/src/server/api.ts) · [Content record](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/packages/core/src/content-delivery-v1.ts) · [Protocol v2](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/docs/developers/protocol-v2.md) |
| Offline delivery, recovery and availability | Relays carry encrypted requests and signed repair state. Desktop upstream tests cover restart/replay, protected admission, and recipient durable acknowledgement. The original owner has to return for disclosure. The older probe tested encrypted replay. | Preserve explicit pending and unknown states. Reconcile under the same task ID, recheck consent and expiry, and track transport acknowledgement, task acceptance, execution and verified outcome independently. [Relay guide](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/docs/developers/relay-discovery-v0.3.md) · [Desktop recovery evidence](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/docs/evals/v04-desktop-channel-discovery-recovery-2026-12-09.md) |
| Withdrawal and closure | The desktop exposes publication withdrawal and channel closure separately. The probe verifies that signed withdrawal removes the offer from discovery independently of local task closure. | Cancel work, withdraw discovery and revoke future relationship consent as independent effects. Trace which copies remain with recipients. [Desktop routes](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/packages/app/src/server/api.ts) · [Planetary privacy requirements](../PRIVACY.md) |

## Client differences

| Surface | Exposed behavior and scope |
|---|---|
| Desktop | The Tauri UI talks to an authenticated loopback HTTP/WebSocket backend. Its separate state, selected relay configuration, consent inbox, renewal and replay make it the strongest candidate for a managed local service. The current HTTP routes are UI-facing and carry no published cross-repository compatibility promise. [Desktop start command](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/packages/app/package.json) · [Loopback server](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/packages/app/src/server/server.ts) |
| Node API | [PairwiseChannelManagerV2](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/packages/node/src/pairwise-channel-v2.ts) supports invitation review, application messages, optional direct delivery and cancellation. See [the comparison](experiments/EXP-017.md) for limitations. |
| CLI | The documented `resonance` command supports `init`, `publish`, `search`, `inbox`, `connect`, `channel` and `withdraw` for v2. Interactive `/disclose` sends scoped text on established v2 channels. Use the CLI for manual checks of v2. Its prompts, text output and flow make it a weak stable automation boundary. [CLI commands](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/packages/node/src/cli.ts) · [Channel command](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/packages/node/src/commands/channel.ts) |
| iOS and Android | The Capacitor pilot uses the bundled local model, v2 publication and mutual consent, encrypted device state, reconnect and opt-in volunteer replication. Mobile uses explicit relay configuration and OS-controlled background work. Device power, suspension, push delivery and physical operating evidence remain pilot work. [Mobile pilot](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/packages/mobile/README.md) · [Volunteer scheduling](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/delivery/decisions/DEC-028.md) |
| Relay and evaluation | Relay runtime supports signed index custody, authenticated links, mailbox journalling/replay, repair, admission and optional private routing. `@resonance/eval` plus targeted suites cover matching, storage, crash/recovery and privacy questions under stated fixtures. Broader reliability, resource, timing/metadata privacy and independent-operator targets remain open. [Relay guide](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/docs/developers/relay-discovery-v0.3.md) · [Evaluation commands](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/README.md#reproduce-the-evaluations) · [Acceptance KPIs](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/docs/developers/v0.4-acceptance-kpis.md) |

## Proposed discovery adapter

The signed-index demo adapter covers publication, withdrawal and matching. The [browser channel adapter](decisions/026-browser-channel.md) also uses the Node mailbox for task delivery. The other routes below describe upstream capabilities examined in isolation. Prototype a versioned local discovery integration with a single synthetic profile managed by each participant. Pin the pilot service image or exact checkout, negotiate protocol capabilities during startup, own a separate session per profile and keep session credentials out of domain records. Direct workspace links are useful for probes and share runtime and dependency churn. The npm packages are private workspace entries, so published semantic-version dependencies would need an upstream release process and compatibility contract. Embedding the relay would expand Planetary's operational and trust surface. [Planetary transport interface](../src/transport.ts) · [Resonance workspace manifest](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/package.json) · [Core manifest](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/packages/core/package.json)

| Planetary operation | Candidate service mapping and limits |
|---|---|
| Publish, withdraw and discover a capability | `POST /api/items`, `DELETE /api/items/:id` and `POST /api/search` address original publication and discovery. Verify the served route and keep `publicationId` and `generationId` opaque. |
| Request contact and decide original disclosure | `POST /api/client-held/requests` and `POST /api/channels` lead to a client-held channel. `GET /api/content-requests`, `POST /api/content-requests` and the `grant`/`deny` actions cover original disclosure. Treat a denial as an owner-side decision. Explicit denial notification to the requester needs a tested interface. |
| Exchange a task and receive a result | The default client-held create request body accepts `channelId` alone. Its response is bound to the committed publication original. Use Planetary transport after mutual authentication and separate connection consent. |
| Close a relation | `DELETE /api/channels/:id` closes the local channel and fences its content consent. Reconcile task cancellation and future contact authorization in Planetary. |

### Post-quantum compatibility

The revised pin includes opt-in [hybrid channels](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/docs/developers/hybrid-channels.md). Its [leased index](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/packages/core/src/leased-index-v1.ts) uses the existing [signing implementation](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/packages/core/src/crypto.ts). An upstream cryptography migration requires a separate compatibility run against a specific revision. Check signature rejection, signed lease size, publication, matching, withdrawal, duplicate handling, expiry and the UI boundary before updating the pin. Discovery signatures and [Planetary transport keys](post-quantum.md) have separate lifecycles. Neither upgrade establishes the other's security properties.

### Communication boundary

In the default demo, Planetary handles identity enrollment, authentication, invitation, acceptance, refusal, closure and task transport. Node certificates, enrollment identifiers and task data stay outside Resonance. The local mailbox handles its own thread grants, message delivery and replies. The older compatibility experiment at Planetary `0cb5a52` exercised Resonance content delivery in isolation. That path has been removed from the current probe. The isolated channel trials and opt-in browser channels use the pairwise API for synthetic task messages.

The updated desktop also offers one private refinement of a recent search ([upstream change](https://github.com/Planetary-e/resonance/pull/54)). The current Planetary reviewer continues to refine locally using already eligible candidates. Adopting a different discovery operation needs separate evaluation. [Planetary architecture](../ARCHITECTURE.md)

## Reproduce the local package probe

Run the [probe](../scripts/resonance-probe.mjs) from Planetary with Node 24, a clean tracked Resonance checkout and a prepared installation from the same lockfile. The probe defaults to the sibling `../resonance`. Pass a second path if dependencies are already installed in a separate checkout with a byte-identical lockfile. The probe imports declared export entry points and uses an in-memory signed discovery index. It makes no network requests and emits test outcomes and an aggregate record size.

```sh
node --experimental-transform-types scripts/resonance-probe.mjs ../resonance
# If the inspected checkout is read-only and has no node_modules:
node --experimental-transform-types scripts/resonance-probe.mjs ../resonance /path/to/prepared/resonance
```

On Node `v24.19.0`, the discovery probe passed with dependency lockfile SHA-256 `e3e67b16e088d880109bd1b2b418f7addb73967e59feb2ccf20bca948924b316`. It accepted the 930-byte signed offer with the original absent, recognized a duplicate, retrieved one complementary match against an unrelated control, excluded an expired generation and removed the withdrawn offer. The browser test passed in both modes. The earlier baseline and optional ranking desktop checks at `eaf83351` passed with zero additional searches after clarification. The model comparisons were outside this communication assessment. Historical experiments retain their original revision and model records.

Native clients, semantic relevance on representative queries, independent-network operation and privacy against timing, metadata and fingerprint correlation require separate evidence. [Desktop test evidence](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/docs/evals/v04-client-held-application-integration-2026-12-03.md) · [Fingerprint privacy evaluation](https://github.com/Planetary-e/resonance/blob/bfa248da85b1784ba3713c9a0b7d2c5bbe7143be/docs/evals/scoped-fingerprint-real-2026-10-18.md)
