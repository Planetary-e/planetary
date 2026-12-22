# Alpha 8 · One clarification before a final answer

[EXP-134](experiments/EXP-134.md) reached the right contacts but two asked for clarification and the authorization allowed no follow-up. Those results stand. The owner workspace now supports one optional exchange to resolve an ambiguity, supply partial information or negotiate different terms.

## Try it with fictional information

Follow the [prepared local Resonance setup](alpha-6-network.md#repeat-locally). Use a fresh, isolated runtime and keep both launcher links private.

1. Run `npm run alpha:8` with both Resonance paths set. Continue without AI. Start a marine acoustics pilot with a technician and a commercial partner. Aim to identify a feasible joint rehearsal.
2. Use **Ask a guest by test email** to ask Mira about a public pilot this week. Read her availability privately before opening another session. One attempt is available per workspace. The guest needs no account or agent.
3. In **Connect to this project**, prepare a contributor view. Open **contributor.html** beside the owner launcher in a separate browser profile. Both parties must accept the connection.
4. Ask which rehearsals the technician could support for a public sound demonstration. Check **Allow one clarification before the answer** before sending. Leaving this unchecked keeps the original one-answer limit. Anonymous numeric requests always stay numeric.
5. On the contributor side, choose **Ask for one clarification first** and send “I could bring a hydrophone. Do you need live capture or a replay?” The owner can decline or send one clarification, for example “A replay works if it includes a calibration check. What days and durations fit?”
6. Offer a calibrated replay on Wednesday for 30 minutes or Friday for 15 minutes. Review the unverified answer privately against the guest's constraints. Withdraw and end the session.

Each side explicitly sends each message. The limit is two messages each, up to 240 characters per text field. A refusal ends the exchange. There is no second clarification, automatic retry, inferred commitment, forwarding or learning. Withdrawal, expiry or changing the workspace clears the exchange. This cannot recall what someone already saw. The earlier of the original ten-minute limit, project expiry and channel expiry remains binding even during relay waits.

## Reproduce the checks

Use Node and Chromium as in [the service rehearsal](alpha-6.md). Set `CHROMIUM_PATH` if using a nondefault Playwright installation.

```sh
node --test tests/eight-dialogue.cases.ts tests/objective-review.cases.ts
npm run build
RESONANCE_CHECKOUT=../resonance RESONANCE_DEPENDENCIES=/path/to/prepared/resonance \
  node --experimental-transform-types --test tests/eight-dialogue-browser.cases.ts
```

With both paths unset, the browser test explicitly reports a channel double. Providing just one path fails. The relay uses ordinary quotas. The fourth delivery can wait a minute for a fresh proof.

## Observations and limits

The first rehearsal took 66.42 seconds with actual local Resonance, test SMTP and an in-memory technician. In the [stronger run](experiments/EXP-140.md) the initiator stayed manual and a second process ran a separate owner service, selected a scripted device writer and restarted before preparing its reply. A test driver copied that fictional suggestion into the contributor view. The technician process received no guest or initiator text. The test drove the two browser profiles on the same host. The owner and technician shared only approved application messages over Resonance. The email reply stayed outside the contributor view. The workspace retained none of the exchange text after withdrawal.

The single-turn control had no actionable times because the fictional technician required the input type. One clarification elicited two offers. The email-only guest had at most 20 minutes on Friday, leaving the 15-minute Friday option. Without the guest's evidence there was no verified joint option. This is a feasibility check in the test. The owner makes the comparison in the product. No slot was reserved.

The same control and clarification paths were exercised with injected device, personal-server and subscription writers. These exercise configuration and authorization, with scripted answers to onboarding and drafting. There were zero model calls. No remote login, real people, external mail, independent machines or autonomous negotiation were tested. The control demonstrates a permission limitation under a fixed participant policy. It does not show that an extra round improves model quality, that every clarification is worth the extra burden or that the original two projects would now pass. The original research scripts and Resonance remain unchanged.
