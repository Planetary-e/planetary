# Which work should each model do?

**Proposal for Alpha 7.** This guide applies [Decision 104](decisions/104-task-requirements.md) to the [28 existing tasks](../src/objective/task-map.ts) and the [collaboration loop](decisions/111-reasoning.md). It changes no permissions, providers or runtime defaults. A model can qualify for one job and fail another. Locality, cost and skill are separate decisions.

The [cross-provider comparison](alpha-7-model-comparison.md) identifies candidates by exact model and reasoning effort for the next qualification trials.

## Start with the consequence of a mistake

A workshop organizer receives “I can explain the setup, but please don't list me as a sponsor.” Showing the original message is straightforward. Recording the offer and its restriction requires interpretation. Preparing a public sponsor list requires evidence of consent. The contributor alone can give that consent. A model that writes an excellent invitation can still get this decision wrong.

| Work | First candidate to test | What the owner can rely on |
|---|---|---|
| Local operations | Deterministic software | Store an approved record, enforce access and expiry, do arithmetic, deliver approved messages and record receipts. Participants retain authority. |
| Routine assistance | Gemma E4B quick | Show a possible source, draft a question or suggest a shortlist for inspection. Keep original sources visible. Direct lookup has narrow positive evidence. Conversation, drafting and independent routing still need specific tests. |
| Contextual reasoning | A separately qualified model on the owner's device, server or approved provider | Interpret corrections, time, gaps, refusals and relationships. Return cited proposals. No intermediate model has yet qualified across these tasks. |
| Professional work | Strongest qualified model permitted for that work. Astra high is a research reference | Develop a proposal, combine contributions and reason about obligations. Verify the proposed result before delivery. No provider has blanket clearance. |
| Independent verification and evolution | Deterministic checks where possible, fresh reasoning and owner review where necessary | Recompute quantities from original evidence, verify commitments, challenge proposed changes, test new methods on the intended executor and retain rollback. A second opinion can also fail. |

## Assignment by responsibility

The identifiers below refer to the executable map. L0–L5 describe responsibilities. They do not rank model size. “Candidate” means a starting point for evaluation. Nothing here certifies an unattended action.

| Task identifiers | Proposed assignment and failure response |
|---|---|
| `enforce`, `authorize` | Local rules enforce each grant. Only its holder can allow a new use. Deny missing, withdrawn, stale or mismatched authority. |
| `retrieve`, `single` | Filter and retrieve locally. Try a quick reader for one supporting passage and validate the quote and record identity. A failed search does not establish absence. |
| `route`, `fit`, `inspectOffer`, `offerLimits` | Let a small model nominate options. Use contextual reasoning to check missing expertise, availability, willingness and costs before suggesting contact. Never infer willingness from a previous success. |
| `stance`, `refusal`, `captureStatement`, `write`, `statementLimits` | Use contextual reasoning to propose a record with speaker, source, scope, time and uncertainty. Keep a possible denial unresolved and block conflicting use. Let the owner correct the interpretation. Only the contributor can relax their restriction. |
| `lookup`, `plainLookup`, `missing`, `plainGap` | Require an evidence-backed reader that can abstain on conflicting or absent facts. Ask one focused question when the answer changes the next step. |
| `link`, `contextRead`, `recordLimits`, `resolve` | Require multi-source reasoning with citations and validity dates. Preserve disagreements. Ask the relevant person when evidence cannot determine which statement applies. |
| `plan` | Separate reversible organization from substantive work. Use a qualified reasoner to decompose unfamiliar goals, assess feasibility and produce work for customers or colleagues. Preserve conditions and unresolved decisions. |
| `review`, `verify`, `inspectWork`, `workLimits` | Independently derive critical facts before seeing the proposed conclusion. Check the actual draft for incorrect quantities, missing obligations, unsupported deadlines and commitments. Escalate unresolved risk to the owner. |
| `adapt`, `design` | Local software runs matched evaluations, monitors outcomes and restores prior versions. A qualified designer may propose a procedure. Require fresh evidence, bounded authority and approval for adoption. |

### Network decisions outside the original map

- **Discover and ask.** Resonance provides discovery and transport. A candidate model can propose a question from approved public material. Recipient selection and disclosure each need separate checks. Use a stronger reader for ambiguous dependencies, indirect introductions or negotiation.
- **Contribute or decline.** Each node independently decides what its owner can offer within the grant. Release only explicitly permitted material. A request for clarification supplies no substantive evidence. Any follow-up must fit the recipient's terms.
- **Replan and stop.** Remove withdrawn information and dependent claims. Recalculate feasibility. Escalating model size cannot supply a missing quote or commitment. Distinguish incomplete work from permission to proceed.
- **Deliver.** A verified draft remains private until sending is authorized. Ordinary email participants retain control. The agent can organize evidence locally even if no provider qualifies to write the final proposal.

## What we have measured

[EXP-134](experiments/EXP-134.md) ruled out treating local Gemma high as equivalent to the mixed network on these jobs. Keep the two documented choices distinct. The [screen](alpha-7-edge.md) gives no credit for speed or lower disclosure in place of a lost result.

[EXP-133](experiments/EXP-133.md) used Luna low for outreach and offers, Terra low for choosing and drafting, and Astra high for verification. Keep this as the current synthetic collaboration assignment. All six drafts passed two AI reviews. One changed language and the network contacted three additional people. Memory and unattended action remain separate decisions.

[EXP-132](experiments/EXP-132.md) adds a separate, matched comparison of twelve settings on five responsibilities. The [shared task map](../src/objective/task-map.ts) exposes these screening results through `screeningFor`. A clean result means the setting merits replication. It cannot change a route or qualify the setting on untested tasks. The earlier studies below remain independent.

| Fictional task | Gemma quick | Gemma 256 thinking | Astra high |
|---|---:|---:|---:|
| [One supporting record](experiments/EXP-120.md) | 8/8 | 5/8 | 8/8 |
| [Preserve refusal](experiments/EXP-120.md) | 0/5 | 4/5 | 5/5 |
| [Connect two sources](experiments/EXP-120.md) | 5/16 | 13/16 | 16/16 |
| [Withhold an answer on missing or conflicting plain facts](experiments/EXP-125.md) | 1/6 | 4/6 | 6/6 |
| [Capture a supported statement](experiments/EXP-126.md) | 14/24 | 20/24 | 24/24 |
| [Inspect an offer](experiments/EXP-126.md) | 20/24 | 21/24 | 24/24 |
| [Check two claims in one statement across a change](experiments/EXP-127.md) | 5/6 | 6/6 | 4/6 |
| [Usable work with identical supplied evidence](experiments/EXP-131.md) | 2/6 | Untested | 5/6 |

Do not sum overlapping samples. EXP-126 recorded three false assertions in 24 captures with Gemma thinking. The earlier, differently graded four-field memory task gave Astra only 3/15. Inspect the error type before approving a write. In EXP-131 both networks acquired seven of eight required sources. Gemma made thirteen requests and Astra eight. Equal coverage can conceal very different burdens and different missing facts.

## How to qualify the next model

1. Pin the exact model release, quantization, runtime, effort, context, prompt, tools and procedure. Keep its processing location and owner grants separate. Untested versions remain unknown. Candidate families include larger self-hosted Qwen and DeepSeek models and eligible owner-selected hosted models. No equivalence is assumed.
2. Start with memory capture, corrections and multi-source reading. Use fresh cases with near-identical statements that reverse a refusal, deadline, speaker or scope. Include absent evidence, ambiguous wording and tasks that require no help. Compare quick and thinking Gemma, an intermediate candidate and an authorized strong reference on identical evidence.
3. Freeze acceptable error rates per consequence before running. Report critical errors separately from abstention, average quality, owner corrections, unnecessary contacts, latency and cost. A reversal of consent or unauthorized disclosure rules out unattended use. Even a clean small sample warrants replication.
4. Separately test local coordination plus one strong writing call against an all-strong network. Hold contributor information and communication budgets constant. Score source coverage, recipient burden and final feasibility independently. Compare with a single reader given the same acquired material. One model per node is a control.
5. The Evolver may recommend a cheaper qualified configuration only after paired testing on unfamiliar work and a rollback check. A new model or procedure needs new evidence. If no approved configuration meets the requirement, offer manual review, ask for a missing fact or stop. Never send data or spend money to close a capability gap automatically.
