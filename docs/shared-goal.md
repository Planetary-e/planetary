# One shared goal, three people

**Local trial · 19 December 2026.** [EXP-068](experiments/EXP-068.md) closed the email goal before starting team work. This trial keeps one goal open and gives the email participant a decisive contribution. [Scripted results](experiments/EXP-078.md) · [Rehearsal](#rehearse-locally) · [Human protocol](#consenting-tester-protocol).

## A decision everyone can check

Choose a room and time for a fictional neighbourhood repair workshop. The organizer knows the budget and required capacity. A second owner knows which sessions have tools and a volunteer. The venue contact alone knows which slots are available. The two owners should be unable to choose a unique valid answer without that reply.

| Option | Organizer sees | Contributor sees | Venue sees |
|---|---|---|---|
| A · Saturday morning | €60, 16 seats | Equipped and staffed | Available |
| B · Saturday afternoon | €60, 16 seats | Equipped and staffed | Unavailable |
| C · Sunday | €40, 20 seats | No volunteer | Available |
| D · Friday | €90, 12 seats | Equipped and staffed | Available |

The organizer requires at least 15 seats and a maximum cost of €70. Keep the full table with the evaluator. Distribute only the relevant columns and option IDs. A is the sole valid answer. Swap the venue availability of A and B in a second run. The decision must change to B. If neither is available, leave the goal unresolved. No booking is made.

## Smallest implementation

1. Reproduce the gap on unchanged Alpha 1. Record which parts already work. Keep synthetic fixtures, private runtimes and the existing permission checks. Reuse Resonance through its supported interface. Document any missing transport capability separately.
2. Run two separately controlled nodes with distinct stores and keys. Verify neither requires access to the other’s files or launcher. Identify any shared operator privileges. Record whether the test used one host or two, and mark simulated transport explicitly.
3. Give the venue contact only an ordinary mail client on an isolated test mail service. Require no Planetary link, account, agent or installation. Explain the sender, purpose, optional response and deadline. Accept a refusal without further requests.
4. Let the organizer review the reply privately and assess the same open goal alongside the peer’s approved contribution. Let the organizer communicate only the permitted decision. Keep message text, addresses and metadata out of prompts, shared drafts, learned methods and other nodes. A human can decide without importing mail into an agent.
5. On refusal, missing evidence, expiry or withdrawal before confirmation, block unsupported completion. Recheck pending assessments. Test a late reply and an attempted cross-goal reuse. Inspect outbound payloads, logs and stores for synthetic markers. Report exactly what was checked.

## Comparison and decision

First run automated regressions. Then use consenting testers with fictional details in separate roles. Keep all test mail isolated. A scripted run establishes software behaviour only. A real community pilot requires a separate plan and consent.

Compare with three people coordinating by ordinary email using equivalent private information, time limits and fresh scenarios. Alternate which workflow runs first. Give the manual team the same tools and access to information. Score against a held-out answer key. Record correct completion by deadline, safe stops, mistakes, active minutes per role including setup, elapsed time, interruptions, messages, cost and unexpected disclosures. Keep failures in the denominator. Ask each participant whether they would use it again.

Proceed to a broader pilot only if the workflow is safe and the comparison shows a useful gain in outcomes or comparable quality with less work and acceptable effort for each person. Stop an affected route on unauthorized disclosure. Report inconclusive results honestly. Do not infer demand, open discovery or collective intelligence from this trial.

## Next learning test

On a different task, change who holds the decisive information. Compare ordinary coordination and a network with learning disabled against personal memory, relationship history and a revised method separately. Hold model and budget constant for attribution. Restore the earlier method and verify that the changed behaviour disappears without restoring revoked data. Track whether an outdated relationship causes the wrong person to be contacted.

## Rehearse locally

This is a disposable synthetic workshop. The [assessment and boundaries](decisions/062-shared-goal.md) explain what to preserve from Alpha 1. The exercise requires the same prepared local Resonance checkout and dependencies as [the collaboration workflow](local-network.md). No model files or provider credentials are needed. From the repository root, set `RESONANCE_CHECKOUT` and `RESONANCE_DEPENDENCIES` to those local directories. Run `npm run trial:shared`. Keep the printed directory private. The launcher creates a fresh runtime, two software identities, a loopback relay and one opt-in test mail account. No real addresses.

1. Open only your own `organizer/open.html` or `contributor/open.html` in separate browser profiles. The supervisor can open both. The 20-minute timer starts at launch. Organizer and contributor receive separate fact sheets with only their columns and common option IDs. The evaluator alone uses the table above.
2. As Alex, mark every ID meeting the private spending and seating limits and save. As Lee, publish availability. Alex searches, requests a channel, waits for Lee to agree, verifies the offer and invites Lee. After Lee accepts, Alex reviews and sends the question. Lee checks all staffed, equipped IDs and sends them or declines. Wait through relay quota pauses. Either owner can withdraw.
3. Alex checks Lee’s contribution and the exact proposed email before sending it once. Sam uses a Maildir-capable client with `venue/inbox` as the inbox. The isolated test credentials and SMTP port are in `venue/smtp.json`. Use authenticated plain SMTP to `127.0.0.1` on that port only. Keep the profile outside the repository. No Planetary invitation link, account or software is needed. The test service assumes prior agreement to receive one synthetic request.
4. Sam replies to the message in plain text without quoting or a signature. For a positive answer use the wording in the email with the available letters. A refusal needs no special wording. Another reply before confirmation withdraws support. Alex chooses **Check test email**, checks all three contributions and explicitly approves the chosen ID for Lee. A private assessment does not book the room. Any unsupported outcome stays open until withdrawal or expiry. Close with Ctrl+C. A crash can leave a private runtime behind.
5. For automated reproduction set `CHROMIUM_PATH` to an installed Playwright-compatible Chromium if needed. Run `npm run test:shared` and `npm run test:shared -- --guards` separately. Use the existing Node 24, Python 3 and local dependencies. The automated roles use a ten-minute deadline, localhost ports 4950–4953 or 4970–4973 and ephemeral relay ports. See [EXP-078](experiments/EXP-078.md).

## Consenting tester protocol

Recruit three independent volunteers only after they understand the test operator’s access, the synthetic task, the scope of each disclosure, the right to stop and the absence of real commitments. Use dedicated local test accounts and separate supervised sessions. The operator distributes only the appropriate role information, never the evaluator key or another person's credentials. First verify the participant’s mail client and ability to refuse. Stop on any unexpected disclosure.

Prepare fresh, equivalently difficult private sheets and seal the scoring key before either workflow. Balance order across trios and rotate labels. Use identical deadlines and the same ordinary mail tools in both arms. The manual team may use a checklist. Let people choose wording and corrections. Record any help needed, including configuration. Keep failures and nonresponses. Independently check the delivered result against the key and stop conditions. Record aggregates without message text, addresses or identities.

| Record per trial | Organizer | Contributor | Venue |
|---|---|---|---|
| Setup minutes and active working minutes, measured separately | | | |
| Incoming messages, outgoing messages, interruptions requiring a context switch | | | |
| Clarifications, assistance, unexpected exposure and out-of-pocket cost | | | |
| Understood the choice and refusal? Would use again? Why? | | | |

For the group record deadline, elapsed time from setup through verified receipt or stop, accuracy, unsupported confirmations, missed feasible solutions and whether a withdrawal was respected. Distinguish machine waiting from active work. A win for the organizer cannot offset unacceptable work for someone else. Retain ordinary email where it is simpler. The next learning experiment remains deferred.
