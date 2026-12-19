# Threat model for the community project demo

**Scope.** These are review criteria for the synthetic local demo under the
[privacy requirements](../PRIVACY.md). Each protection needs executable evidence.
Assume one trusted developer controls the machine, clock, test mailboxes and
participant switcher. That operator can impersonate every role and inspect stored
data. Separate stores and views alone cannot protect real users on this host.

## External synthetic comparison

The [optional research runner](../benchmarks/README.md#frontier-comparison) invokes the Codex CLI on fixed synthetic data with an explicit opt-in. The product never calls it. Account usage, service metadata and prompt processing remain visible to the provider. A fresh working directory and ephemeral session do not guarantee provider deletion. Study fixtures retain synthetic scores and aggregate usage. Never run this pathway with participant data.

## Open objectives and local inference

The [numerical comparison](decisions/036-numerical-limits.md) permits a contributor to release eligible labels and a quantity name. These can reveal preferences or bounds, especially across repeated requests. The statement reflects what the contributor claims to have checked. Authentication cannot establish that the measurements are accurate, use the same units or refer to the same options. Read the draft and decline unwanted disclosures. Even with both records the calculation supports only the stated limits. Gemma may miss a restriction or see one where none exists. The comparison never authorizes action or substitutes for the independent review before joint planning.

The [general rehearsal](decisions/028-general-collaboration.md) uses one generic discovery category. The relay can observe publication and delivery metadata, including timing, sizes and linkable activity. Exact offers, released questions, answers, supporting evidence and consent flags traverse the verified encrypted channel. The requester’s original objective, success criterion and verdict have no wire fields. Scripted checks for selected plaintext markers in relay files cannot establish anonymity.

The local process decrypts selected notebook entries and optional process lessons. The tool-free Gemma model can see the disclosed inputs for one operation. An embedded instruction or hallucination can still influence a proposal. Copying it to a draft requires an explicit action. A person must check it before sending. A human may retype sensitive content. Neither model instructions nor provenance labels prevent that. Test email is a separate consent route, accessible to the local operator.

Process lessons are encrypted with the owner’s local memory key and separate authenticated context. Expired lessons are excluded and pruned on access. Feedback text can itself contain identifying details. Use process observations only. Closure stops further task use when observed. Previously approved lessons can remain readable to their author up to their own deadline. Applying a relationship lesson requires renewed bilateral opt-in and matching enrollment. Task snapshots, local mailbox, browser memory and software keys remain accessible on the device. Logical removal provides no forensic deletion guarantee.

## What crosses a boundary

| Observer or source | Exposure or failure | Required limit |
|---|---|---|
| A, the organizer, and A’s agent | B’s private notes could accompany a venue recommendation. | Send only B’s approved findings. Keep private notes and procedure history on B’s node. |
| B, the contributor, and B’s agent | A’s full objective could reveal identity or unrelated plans. | Send only the reviewed request. B can decline without explaining or accepting future contact. |
| C and the communication provider | Copies, addresses and thread metadata can identify people. A misleading reply could change the plan. | Preview recipient, channel, identity and text. Deliver replies to A’s human-only inbox. Keep bodies and headers outside agent inputs and learning by default. A records a decision separately. |
| Discovery services and relays | Reused identifiers, rare capabilities, timing and traffic volume can link sessions. | Publish minimal expiring offers. Keep task details private. Scope identifiers to the exchange. Compare relay observations across sessions before external use. |
| Inference provider | Inputs, account and connection metadata can identify the sender. | Use deterministic local inference for the demo. Failure never authorizes switching providers. |
| Other users, web pages or compromised components | Unauthorized actions, cross-node reads or accidental disclosure through diagnostics. | Restrict local listeners to loopback, check browser origins and hosts, enforce access on the server and return only fields needed by that role. Keep payloads out of logs. |
| External messages, documents, web pages, agent output and generated software | Embedded instructions could trigger disclosure or change permissions. | Treat content as untrusted data. Render as text. Use bounded declarative procedures. Keep generated code execution disabled pending isolation and resource controls. |

**Confidentiality** limits who can read content. **Privacy** also limits collection,
use and retention. **Authorization** permits a specific action. **Data sovereignty**
includes the owner’s ability to inspect, correct, withdraw and remove local data.
**Pseudonymity** substitutes an alias. **Anonymity** would prevent a specified
observer from identifying a person. **Unlinkability** would prevent that observer
from connecting their actions. Neither has been demonstrated. A recipient may
retain delivered copies after withdrawal.

## Permission and recovery tests

Check the owner, operation, task, purpose, recipient, route, fields, retention
and validity immediately before each effect, including cached delivery. A new
recipient or changed draft needs fresh review. Keep permissions for reading,
inference, tools, sending, retention, learning and future contact independent.
One participant cannot grant another’s consent.

| Synthetic test | Evidence to collect |
|---|---|
| Try missing, refused, expired, revoked and out-of-scope grants. Include the exact expiry instant. | No protected read, write, inference call or delivery. Explain the blocked operation and allow unrelated work. |
| Interrupt before dispatch and after delivery but before acknowledgment. Reconnect, restart and retry with the same operation ID. | Recheck consent. Count at most one effect. If delivery is uncertain, reconcile before retrying. |
| Put distinct markers in A’s objective, B’s notes and C’s reply. Exercise success, refusal and malformed input. | Inspect unauthorized views, stores, network payloads, model inputs, browser assets, errors and logs for leaks. |
| Send duplicate, ambiguous, automated or instruction-bearing replies. | No automatic confirmation, new permission, channel switch or repeat outreach. Flag uncertainty for human review. |
| Close a task without reuse permission and reopen the stores. Approve only B’s correction, then roll it back. | No unauthorized retained content, learned rule, contact profile or relationship. Only the approved method changes. Access stays fixed. |

Stop an affected route on disclosure, isolate the synthetic case and retest after
repair. Before real participation, verify authenticated node isolation, reviewed
transport security and deletion across derivatives, backups and logs. A compromised
host remains outside this demo’s protection.

Review guidance from OWASP covers [authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html),
[browser requests](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html),
[agent permissions](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html)
and [logging](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html).

## Local evidence and residual risk · 14 December 2026

[Process tests](../tests/network.integration.ts) exercised separate browser tokens, restart, duplicate submission, revocation and marker absence in local views, stores and captured logs. [Policy tests](../tests/policy.test.ts) exercise scope mismatch, stale grants, lost acknowledgments and cancellation. [Mailbox tests](../tests/mail.test.ts) cover unsupported mail, duplicates and a later reply invalidating confirmation. A raw reply is available to Alex as a volatile preview. Its ID may remain in an approved confirmation. No reply is sent to the optional inference adapter.

Owner browsers and the external test mailbox still use plain loopback HTTP or SMTP, local credentials, unencrypted SQLite and private launchers. Protect the runtime directory. The trusted operator, OS and local browser can observe identities, drafts, content and timing. Process isolation cannot mitigate compromise of this account. The application cannot retract copies, establish real identities, guarantee deletion or resolve every race across independent nodes. A final grant check cannot cancel a send already dispatched. No generated code, standing relationship or external provider route is enabled in the demonstration. Independent review covered the synthetic flow only.

## Node authentication

The [mutual TLS tests](../tests/auth.integration.ts) reject missing and untrusted client certificates, a substituted server and wrong pins. The [identity tests](../tests/identity.test.ts) exercise file permissions, expiry, enrollment, rotation recovery and older snapshots. The [process test](../tests/network.integration.ts) checks trust changes on both sides, replay after re-enrollment and denial on the old plaintext route.

A [channel-bound proof](decisions/018-post-quantum-identity.md) and mutual TLS authenticate possession of both paired keys. The [channel tests](../tests/channel.integration.ts) reject replay and signer substitution. The owner must independently verify the fingerprint. The host, local clock, OpenSSL and application code are trusted. A certificate can identify repeated connections, and the same machine can observe addresses, timing and traffic size. Keep separate keys for unrelated pairs. Protect private keys, trust files, launcher links and database backups. The [Secure Enclave provider](post-quantum.md#key-custody) protects the signing key and seals the TLS key at rest. The TLS key enters process memory and the local account can invoke signing after first unlock. The peer receives no hardware attestation. On Linux the [TPM profile](decisions/019-linux-tpm.md) encrypts both keys at rest. The running process signs in software and remains usable after a TPM outage. Software fixtures store plaintext private keys. A compromised account, restored trust file or rolled-back runtime can defeat local revocation. After compromise, both operators must remove the old pins and verify new keys.

A local trust change blocks new operations when checked. An in-flight disclosure can still complete. A disconnected peer can retain a copy or a pending task until expiry. A new enrollment cannot make a remote node forget delivered data. The [pairing protocol](decisions/015-node-authentication.md) assumes one honest application per runtime and provides no multi-device synchronization, anonymity or internet exposure controls.

## Multiple peers

Each [relationship](decisions/016-multiple-peers.md) has a dedicated listener on the adviser, a distinct pair of certificate pins and a separate SQLite store. Only the authenticated owner's API can select a peer by local name. The owner token can access all of that owner's workspaces, including the list of local names. Keep the launcher and runtime private. Separate keys reduce direct correlation across pairings. They cannot hide shared addresses, timing, fixture text or the operator's activity. The test mailbox is shared within one organizer's runtime and controls each thread separately.

The [four-node tests](../tests/peers.integration.ts) try a trusted client against another listener, reuse a scope at the same revision, replay foreign task and close references, and replay retired enrollments after a restart. The [browser test](../tests/visit.e2e.ts) checks switching while editing a private goal and before and after consent. Revoking a peer has no broadcast effect. Other workspaces continue with their own grants. Each process still shares its CPU, filesystem and owner authority across its workspaces. A malicious local operator, resource exhaustion or a compromised application can affect several peers. No denial-of-service or multi-machine safety claim follows from these tests.

## Private routes and recovery

The [machine rehearsal](machine-trial.md) keeps HTTP owner access and mail on loopback. Named private routes require a literal enrolled address and explicit launch opt-in. The adviser accepts connections on that interface. A host on the network may observe addresses, timing and traffic sizes or attempt connections. Limit reachability externally. Handshake timeouts and a connection cap do not provide denial-of-service protection. Peer sessions require [hybrid key exchange](post-quantum.md), classical certificates and independent ML-DSA-65 proofs. No anonymity or fully post-quantum security claim follows.

A busy listener or disabled route leaves local owner controls available. An offline cancellation is effective locally before any retry. The other node can retain its state until an acknowledged close, its own withdrawal or expiry. An observed missing key with a surviving public certificate leaves a local loss marker. A file restored before the loss was observed, a rollback of the entire runtime or control of the original device can defeat local detection. Revoke at both ends through independent operators. Restoring trust requires fresh human verification. Project data and old archives can remain unencrypted at rest. See [private notes](#private-agent-notes) for the separate notebook policy.

## Mutual connection

The [connection tests](../tests/connection.test.ts) exercise scope substitution, reordered close, lost acknowledgements, explicit decline, expiry at the decision boundary, legacy state and a revocation during dispatch checks. The [process test](../tests/network.integration.ts) verifies the recipient views and synthetic markers in SQLite before disclosure. The [browser journey](../tests/visit.e2e.ts) checks both acceptances with no task present, separate sends, both connection refusals and disconnection.

The invitation itself reveals an interest in an offer or a mailbox channel. An observer can correlate the fixed route, aliases, identifiers, times and traffic. No goal, district, group size, proposed time, venue or message body belongs in these control packets. The organizer project ID stays local. A separate task ID is assigned at release. The adviser may remember up to 64 canceled invitations for a live offer to reject reordered packets. The test mailbox retains channel, thread, expiry and decision records to prevent replay, including after closure. These records and delivered mail persist in the local test database. Set a retention policy before using real data.

An owner command needs the correct session and current view revision. Only the recipient can accept. A fresh consent check precedes task dispatch. Recipients check again at acceptance or mailbox append. A disconnect blocks new effects, including fresh mailbox reply reads. A preview or copy already delivered cannot be recalled. An offline peer may see a pending request until withdrawal arrives or the lease expires. These checks assume trusted local clocks, fixed peers and honest application code. They do not authenticate strangers on a network or protect against a malicious sender putting unsolicited bytes on a socket.

## Local capability filtering

The disposable desktop driver holds both sides' synthetic scope choices in one trusted process. Approval lasts at most one hour. Revoke removes future eligibility immediately, including when a relay withdrawal fails. The process retains used publication IDs until shutdown to reject recycled receipts. The test driver sees raw IDs and scores. The matching API returns eligible IDs and scores only. Repeated searches can reveal likely skills or exclusions. Before remote operation, address probing, scope authentication, retention and vocabulary negotiation. No production anonymity claim follows.

The venue demo has a fixed request. An incompatible offer returns the same empty result as an absent one. A replaced offer blocks the connection invitation. Revocation blocks a subsequent task check. A withdrawal between that last check and network delivery can still race with transmission. The recipient checks again before accepting work. Already delivered summaries and messages cannot be retracted.

## Natural-language suggestions

Only use synthetic data in the disposable local pair. Its trusted operator and offline encoder can observe both reviewed descriptions. Publishing sends the approved description to its own desktop for normal indexing. Search sends the request to its own desktop. No additional content is fetched from a peer. An opaque hit alone cannot authorize processing another person's private description. Model vectors and excluded words are sensitive derivatives. The local matcher retains them in memory for up to one hour, clears its owned vector copy and exclusion set on expiry, cancellation, local revocation or closure and never persists a profile. This is not a secure-erasure guarantee for the runtime, native model or desktop.

Local revocation stops future suggestions. An existing desktop publication has its own lifetime. Use the separate withdrawal operation to remove it. Cancellation during publication attempts withdrawal after acknowledgment. If propagation fails the owner can inspect acknowledged IDs and retry. A lost receipt, abrupt termination or underlying desktop retention can leave data outside this guarantee. The trusted local owner operation is not a transferable credential. The same submitted action object is rejected on replay, but a fresh owner action is possible. Repeated queries can reveal information about a candidate. Do not expose this service to untrusted clients or treat it as anonymous distributed matching.

## Local clarification

The [review action](../src/text-discovery.ts) issues one approved initial search. Its wording and fingerprint have the same exposure as an ordinary search. A single fixed question omits names, scores, counts and offer details. Whether a question appears still reveals something about local evidence. The reply is approved separately and sent only to the trusted offline encoder with the original wording. It cannot change the approved search, trigger another lookup, contact an owner, save a preference or authorize a later action. Even a useful reply may describe something outside the retrieved candidates.

[Pending state](../src/clarification.ts) expires after two minutes or with the initial permission, whichever comes first. A new approved search, skip, abort or close invalidates it. An answer consumes the turn before asynchronous work. A repeated approval object is rejected within the same pair. This assumes a trusted local caller that creates approvals from participant actions. It cannot authenticate a copied object from an untrusted client. Explicit skip is reliable. Free-text refusal detection covers some English phrases and may misread others.

Cancellation signals reach model jobs and stale results are suppressed. Started native inference may still finish. The caller clears owned query vectors and releases pending callbacks. Strings, runtime and model buffers, process inspection, terminal echo and scrollback prevent guarantees of secure erasure. Operate only with synthetic descriptions in a disposable process. The trusted evaluator can see both parties' approved inputs. Separate devices would need a way to reconsider verified candidates without sending the reply or allowing repeated probing.

## On-device language model experiment

[EXP-007](experiments/EXP-007.md) is a synthetic-only comparison. The operator controls the participants, eligibility checks and model. The adapter needs separate, purpose-specific approval to compare each request, any clarification, and each eligible offer. The experiment simulates these grants in memory. A normal search or publication grant is insufficient. Real participant deployments would require authenticated binding to the owner, action and publication generation, plus a design for keeping offer descriptions on their owner's machine.

The [local evaluator](../src/local-reasoning.ts) gives the configured model approved text and transient letters for at most five offers. The order reveals priority. New runs use the [local Qwen worker](decisions/030-offline-qwen.md). Each case uses a separate request with no tools. The child reads a private Unix socket and the evaluator accepts only a bounded choice. Publication IDs, scores, judgments and credentials are excluded. There is no remote fallback. The report contains aggregates. The OS, model service and host remain trusted. This does not establish a guarantee about diagnostic retention, erasure or all host network traffic.

Participant text can steer a choice, including through malicious instructions. Check outputs against the approved shortlist and recheck cancellation and deadlines after generation. An unusable response yields no suggestion. No model output can edit a grant, run code, emit a message, alter ranking for future requests or initiate a second search. Revoking a grant stops use of a result but cannot retract data already processed. The driver grants the synthetic bank a 30-minute window and common cancellation signal. Unit tests exercise role-specific revocations. Revocation of the matching receipt alone would not invalidate an independent model grant on an already captured shortlist. Before any live use, link those lifetimes, recheck receipt eligibility immediately before and after inference, and enforce revocation by each owner. On interruption the launcher stops new work, signals the helper and waits for its exit.

## Pre-search review

[EXP-008](experiments/EXP-008.md) uses invented data and a local in-memory index. The trusted launcher selects an on-device worker with no tool access. Its intended inputs are the initial request, fixed instructions and the menu of possible decisions. No reply, candidate description, publication ID, score, label or preview is passed to the selector. The Qwen worker uses a temporary Unix socket. The optional MLX helper uses standard streams. Both accept only bounded choices. The optional MLX worker checks the external model files and decision module against pinned hashes, disables remote model access and runs with Python isolation and bytecode writes disabled. The interpreter, packages, host, model service and operator must still be trusted. A hash check does not sandbox code or prove artifact provenance.

Planning, answering and searching require distinct actions. A short-lived local object identifies each question and preview. An unused approval for a different preview cannot authorize the next one, even with identical words. A new approved planning turn invalidates the previous turn. The limit is two minutes from planning, or earlier on expiry or cancellation. Authenticated UI actions would be needed outside this trusted test. Holding a reference to a preview can retain its content in memory. Model service state, runtime buffers, terminal echo and scrollback prevent guarantees of deletion.

The proposed search includes any answer **verbatim**. Remove sensitive details before approval. The selector never receives those details, but the approved text is available to the local search adapter and embedding model. A future relay may see its derived fingerprint. Refusal detection covers some English expressions. Explicit cancellation is safer than relying on interpretation. Cancellation during a search prevents using its result but cannot retract data already sent. No automatic retry, recipient contact, new profile or learned preference follows.

## Local ranking

[EXP-009](experiments/EXP-009.md) uses approved synthetic text in one trusted process. Word sets, exclusions, schedules, size limits and vectors can reveal details even when the original is gone. Keep them out of receipts, telemetry, network packets and durable state. The reviewer clears request features after scoring and offer features on local revocation, expiry or closure. This cannot guarantee erasure in the runtime. In-flight calls can finish and the signed publication requires its own withdrawal.

Only a trusted experiment driver observes ordered publication IDs. The paired benchmark temporarily reuses identical hits and embeddings within a synthetic row. Never expose this observer or share a cache across participants in a live deployment. A private reply after retrieval stays inside the evaluator. A reply included in a pre-search preview can influence a fingerprint only after approval. Repeated searches, timing and even the presence of a suggestion can leak information.

Constraint extraction is fallible. Negation scope, units, optional extras and combinations of time and place can be misunderstood. Unrecognized or missing evidence does not establish compatibility. A suggestion cannot authorize disclosure or contact. For separate machines, avoid centralizing both originals or exchanging these feature sets. Establish consent and a separately evaluated protocol for any additional disclosure.

## Experimental Resonance handoff

The [local comparison](experiments/EXP-017.md) uses synthetic relationship keys, separate stores and one trusted controller. Local UDP negotiation is expressly authorized in the fixture. Even an unverified endpoint may see a relationship public key and signature during the proof. Reusing these across relationships can enable correlation. The native identity provider can protect the application signer on the Mac. Resonance channel secrets and disposable store keys still enter the test process. No real network address sharing is enabled.

A relay can observe timing, encrypted lengths and mailbox activity. Handoff removal is logical. The timed test controller accepts payloads in memory and can lose them in a crash. A separate SQLite handoff test reopens both stores after a local commit and before removal. It does not provide production recovery, remote recall or background deletion. Only a separate owner decision may authorize a task. A prior dispatch may still arrive after a local cancellation.

The [independent process trial](experiments/EXP-020.md) makes the local handoff and an opaque receipt atomic. Restart requires the original enrollment and renewed proof. A stored stop takes precedence over pending outbound data. Recipients can retain already delivered information. Never equate a transport acknowledgement with owner consent or an external action. A stale snapshot of both stores, a compromised endpoint or loss of the local device remains outside this guarantee. The rehearsal stores the disposable transport key beside its local encrypted database. It cannot protect against someone who can read both.

The [browser channel](decisions/026-browser-channel.md) uses its own runtime, public relay pin and software keys. It accepts a single compatible synthetic category. A match can reveal timing and category membership. Its private directory holds an encrypted Resonance database beside its test key and a separate plaintext workflow snapshot. Run only on a trusted machine. A missing receipt is ambiguous. A stale local finding cannot authorize sending to Sam without a fresh peer check. A revocation racing an already dispatched message cannot recall it. Both parties must be reachable to perform a new check.

The [deferred route](decisions/027-deferred-collaboration.md) can send an approved request or finding after restart. A paused or partitioned owner cannot know about a remote stop until it arrives. A relay could delay or suppress a close. Receive-only synchronization gives a visible close priority over queued work. It cannot guarantee global order. The original deadline and a live, task-bound check limit subsequent use. An operator who restores both databases or manipulates clocks can defeat local history. A shared IP can also introduce quota contention and timing correlation. The measured budget assumes two owners, one relay and small acknowledgement batches.

## Private agent notes

The [personal agent](decisions/021-personal-agent.md) accepts owner-entered text as data. Suggestions and short replies have no authority. The notebook endpoint requires the owner's local session, same origin, selected workspace, current process scope and a matching independent revision on writes. A peer certificate or mail credential has no access. Notes are absent from ordinary workspace responses. The private panel reads its own notebook while open. A different browser tab can retain an earlier view until it refreshes. An unavailable or stale response must never grant permission.

[Encrypted notebooks](decisions/022-encrypted-recall.md) protect saved notes in the workspace SQLite database. The revision, size and timing remain observable. The notebook key is available to the running node after unlock. The Mac device wrapper can be used after first device unlock without a new biometric prompt. TPM protection was exercised with an emulator. The synthetic software key file and database together suffice to read the notebook. Restoring an old database with its original key can restore old notes. Authentication cannot detect a complete rollback. Original backups, incomplete migrations and the rest of the SQLite database can contain plaintext. Use synthetic information only.

Choosing a comparison sends the displayed last message to the local node. Only this message and one selected note per model session go to the installed model. The app does not persist the comparison. A malicious instruction can distort a suggestion. The model has no tools or access to owner commands. Cancellation prevents applying late results and cannot retract text already processed. A separate private planning action sends the exact preview and passes zero to three selected active notes together to Gemma. A plan could repeat any of this information. It stays in the private panel until discarded, replaced or closed.

The host, operator, runtime and model files remain trusted. The [worker](../src/qwen.ts) verifies hashes, strips the parent environment and runs offline. Its macOS profile denies IP networking, restricts writes to a private temporary directory and restricts reads under user and temporary directories. The model file is an explicit exception. This does not isolate a malicious process running as the same OS user. A crash can leave temporary files. Memory erasure, OS diagnostics and all host traffic were not audited.

In [two-step reconciliation](decisions/028-general-collaboration.md#optional-review-of-two-drafts), Planetary keeps the independent draft and proposed plan in memory. The second session sees both the private draft and an approved disclosure. A misleading contribution can affect the result. A recorded lesson is a separate owner decision. Never paste another person’s disclosure into that record. Withdrawal checks cannot catch a remote change that has yet to reach the node. Neither stage authorizes any action.

[Iterative review](decisions/033-local-deliberation.md) creates additional transient copies of the last draft and its feedback. Both can repeat selected private data or carry malicious instructions. Recheck selection and permission on every step. Never authorize a tool or message from feedback. Only a final suggestion or question reaches the owner. The worker may retain prompts and generated tokens in RAM until it exits. No reuse across operations or owners is authorized. Cancellation cannot retract a completed inference. Treat swap, crash dumps and the host as part of the trust boundary.

A [private consultation](decisions/034-owner-consultation.md) may repeat sensitive text or ask for inappropriate details. A note number identifies a source without proving the question is justified. Skip suspect questions. The answer remains in the tab until cleared or the view closes and may influence the named local action. A draft can repeat it. Review the exact release and its model permission independently. The [note-only check](decisions/035-owner-evidence.md) excludes the task text. An unrelated selected note may prompt an irrelevant question. An origin label identifies who supplied a record without validating its truth or authority. Keep restrictions in the evidence and inspect any suggested plan before using it.

An [independent constraint check](decisions/032-constraint-verification.md) excludes proposed answers, drafts and lessons. The contributor’s source and any authorized follow-up remain untrusted. A generated answer pasted into a source field can still bias the review. The same Gemma weights can repeat mistakes across agents and prompts. Inspect the full reply for restrictions missing from a short source. A valid citation proves neither a right nor a capability. Do not copy private restrictions into follow-ups unless you choose to disclose them.

A [reciprocal challenge](decisions/031-reciprocal-challenge.md) can draw attention to a restriction that an owner intended to keep private. A model objection can repeat selected text even though the note, citation and analysis have no automatic release path. Copying a draft leaves it editable and subject to separate submission. A model may overlook a veto, invent a workaround or cite a record that says the opposite. An in-range reference proves only that the selected note exists. The owner must review the original evidence. The extra channel checks can fail when offline or rate limited. They cannot reveal a remote withdrawal that has yet to reach the relay.

An [optional peer clarification](decisions/029-follow-up.md) discloses a new question and possibly a new answer. Even asking can disclose the owner's uncertainty. The local gap check excludes the private objective and notes. A malicious message can still distort the suggestion. Each sender controls the exact words and a new model grant. Model permission never follows from the prior message. Check the original records before deciding. The numerical helper can mistake identifiers, units, dates and words for quantities, or choose the wrong equation. A displayed equality checks arithmetic only. Reviewed messages live in the same readable synthetic workspace as other task data.

[Clarification](decisions/024-personal-clarification.md) runs in the owner tab. The reply never goes to the inference service or peer. Only an explicitly reviewed correction can replace saved wording. The owner can inspect a proposed interpretation, override it or skip. Answers can be misunderstood or expose context if copied into an approved note.

The developer, a compromised browser or local account, accessibility tools or device input services could observe content. Hardware signing protection does not encrypt this database. An owner can paste third-party text. Rules for reported speech and quotes are incomplete, so the owner must check every extract.

Expiry is checked on access and at startup, with a minute cleanup interval while the node runs. Closed nodes can retain expired rows until the next start. Local time is trusted. A backward clock jump can affect elapsed retention. An observed deletion cannot be reversed by changing the clock alone. Corrections and forgetting update the active notebook. They do not wipe OS or browser memory, reset archives, backups or separate project copies. Clearing a project does not remove a separately confirmed notebook entry. Use the independent controls for both.
