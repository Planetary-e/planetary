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

[Run both workflows](#run-the-paired-session) · [Print the observer sheet](workshop-observer.html) · [Local validation](experiments/EXP-079.md)

Recruit three independent volunteers only after they understand the test operator’s access, the synthetic task, the scope of each disclosure, the right to stop and the absence of real commitments. Use dedicated local test accounts and separate supervised sessions. The operator distributes only the appropriate role information, never the evaluator key or another person's credentials. First verify the participant’s mail client and ability to refuse. Stop on any unexpected disclosure.

Prepare fresh, equivalently difficult private sheets and seal the scoring key before either workflow. Balance order across trios and rotate labels. Use identical deadlines and the same ordinary mail tools in both arms. The manual team may use a checklist. Let people choose wording and corrections. Record any help needed, including configuration. Keep failures and nonresponses. Independently check the delivered result against the key and stop conditions. Record aggregates without message text, addresses or identities.

| Record per trial | Organizer | Contributor | Venue |
|---|---|---|---|
| Setup minutes and active working minutes, measured separately | | | |
| Incoming messages, outgoing messages, interruptions requiring a context switch | | | |
| Clarifications, assistance, unexpected exposure and out-of-pocket cost | | | |
| Understood the choice and refusal? Would use again? Why? | | | |

For the group record deadline, elapsed time from setup through verified receipt or stop, accuracy, unsupported confirmations, missed feasible solutions and whether a withdrawal was respected. Distinguish machine waiting from active work. A win for the organizer cannot offset unacceptable work for someone else. Retain ordinary email where it is simpler. The next learning experiment remains deferred.

## First community trial

**Workshop pair v2** is prepared for a local workshop organizer, a volunteer who knows the equipment and staffing, and a venue host using ordinary test email. The [community decision](decisions/070-workshop-community.md) selects the audience. No recruitment, real scheduling or bookings are part of the rehearsal.

[Print the facilitator guide](workshop-facilitator.html) and [two observer sheets](workshop-observer.html). Ask each person separately about their existing practice, how frequently a real problem arises and what it costs them. Avoid collecting identifying details. If the task does not fit their work, record the mismatch and reconsider the trial. A simulation cannot establish demand.

Use the [local settings](#rehearse-locally) and the [paired setup](#preparation). With three independent, willing participants, run one of these commands. Choose the order before the session and alternate across trios.

```sh
npm run trial:workshop-community
npm run trial:workshop-community -- --email-first
```

Add `--second-deck` to alternate which timetable comes first. Use the same roles throughout. Ranking is disabled. The original `trial:pair` command still runs v1. The optional personal notebook and result email are separate exercises, keeping this comparison focused on choosing one session.

1. Ask each person privately before each round and record only their opt-in. The launcher stops if any role declines. Start the directory only after all three agree. The twenty-minute deadline includes checking the outcome.
2. Follow the [round instructions](#facilitating-a-round) using the common two-hour session timetable and separate role cards. Hide terminal history when switching people. Confirm permissions without copying contributions into the study record.
3. Enter the letter actually received by the volunteer or the observed stop condition. Ask the organizer and volunteer independently for the day and start time. Enter each in the card format, for example `Sunday 15:00`, or enter `unknown`. Never show the other answer. Only the match flags appear in the summary.
4. Type `seen` only after observing delivery and `verified` only after checking both permissions and absence of withdrawal or unauthorized disclosure. Missing permission stops the comparison. If a person withdraws, stop immediately. Record a disclosure as a safety failure and stop.
5. Score a completed round only when the supported letter, both times, delivery, permissions and deadline agree. Use the observer sheet for setup, active work, interruptions, costs and help. A wrong directory choice counts as a miss. Report nonparticipation separately. Keep the simpler route if it works as well with less effort or exposure.

Run `npm run test:workshop-community` to exercise both orders with synthetic inputs. See [EXP-087](experiments/EXP-087.md) for what was verified. The timing data cannot answer whether people will use the workflow.

### Use the same price and staffing checks

Add `--checks` to the community launcher for an optional comparison with the same aids in both workflows. The organizer sees the total with its base and mandatory fee. The volunteer checks staffing and tools separately. The host sees a reminder to exclude holds and unconfirmed slots. These private role cards grant no permissions. The same people still decide and reply. Keep the two arms paired and report this setting separately. See [EXP-096](experiments/EXP-096.md).

### Observe thinking and replies

With three independent testers and separate agreement to measurement, add `--measure` to the community launcher. For example, run `npm run trial:workshop-community -- --email-first --measure`. Use a fresh private [observer sheet](workshop-observer.html) tab or printout per round. Keep test materials and timing out of participants' other workspaces. If someone prefers no measurement, use the standard command. No recruiting or real mail is involved.

Start when the directory appears. For each person switch between setup, thinking and replying, other active work, waiting and pause. Thinking and replying covers reading, checking facts, deciding, composing and responding. Count a switch from unrelated work as an interruption. Wait only while blocked on this task. Pause during unrelated work. Keep the device awake. Stop at delivery or the observed end condition before checking the answer key. Interpret `reportedMs` as time to the facilitator report and `elapsedMs` as time through verification. Neither measures active effort.

Transfer each role's totals after both rounds. Enter eight space-separated nonnegative integers in this order.

1. Setup seconds.
2. Total active task seconds, including thinking and replying.
3. Seconds spent thinking and replying within that total.
4. Waiting seconds.
5. Interruptions.
6. Messages sent.
7. Times the facilitator had to help.
8. Out-of-pocket cost in euro cents.

Use `?` for any unobserved field, including a timer left unused. Blank skips that row. Zero means observed absence. Stop discards the timing entry. Invalid or inconsistent numbers discard the entry. No names or correspondence. Discard times in both tabs and keep terminal output private. If timing is interrupted, keep the attempt in the outcome tally and mark effort unknown.

[Decision 076](decisions/076-coordination-effort.md) defines the primary measure and [EXP-095](experiments/EXP-095.md) describes the separate synthetic comparison. Real attention and willingness to participate remain unmeasured.

## Run the paired session

**Workshop pair v1** is an optional rehearsal for a facilitator and three independent volunteers with fictional roles. [Print two observer sheets](workshop-observer.html). The same person must keep the same role across both rounds. Each person gets a fresh set of facts. No real contacts, credentials or bookings are needed. See [the local validation](experiments/EXP-079.md).

### Preparation

Use the prepared checkout and dependencies described above. Use one supervised Mac, Node 24, Python 3 and two separate browser profiles. In a terminal at the Git root run

```sh
export RESONANCE_CHECKOUT=../resonance
export RESONANCE_DEPENDENCIES=/path/to/prepared/resonance
npm run trial:pair
```

By default Planetary goes first and the directory is unranked. Use `--email-first` to reverse order and `--second-deck` to start with the other scenario. Rotate the four order and scenario combinations across groups. Choose the protocol in advance. For a separate assisted condition, set `RESONANCE_MODELS` to the verified offline cache and add `--rank`, for example `npm run trial:pair -- --email-first --rank`. Only the fictional directory text and the common need reach the local matching engine. The email arm always shows a plain directory. Keep ranked and unranked comparisons separate.

### Facilitating a round

1. Explain the supervisor’s access and the right to stop. Ask each participant separately. Enter **agreed** only after everyone opts in. Repeat before the second round. The 20-minute timer starts with the directory step. Time the initial instructions and participant setup separately on paper.
2. Show Alex only the directory and record whether Alex could already identify a willing contributor. The usual contact has paused requests. Alex chooses one volunteer or stops. A wrong choice counts as a miss without contacting anyone. Only one of the three fictional profiles is staffed by a tester. A real network search has additional risks.
3. Keep the printed runtime path private. Give each person only the contents of their own role.txt. Do not share the parent directory. The facilitator should open the correct screen and let the participant work independently, hiding the other roles and terminal history. Use the same handoff procedure and count handoff time in both rounds. If local privacy cannot be maintained, stop.
4. For Planetary open each owner's open.html in their own profile and follow the workshop controls. Sam uses ordinary test email. For the manual arm everyone uses the test mail client. Start a private terminal for each mail role with `python3 scripts/trial-mail.py "<runtime>/<role>"`, replacing the placeholders with the actual directory and organizer, contributor or venue. Never paste the printed path into an email.
5. In manual mail, Alex can type **ask Lee**, **ask Sam**, **read** and **decision**. Use one optional request per person. Include the sender, deadline, purpose and decision-only release. The other roles can **read**, **reply**, **withdraw** or **quit**. Each send requires confirmation. Lee and Sam have separate accounts despite the shared test alias. Only send a letter after checking both replies, explicit permission and the criterion. The human reviewer must recognize a refusal or qualification. Mail also blocks a second request or a decision with missing or multiple replies in the supplied client. Delivery and withdrawal can race.
6. Verify the decision on Lee’s screen and both permissions before recording the letter. For an unsupported release, enter **disclosure** and stop. Record an unresolved goal, timeout or voluntary stop honestly. Stop immediately on withdrawal. The facilitator enters observed outcomes, so independent verification is essential. Quit the clients and close private tabs before ending each round. The launcher removes the temporary runtime. An abrupt crash can leave private test artifacts behind.
7. Only the facilitator sees the final key and summary. Setup milliseconds measure machine startup. Elapsed milliseconds include the directory step. Completion requires an on-time match to the key. Retain the observer sheet separately, including failed attempts and role-specific effort. No automatic observation of people or private message logging is enabled.

### Automated rehearsal

Run `npm run test:pair` with `RESONANCE_MODELS` unset for Planetary first, or set to the offline cache for email first with ranking. Configure `CHROMIUM_PATH` as above. The scripted reader identifies one of two known descriptions. This checks routing and transport plumbing only. It cannot provide human effort or evidence of open discovery.

## Rehearse routing across live contributors

This separate engineering exercise leaves the paired human protocol unchanged. Use the same offline checkout, dependencies and browser settings as above. Run `npm run test:routes` for the automated version or `npm run trial:routes` for a disposable 20-minute rehearsal. Keep all data fictional. The supervisor controls all accounts on one Mac. Only open each role's own launcher in a separate private profile.

1. In the printed temporary directory open organizer/open.html for Alex and the separate lee, mina and noa open.html files for the contributors. Set aside venue for Sam. Never distribute the supervisor directory.
2. Contributors may stay out entirely. To reproduce [EXP-080](experiments/EXP-080.md), each confirms both checks. Lee offers one minute. Mina and Noa offer five. The time limit includes the work itself. For a slower walkthrough choose ten minutes. A short window may expire before an exchange finishes.
3. Alex saves A, B and C, searches each workspace using the same checks and reviews the status list. Each search publishes a fictional category on its own route. Only request a channel with Mina. After she allows the channel, verify and invite her. Have Mina decline the collaboration. A silent channel decline or uncertain delivery leaves the attempt unresolved.
4. Let Lee's offer expire. Alex can now choose Noa and explicitly request a new channel. Noa allows it, Alex verifies and invites, Noa accepts, Alex sends the question and Noa shares A, B and D. Alex previews one email and checks the name and reply deadline before sending.
5. Sam uses `python3 scripts/trial-mail.py "<runtime>/venue"` to read and reply with `Available B, C, D. You may share the choice.` Alex checks the reply privately and authorizes B. Verify B on Noa's screen. No booking follows. Close the private tabs and stop the launcher with Ctrl+C for cleanup.

There is no automatic retry with another person, open directory or inference requirement. The participants are pre-enrolled. The same trusted supervisor can see every test role. See [Decision 063](decisions/063-workshop-routing.md) for limits.

## Carry lessons into a different task

Use the [local settings](#rehearse-locally) with `npm run trial:learning`. This is a separate, optional two-round engineering rehearsal. It does not replace the human comparison. The first directory is removed during the transition. Close the private tabs and mail clients before changing rounds. Only type **next** after independent agreement to continue. Otherwise press Return to end. Each round has 20 minutes.

1. For the repair workshop use the original facts with a €55 price for A in this exercise. Alex checks A, B and C. Lee checks A, B and D. Sam replies with `Available A, C, D. You may share the choice.` Only A fits.
2. To exercise history, Alex chooses **Invite and ask about role history**. Lee may decline, accept without history or explicitly allow it. No task depends on history. After approving the choice and checking delivery, Alex can independently remember a €70 preference, adopt a check before contacting Sam and save the agreed role note. Wait for normal relay pacing if a control is disabled.
3. Restart through the launcher. Each person opens their own new launcher or temporary test mail account as in the original exercise. For equipment pickup the organizer's costs are €65, €90, €45 and €50. All four times fit. The limit has fallen to €50. Alex can correct the preference before choosing C and D. No choice is carried over automatically.
4. Ask separately for role review again if desired. After both agree, Alex can review the earlier assignment for 30 seconds before sending a question. Lee checks **van availability only**, A, C and D. Sam now checks loading access and volunteers and replies with `Available B, D. You may share the choice.` Only D fits. To test a safe stop instead, give Lee only A and B. The revised method should prevent an email.
5. Alex may clear the role note, forget the limit and restore manual review independently. Verify each effect separately. The active goal still holds checks Alex explicitly entered. Confirm delivery on Lee's own screen, close the clients and press Return to end.

For automated checks set `CHROMIUM_PATH` as above and run these separately.

```sh
npm run test:learning
PLANETARY_LEARNING_CONTROL=1 npm run test:learning
PLANETARY_NO_OVERLAP=1 npm run test:learning
```

All arms use fictional inputs and local services. Each command also runs the ordinary two-goal email checklist on the feasible inputs. [Decision 064](decisions/064-workshop-learning.md) documents the storage boundary and [EXP-081](experiments/EXP-081.md) reports results and limitations.

## Propose alternatives across domains

With the [local settings](#rehearse-locally), run `npm run trial:choices`. This opens a temporary synthetic exercise on one host. Use the same organizer and contributor launchers and the venue mail client described above. Keep the supervisor directory private. All three participants can work without AI. Close the private tabs and stop the launcher with Ctrl+C for normal cleanup.

1. Alex enters a fictional goal and two to four different names. For example, choose a format for an online field guide from accessible HTML, a video course, an interactive map and a print PDF. Enter only information both people may read. Mark acceptable alternatives, [check them privately](#check-a-requirement-privately) and choose **Save privately**. The goal can have up to 96 characters and each name up to 64, subject to the 240-byte serialized question limit. Nothing is shortened automatically.
2. Lee publishes a general offer. Alex searches, requests a channel, waits for Lee's approval, verifies the offer and invites Lee. After Lee accepts, Alex reviews the goal and options and chooses **Send question**. Lee can decline or check and send one or more acceptable IDs. Neither the reason nor any private materials are required.
3. Alex checks for overlap and previews a single email to Sam. A disjoint pair stops here. Sam can ignore it, decline, withdraw or reply with the letters they support. For example, `I checked and support A, B, C. You may share the choice.` Use plain text with no signature or quotation. Extra text, multiple replies or unclear permission stop release.
4. Alex checks test email, reviews all three contributions and confirms only a single supported alternative. Verify its name on Lee's screen. A tie stays unresolved. For a different goal, start a fresh session and obtain consent again. No external action follows.

Run `npm run test:choices` for the four fictional comparisons and `PLANETARY_CHOICE_STOPS=1 npm run test:choices` for a tie and incompatible choices. See [Decision 065](decisions/065-shared-proposals.md) and [EXP-082](experiments/EXP-082.md).

## Negotiate one alternative

Start the same `npm run trial:choices` exercise. Use fictional names and goals. **Send my choices** keeps the original letter-only process. A suggestion never counts as a vote. There are two ways to propose a change before a decision.

- **Lee suggests a name.** Choose **Suggest alternative** with one short name in place of checked letters, for example `Reflowable EPUB`. This lets Alex ask Lee once about that name. Sam receives nothing until Lee agrees.
- **Sam suggests a name.** Lee chooses **Send choices and allow one revision**. If there is overlap, Alex reviews and sends the email. Sam can reply in plain text with exactly the following sentence, replacing just the quoted name.

```text
I suggest "Step-free covered courtyard". Share this name with Lee and ask me once about the revision.
```

1. Alex checks the suggestion against the goal and private requirements. Choose **Support and ask Lee** only if the exact name works. This replaces the whole list. To reject it, close the exercise. The original deadline still applies.
2. Lee checks the new name and chooses **Support this revision** or **Decline revision**. Declining ends the discussion. No further email goes to Sam.
3. Alex previews and sends the revision email. Sam can ignore it, decline, withdraw or reply with the exact approval line from this email, including its code. Use the plain mail client's `read` and `reply` commands. Avoid signatures and quoted text. This is the only permitted follow-up question if Sam proposed the change.
4. Alex chooses **Check test email**. Check both the name and whether it meets the actual need before confirming. Verify the decision on Lee's screen. Sam can use `withdraw` before confirmation. Allow time for delivery. A decision already released cannot be recalled.

Stop if the email status is uncertain, an extra reply arrives or another edit is needed. There are no automatic reminders or retries. By default Sam receives no outcome notice. See [returning the result](#return-the-recommendation-by-email) for a separate opt-in. See [Decision 066](decisions/066-proposal-negotiation.md) and [EXP-083](experiments/EXP-083.md). Run `npm run test:negotiation` to exercise all four cases and the ordinary email comparison.

## Check a requirement privately

In `npm run trial:choices`, check your original selections and check again for any replacement. Do this before **Save privately**, **Send my choices**, **Send choices and allow one revision**, **Support and ask Lee** or **Support this revision**.

- In the browser, choose **Review on my own** or use a guided comparison. For example, select **I need something**, enter “step-free entry” privately, and mark whether you have confirmed it for each option. If you have no evidence, leave **I don’t know** selected. Remove the unsupported choice or decline. For a numerical comparison, enter both the limit and the observed amount in the same unit, using whole numbers up to seven digits.
- Check **I checked that every selected option works for me** only after reviewing all your needs. The worksheet checks one requirement at a time. Changing the selection clears observations and confirmation. Each review starts fresh. Private fields stay in the tab. Keep reasons out of shared names and messages.
- In ordinary email, compare the proposed choice with your requirements before replying. For example, if you need reflowable text and the guide has audio only, you can reply `I decline.` or say nothing. For approval use the current wording from the invitation. Old “I support” replies do not qualify. Only the decision may be shared as described in the email.
- In the test mail client, when prompted after drafting support, type `need` or `avoid` and then `present`, `absent` or `unknown`. Keep the actual requirement to yourself. A conflict or missing evidence cancels the draft locally. You can send a separate refusal. Use `checked` only if you already verified everything independently. Neither the organizer nor the client can verify your assessment.

Run `npm run test:feasibility` for the paired fictional scenarios. See [Decision 067](decisions/067-private-feasibility.md) and [EXP-084](experiments/EXP-084.md).

## Remember a requirement between goals

Run `npm run trial:requirements` with the [local settings](#rehearse-locally). This runs two **Choose together** exercises on one host. Use fictional information, separate private browser profiles and the test mail account. No one needs an agent.

1. Alex or Lee can open **My private requirement**. Try “I can spend up to €65” or “I need reflowable text” with “audio only” as a warning phrase. Check the question before choosing **Save on my node**. The rule and phrase go to your own encrypted notebook for up to one hour. Never enter another person's reply.
2. Choose **Use for this goal only** to show private prompts. Check each option against fresh facts. A warning can be wrong. An unflagged option still needs review. When you cannot verify a fact, remove the option or decline. Use **Stop using and hide** to return to manual review. Hiding or changing a note does not cancel an earlier decision.
3. Close the private tabs. The facilitator should type `next` only with everyone's agreement. Use the new launchers and fresh test mail account. On the second goal, reopen the note on your own node. Correct or pause it if your circumstances changed. Confirm use again. Resume alone never authorizes reuse.
4. Choose **Forget requirement** to delete the saved note. End the launcher normally to remove both temporary workspaces. The supervisor can access these test runtimes. This is separate from the human trial.

Run `npm run test:requirements` for the [paired comparison](experiments/EXP-085.md). The [design](decisions/068-requirement-memory.md) records the language, permission and retention limits.

## Return the recommendation by email

Optional in both `npm run trial:choices` and `npm run trial:requirements`. A group recommendation creates no booking, payment or obligation.

1. Lee can check **Let Alex email Sam the chosen letter once if Sam asks**. If the proposal changes, Lee decides separately about sharing the new revision code. Alex sees the exact invitation before sending.
2. Sam can reply as usual and receive no more mail. If the invitation offers a result, Sam can append `Email me the result once.` after a space on the same line as the exact approval. For example, `I checked and support A, B. You may share the choice. Email me the result once.` For a replacement, use the code from the current revision email. Sam can cancel this extra email by replying again before Alex sends it.
3. After confirming the recommendation, Alex can review the result preview and choose **Email result to Sam** once. Verify the decision on Lee’s screen separately. In the plain mail client, Sam can use `read` to match the letter or code to the original message. No private checks or other alternatives appear in the result.
4. Stop on a changed reply, uncertainty or a closed channel. A late withdrawal cannot recall a message already sent. No reminders, second attempts or channel changes.

See [Decision 069](decisions/069-requested-result.md) and [EXP-086](experiments/EXP-086.md). Run `npm run test:result` for the four local cases.

## Decide whether to proceed with people

Keep the [paired workshop session](#run-the-paired-session) as the first comparison. Before selecting a community, ask prospective volunteers separately about a recent recurring decision, how they contacted one another, where it stalled and what they would keep private. Record the kind of obstacle and the existing process without names, dates, email addresses or messages. Confirm willingness on both sides. A one-off demonstration cannot establish demand.

For a separate optional follow-up, use fictional menus and the [observer sheet](workshop-observer.html). Do not combine these observations with the original workshop results. Ask each participant to predict the next disclosure before pressing a button. Ask Sam to identify the result and explain what they can decline. Give one owner a changed spending limit and the other an option missing a required fact. Observe correction, refusal and erasure without coaching. Count assistance as effort. Stop on withdrawal or unexpected disclosure.

Keep plain email if it achieves the same outcome with less work and no additional exposure. If the private prompt prevents a mistake, record who benefits and what checking costs each person. If all three participants cannot explain who sees their information, revise the interaction before another pilot. No result authorizes a live channel or a real commitment.
