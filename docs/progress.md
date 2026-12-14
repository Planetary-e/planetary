# Engineering progress

## Current milestone · 14 December 2026

**Locally demonstrated with synthetic participants.** A repeatable visit workflow runs on one machine. Two users have rule-based agents. One person uses independent test mail. This is the first N-000 engineering increment. Community selection, the wider research review and end-user demand remain open. No field or anonymity claim is supported.

Start with [the rehearsal](local-network.md), [Decision 007](decisions/007-local-network.md), [transport evidence](resonance-integration.md), [privacy risks](threat-model.md) and [EXP-002](experiments/EXP-002.md). The [roadmap](../ROADMAP.md) governs product priorities.

| Area | State and evidence |
|---|---|
| Implemented and locally tested | Three separate processes and SQLite stores. One pending venue task, explicit offer, refusal, expiry and revocation. SMTP with human-only replies. Approval, inspection, transfer and rollback of a single owner correction. |
| Integrated locally | Signed lease and Hamming search using a pinned Resonance checkout in optional mode. Fixed fingerprints. Browser journey passes with and without this adapter. Separately, package-level encrypted disclosure and replay pass under a fixture channel. |
| Semantic discovery | [EXP-003](experiments/EXP-003.md) exercised two desktop processes, real local Nomic inference and a loopback relay. Profile isolation, withdrawal, independent short-lease expiry and outage detection passed. Six of eight hits were irrelevant. The useful paraphrase tied with an explicit exclusion. [EXP-004](experiments/EXP-004.md) removed those six errors and 92 irrelevant holdout hits while retaining all 13 relevant pairs using additional participant-confirmed constraints. The browser applies the [same rule](decisions/008-relevance.md) to fixed venue templates. It has no semantic contact path. |
| Text-only suggestions | [EXP-005](experiments/EXP-005.md) tested 300 new English requests across three synthetic sets. Precision rose from 60.67% to 78.64% against first-result selection, with nine fewer correct suggestions. Use only in a trusted, disposable local pair. No contact or task authorization. |
| Local clarification | [EXP-006](experiments/EXP-006.md) compared 600 new requests. A single optional free-text answer improved precision and resolved 32 of 104 paired openings. Correct no-match abstentions rose by six overall and fell by ten in one bank. Prompt burden remains high. [Try the offline rehearsal](resonance-integration.md#try-one-private-follow-up). |
| On-device model | [EXP-007](experiments/EXP-007.md) compared Apple SystemLanguageModel with EXP-006 on 900 new synthetic requests. Correct abstentions increased from 243 to 288 of 299, while useful suggestions fell from 281 to 176. The model failed the quality criteria. Keep [model assessment](decisions/011-local-language-judge.md) separate from the default workflow. |
| Simulated or designed | Task messaging, WhatsApp and scripted human responses in the benchmark. Optional provider adapters use mocked HTTP. No credentials or external inference are required. No semantic discovery across machines. |
| Independently reviewed | Architecture, product, research, privacy, code and browser QA for this local slice. The reviews found stale approvals, a lost contact acknowledgment, duplicate confirmation after restart, reply retention and incomplete previews. Corrections and regression tests were added. There is no independent production approval. |
| Field validated | None. The location, people and availability are invented. The operator controls every tab. |

## Reproduce and inspect

The initial clean Planetary revision was `10c467b`. The original check passed on Python 3.14.7 with 23 documents and four fixtures. Resonance was read only, revision `8e38db6`. The first run used macOS, Node 24.19.0, npm 11.17.0, a cached Chromium headless shell and locally installed dependencies from a second checkout matching the Resonance lock. No additional service was installed. An npm advisory prompted a Vite patch to 7.3.8. The subsequent audit reported zero known vulnerabilities at the time of the check.

Run the [verification commands](local-network.md#verification) from the Git root. The local suite includes real sockets, a simulated lost acknowledgment, independent restart and privacy-marker checks, a browser journey and 42 scripted comparisons. Initial sandbox socket denial required a loopback-enabled environment. Chromium was supplied via CHROMIUM_PATH. The optional sibling probe, signed-index app mode and [offline semantic run](resonance-integration.md#run-semantic-discovery-offline) are outside CI. The semantic follow-up used the cached model and existing dependency installation. Independent Resonance and QA investigations informed the setup. Privacy and QA reviews prompted response validation, credential rotation, an explicit empty-result check, interruption cleanup and reporting of ties. The root session implemented and retested the changes.

- [Commands and views](../src/contracts.ts), [owner transitions](../src/workflow.ts), [rule versions](../src/agent.ts), [policy](../src/policy.ts) and [transport](../src/transport.ts) define the current scope.
- [Host](../src/server.ts), [storage](../src/storage.ts), [launcher](../scripts/demo.ts), [browser](../web/main.tsx) and [test mailbox](../src/mailbox.ts) implement it. Run [process tests](../tests/network.integration.ts) and [browser QA](../tests/visit.e2e.ts) after changes.

## Next session and backlog

1. **Highest value** — Compare a directory and email with a consent-based discovery flow for an unfamiliar organizer and multiple candidate advisers. Include a newcomer, no relevant offer, refusal, silence and an unnecessary introduction. Hold time and follow-ups constant. Count unwanted requests and abstentions. Never select a contact by score alone.
2. **Integration** — Use separate synthetic desktop profiles for a reviewed request to disclose one original. Test denial, explicit grant, recipient commit, restart and withdrawal. Keep this separate from automated ranking. Arbitrary task and result delivery remains unavailable. Never modify Resonance without authorization.
3. **Reliability** — Support editing and post-confirmation amendments, bilateral cancellation and explicit disposition of retained evidence. Separate node-specific pairing and device keys from ephemeral demo credentials. Exercise crash points, resource ceilings and migration before independent-device trials. Revisit the single-request snapshot and polling before concurrent use.
4. **Research** — Reserve unfamiliar cases. Separate relationship from procedure effects. Compare provider quality only on approved fixtures with budgets and accounting. No autonomous tools, private model inputs or universal reputation.
5. **Channels** — Resolve the [WhatsApp gates](whatsapp.md) separately. Test consented provider email using task-scoped addresses only after authorization. Measure comprehension, unwanted contact, workload and time in two languages.

## Development organization

The [Codex agent format](https://developers.openai.com/codex/subagents/) was checked against the fetched manual, Codex CLI 0.177.4 and the session’s model inventory. All thirteen requested model and effort combinations were available and are defined under `.codex/agents/`. They govern development only. Launch from the trusted Git root. File syntax was parsed locally. Automatic discovery in a fresh client remains to be verified.

The root session coordinated and integrated. It did not expose a verifiable exact model variant or reasoning setting. The initial independent investigations and later focused reviews used GPT-6.3 Astra at max for architecture and research, high for product and xhigh for privacy and independent code review. GPT-6.2 Sol ran Resonance work at xhigh and backend mail, frontend and independent QA at high. Three concurrent worker slots required batches. One additional privacy review caught a stale confirmation race during the final peer check. The mailbox now compares the reviewed reply ID on append. No per-role cost or smaller-model comparison was measured.
