# Product roadmap · Network first

**Agreed December 12, 2026 and expanded December 13.** Help people without technical expertise achieve something together, even when they start without knowing who can help. The planning horizon is approximately 18 months from kickoff. Workstreams overlap. Timing, community selection and thresholds depend on evidence and team capacity.

## Primary research and engineering objective · 16 December 2026

**18 December · Product consolidation.** Use [Planetary Alpha 1](docs/alpha.md) as the primary local product trial. Apply the existing outcome measure across the whole collaboration. Prioritize obstacles observed in the integrated experience. Keep experimental memory changes, autonomous decisions and provider calls out of this trial. See [Decision 056](docs/decisions/056-alpha.md).

Can individually learning assistants become collectively more capable over time with the same underlying model? Identify where an available solution is lost between finding a participant and returning joint work. Prioritize a controlled comparison of one model instance and a longitudinal network under matched budgets. Separate personal learning from relationship history and compare both against manual coordination. Preserve private ownership, revocability and agentless participation. Defer unrelated infrastructure. Integrate improvements only in the scope supported by evidence.

[EXP-057](docs/experiments/EXP-057.md) is the first controlled investigation. The original product outcome and field validation milestones below remain in force.

## What we measure

For each community and cohort, measure the share of eligible goals that reach a verifiable outcome by the agreed deadline with a contribution from someone the requester could not identify at the outset. Define eligibility and deadlines before searching. Include abandoned searches and unanswered requests in the denominator. Report existing relationships, strangers, individual goals and tasks requiring multiple contributions separately.

Also track time to first useful contribution, effort on both sides, irrelevant contacts, cost per outcome, voluntary repeat participation, concentration of requests and improper disclosures. Agent and message counts help diagnose activity.

## Product workstreams

| Window | What people can do | Evidence needed to proceed |
|---|---|---|
| M0–1 · N-000 | Express a real goal, correct its interpretation and accept or decline a proposal in an assisted prototype. | Review six disciplines, document existing practice and establish willingness on both sides. |
| M1–3 · Getting started | Start by voice or text without configuring AI. Choose what to ask and what to withhold. | People outside the team explain what will be shared, correct errors and stop the search unaided. Test in two languages. |
| M2–5 · Discovery | Find a relevant contribution without names or a complete public profile. Recipients can limit or decline requests. | Compare with the usual channel and a simple directory. Test missing and similar candidates and repeated requests. Review privacy before external use. |
| M3–7 · Joint action | Turn mutual interest into a concrete commitment and verifiable delivery. | Obtain confirmation from both sides and evidence of the outcome. Compare with a manual introduction. Test withdrawal, cancellation, silence and disconnection. |
| M5–10 · Learning | Reuse, correct or withdraw a method and collaborate again by mutual agreement. | Separate method, relationship and human memory effects on new cases. Test with another person and a fixed model. |
| M8–14 · Communities | Join from a second community with its own rules and search outside it with permission. | Replicate outcomes elsewhere without routine founder involvement. Measure volunteer workload, newcomer access and coordination costs. |
| M12–18 · Open network | Work across operators and agents while controlling identity and memory. | Verify interoperability, exit, portability, limits of anonymity and economic sustainability before expanding. |

## Universal participation

**WhatsApp and email interoperability are strategic priorities from N-000 onward.** Explore both in parallel. One person uses Planetary while the other completes their part in their usual app without a Planetary account, extra installation or agent. Both capabilities await validation.

### A common test for both channels

A Planetary user suggests a site visit. The other person replies through their usual channel with a different date. The requester accepts and the other person receives confirmation in the same thread. Both can amend or cancel the agreement. The verifiable outcome is a visit both people agreed to. Evaluate invitations to an optional web room separately.

| Proposed window | Work | Evidence needed to proceed |
|---|---|---|
| M0–1 · N-000 | Rehearse with synthetic data, first without agents and then with an agent drafting solely from the requester's instructions. | The recipient recognizes the sender, understands the request and can respond or decline within their channel. Distinguish simulations, manual intervention and live integration. |
| M1–3 · Email | Test sending, receiving replies and confirming across Planetary and two email providers. Limit access to the chosen thread. Leave the inbox and address book untouched. | Route every reply to the correct goal. Test matching subjects, copied recipients, duplicates, bounces and automated replies. Pause for review when attribution is uncertain. |
| M1–3 · WhatsApp | Assess Digital Markets Act (DMA) interoperability. Verify eligibility, access terms, identity, encryption, privacy and open-source compatibility. Measure the effort of enabling third-party chats. | Document requirements, costs, limits and a decision on whether to proceed. Record any access blocker and keep the email pilot independent. |
| M3–7 · Joint action | With authorized access, test live one-to-one WhatsApp exchanges. Repeat the same task by email. | Verify the agreement separately for each channel. Test refusal, blocking, withdrawal, silence and delivery failure. A failed delivery never authorizes switching channels or duplicate outreach. |

### Release criteria and measurement

- Before sending, show the sender the content, recipients and identity information exposed by the channel. Keep humans in control of sending in the first pilot. Explain confidentiality limits and which copies may remain outside Planetary.
- By default, exclude replies and metadata from models, memory, graphs and learning. Evaluate any agent access separately with specific permissions from the relevant parties and review of channel terms and applicable law.
- For each channel, measure the share of eligible requests that reach a confirmed outcome without external participants registering. Include dropouts, activation failures and unanswered requests. Compare time, effort and unwanted contact with manual coordination on the same channel.
- Separate existing contacts from people discovered through the network. Only the latter qualify for the main discovery metric. Collect evidence through consented tests. Keep private conversations out of telemetry.

See [Decision 006](docs/decisions/006-universal-participation.md) and the [privacy rules](PRIVACY.md).

## First priority N-000

1. Review network products, human–AI interaction, collective intelligence, autonomous learning, decentralized infrastructure and network economics. Record evidence, alternatives and falsifiable assumptions.
2. Select an accessible community with recurring goals, complementary skills and an existing channel for comparison. Validate the initial candidate, local initiatives seeking space and someone with relevant experience, before adopting it.
3. Prepare a transparent assisted experience for requester and contributor, including the [universal participation test](#universal-participation). Start with synthetic data. For a live pilot, obtain consent, explain human involvement and keep participant data out of GitHub.
4. Deliver a map of alternatives, a test script, success criteria, costs and a decision to proceed, change domains or stop. Compare with a human coordinator using the same tools. Adopt a simpler option if it achieves the same outcome with less effort and exposure.

## Parallel engineering work

Continue Resonance field validation and research on interoperability and inference. Start with synthetic data and use external APIs only where compatible. Evaluate local and distributed models while keeping launch independent of splitting a model across devices. Software trials test mechanisms. User demand and network value require their own evidence.

### Engineering trials available after prioritization

| Work | Dependency | Completion criteria |
|---|---|---|
| [P-001](docs/P-001.md) · Local contract | None | Reproducible refusal, consent, delivery and retry |
| P-002 · Transport | In parallel with P-001 | Run the [feasibility test](docs/resonance-integration.md) and document the actual API or gap |
| P-003 · Method adaptation | P-001 | Accept a correction, test it on a different case and restore the previous method |
| P-004 · Inference | Verified local policy | Switch from a simulated provider to an authorized route without expanding permissions |
| P-005 · Pilot with people | P-002 through P-004 | Record [experiment](docs/experiments/EXP-001.md) results, including failures |

See the [technical cycle](docs/first-cycle.md). Update estimates once transport and team availability are known.
