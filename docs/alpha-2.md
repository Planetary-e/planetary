# Planetary Alpha 2 · Decide together

**Local preview for a supervised fictional exercise.** Two people use separate personal nodes. A third person uses ordinary test email. The group can make one nonbinding recommendation per round. An agent, provider account and internet connection are unnecessary for participation.

[Alpha 1](alpha.md) remains available under `npm run alpha`. Its team search, coverage and synthesis studies remain useful for other questions. [Decision 072](decisions/072-alpha-two.md) records the integration choices and [EXP-089](experiments/EXP-089.md) reports the tests.

## Start a session

Use the [prepared local checkout and dependencies](shared-goal.md#rehearse-locally), Node 24, Python 3 and a current browser. The tested host was an Apple silicon Mac. Set the two variables to existing local directories. The dependency directory can be the checkout when it is already prepared. No Resonance edits, downloads or model files are required for manual use.

```sh
export RESONANCE_CHECKOUT=../resonance
export RESONANCE_DEPENDENCIES=/path/to/prepared/resonance
npm run alpha:2
```

1. For a human session, obtain three independent agreements to the fictional exercise. Ask privately. Enter each answer at the prompt. Any answer other than `yes` ends setup. No testers are enrolled by this software.
2. Keep the printed folder private. It contains test credentials. Open **organizer/open.html** for Alex and **contributor/open.html** for Lee in separate browser profiles on this host. Each link grants access to one node. For Sam run `python3 scripts/trial-mail.py /path/to/round/venue` in a separate terminal. Sam needs no Planetary login. Never forward a link, connect real mail or enter real details.
3. Default ports are 4930–4933 on localhost plus an ephemeral relay. A round lasts at most 20 minutes. Lee can shorten it with a 5 or 10 minute offer. Relay waits consume that time. The supervisor can see the temporary runtime. This is a rehearsal with software keys and no claim of anonymity or protection against the host.
4. Close participant tabs and quit the mail client. Press Return in the launcher to finish. For a second fictional goal, type `next` and obtain all three agreements again. Reopen the new files and new mailbox. Normal completion removes the temporary folders. A crash can leave private files behind.

## From a goal to a recommendation

**Home** shows a next step and who is involved. Start with **Shared goal** to work manually. The following example makes Sam's participation decisive.

1. Alex enters “Choose our repair workshop time” and names Saturday morning and Sunday afternoon. Select both if they work, check the facts, then **Save privately**. This saves the proposal locally. It does not publish the details.
2. Lee writes “I can check volunteer schedules” and chooses how long to be available. **Publish availability** announces a general category and deadline. It does not claim expertise. **My network** shows the enrolled peer and the separate email route.
3. Alex chooses **Find a contributor** and requests the private channel. Lee can decline or allow it. Alex verifies the offer and can invite Lee. Lee can decline the task even after accepting the channel.
4. Alex reviews the actual goal and labels before **Send question**. Lee checks and sends only supported alternatives, here A and B. Lee can separately authorize one revision or a requested result. If no choices overlap, stop or withdraw.
5. Alex checks the proposed email and selects **Send one email**. Sam uses `read` and `reply`. For example, if only Sunday works, write “I checked and support B. You may share the choice.” Follow the private check and send prompts. If offered, append “ Email me the result once.” to request the outcome. Sam can decline, remain silent or withdraw before confirmation. Use the exact wording in the invitation. Unrecognized or conflicting replies cannot support a decision.
6. Alex chooses **Check test email**, checks the reply privately and confirms the unique shared option. Lee verifies B means Sunday afternoon. With separate authorization, Alex can return the requested letter to Sam once. Never infer receipt from a relay acknowledgement. Nothing books a room.
7. For one alternate proposal, follow the prompts to retire previous choices and seek fresh support. Old approvals cannot authorize a revision. **Withdraw and close** stops the local task. Check the connection status if delivery is pending. Do not repeat uncertain mail. Prior recipients may retain copies.

## Optional preparation and learning

**My assistant** opens a private workspace before saving a goal or publishing an offer. Use your own fictional text. Review notes, [experiment with their order](local-network.md#try-a-different-order-for-related-notes), or confirm an observation under **My capabilities**. Alex can copy only the current typed message into an empty proposal. Lee can copy a confirmed capability to an empty offer. Review the copied wording under **Shared goal**. These drafts are independent of their sources. Nothing is sent on copy. If installed, [offline Gemma](local-network.md#local-gemma-setup) can help with an explicitly requested private plan. No scheduled review runs.

**My private requirement** accepts a separate fictional need such as “I can spend up to €55”. Authorize use for this goal and verify each selected option yourself. Stop using, correct, pause or forget the note while the task is open. The next exercise requires explicit reuse. The assistant closes to new requests once work starts. Peer communications, private checks and email are excluded from its inputs.

**My sovereignty** explains disclosures and retention. The optional reviewer note records only that Lee reviewed alternatives. Alex must request it, Lee must accept the extra use, and Alex must explicitly save it after agreement. For a second goal both must agree again before Alex can check it, briefly, before sending the new question. Alex can forget it even without an active connection. The note confers no contact rights.

## What to validate with people

Use the [workshop comparison](shared-goal.md#first-community-trial) for the independently supervised manual baseline. Keep its existing protocol separate. For Alpha 2 use equally difficult new fictional choices, alternate the order of workflows across trios and use the same deadline. Count refusals, ambiguous answers, failures and unsupported confirmations. Verify the chosen label independently with the recipient. Record setup, active minutes per role, elapsed time, cost, interruptions and unintended disclosures separately. Offer the second exercise without pressure. No automated test establishes human benefit.

## Reproduce the checks

Set `CHROMIUM_PATH` when needed. Run `npm run test:alpha:2` for two goals with manual decisions and an ordinary email comparison. For the additional offline planning check, use `PLANETARY_TEST_MODEL=1 npm run test:alpha:2`. The two tests use ports 15640–15643 and 15660–15663. No real mail or paid services are involved.
