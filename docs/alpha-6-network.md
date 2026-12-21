# Alpha 6 · Replan a workshop with an email participant

The owner, a volunteer coordinator and the venue host need to find one staffed room within budget. The host can replace both original proposals with a new one and request a copy of the decision using ordinary email. No account or personal agent is required for the host. The decision is a recommendation only. Nobody books a room.

## What to try

Open [one running service](alpha-6.md#one-running-service) on a prepared Mac. The organizer receives only the explicitly approved goal as a private note. Open **Shared goal** in each participant window and have the organizer write the public proposal separately. The supervisor starts no question, offer or mail on the owner's behalf. The [two-round rehearsal](../tests/alpha-six-network.local.ts) uses the [same interface](alpha-2.md#start-a-session) with independent test runtimes to exercise the restart in step 4.

1. Alex can spend up to €65. Lee alone checks whether two people can staff each room. Save a separate private note on each node. A short local draft is optional for Alex. No assistant needs the other person's record.
2. Alex proposes Port hall on Monday and Depot lab on Tuesday. Both people accept the private connection and decide separately about the task and a limited role note. Lee checks the alternatives and allows one revision. Alex reviews the invitation before sending. With both people in agreement and no email reply, there is still no authorized result.
3. The host, Sam, has lost access to both venues. Sam can reply “I suggest "Library studio Thursday". Share this name with Lee and ask me once about the revision.” Sam's suggestion alone confers no approval. Alex checks the €60 quote and chooses whether to ask Lee. Lee rechecks a two-person crew and can allow Sam to receive one result. Sam reviews the replacement, returns the exact confirmation line from the second email and requests one result. Alex approves the final choice and the separate reply. Sam receives a result referring to the revision code in the original thread.
4. In the separate two-round rehearsal, restart with the same pair for a volunteer briefing. The nodes retain their separate notes. The new objective requires a new offer, connection and consent before using the reviewer note. Sam supports one option. Lee withdraws before Alex confirms it. The previously reviewed selection must be rejected, with no result email or active recommendation.

Email accepts ordinary text for private review. The invitation explains the exact wording needed for a machine-actionable revision or approval. Paraphrases do not grant rights. A withdrawal cannot recall a result already delivered. An open-ended reply still needs a person's interpretation.

## Repeat locally

Use Node 24, Python 3, Playwright Chromium and macOS with the existing sandbox launcher. Set `CHROMIUM_PATH` for an existing browser if needed. The [Resonance setup](shared-goal.md#rehearse-locally) requires a clean checkout at `bfa248da85b1784ba3713c9a0b7d2c5bbe7143be` and a trusted dependency installation with the same lockfile. Keep the checkout read-only. No package downloads occur in this test.

```sh
export RESONANCE_CHECKOUT=../resonance
export RESONANCE_DEPENDENCIES=/path/to/prepared/resonance
npm run build
node --experimental-transform-types --test tests/alpha-six-network.local.ts
```

For one approved, fictional [Gemma draft](local-network.md#local-gemma-setup) prepend `PLANETARY_SIX_LIVE=1` to the last command. No fallback or external model is used. Expect several minutes with normal relay quotas. The two-round test uses loopback ports 15880–15883 and an ephemeral relay. The service test runs one additional workshop on temporary loopback ports. Shut down other tests using these ports first.

## Evidence and limits

The shared-goal launcher forks two node servers with distinct browser sessions, credentials, identities, encrypted notebooks and directories. The macOS sandbox denies each node file access to the other runtime and guest mailbox. The trusted local supervisor provisions credentials and can access both runtimes. The second round restarts both processes with the allowed persistent records and identities and fresh channels and mail. Temporary directories are removed on normal exit.

The matched control uses two local SMTP threads and a careful scripted checklist. It checks the same revised cost and staffing, waits for renewed support and delivers both results. It omits the private planner, discovery, relationship history, restart and second-round withdrawal. It tests whether a simpler workflow can reach the same first outcome. Comparing its machine time directly to browser and relay time would misstate human effort.

The nodes and transport are real. Playwright supplies every human decision. Standard Maildir and SMTP carry scripted guest replies. No physical phone, human participant, external delivery, real booking, internet relay or untrusted-host isolation was tested. The enrolled pair is fixed. The model draft is a private suggestion. It never authorizes or selects the joint result. This exercise cannot establish better reasoning, relationship selection, adoption or human productivity.

## From a saved objective

The [integrated service test](../tests/alpha-six-network.local.ts) opened a workshop from the owner browser, used the existing participant controls, read and replied through the test mail client, then ended the session. Sam's proposal for Library studio Thursday replaced both originals. Alex checked the €60 quote against €65 and Lee confirmed a crew of two. Both received the approved choice and Sam received the requested revision receipt. The original owner goal survived without the guest's proposal or reply. The full browser test took 135.2 seconds on this Mac with zero inference calls. This includes local provisioning, quota waits and cleanup. The separate scripted checklist reached the same first outcome with ten messages. No actual person was timed.

Only a private copy of the exact approved goal enters the organizer's temporary notebook. The notebook uses the shortest existing one-hour record period. The session itself ends after at most twenty minutes and discards both temporary runtimes and mailboxes. The worker also cleans up on an unexpected desktop disconnect. A machine crash can leave private files behind.

## Observations

One Apple silicon Mac, Node 24.19.0, two 390 × 844 Chromium contexts. The first exercise result is the same supported replacement delivered to both recipients. The withdrawal exercise passes only when no decision can be released. Timings for network rounds start after initial process provisioning. They include scripted browser actions, relay waits, mail and any model call. Browser command counts exclude routine reads, API probes and mail replies. No person was timed.

| Configuration | Workshop | After restart | Model calls |
|---|---|---|---|
| Local private planning for Alex | 146.252 s, 17 Alex and 6 Lee commands, 5 guest thread messages | 78.569 s, 10 Alex and 5 Lee commands, 2 guest thread messages | 1 + 0 |
| Both owners without inference | 134.604 s, 16 Alex and 6 Lee commands, 5 guest thread messages | 72.399 s, 10 Alex and 5 Lee commands, 2 guest thread messages | 0 + 0 |
| Scripted email checklist | 1.393 s, 10 messages across two threads | Outside control | 0 |

Gemma 4 E4B Q4_K_M returned a private draft in 17.377 seconds with 288 input tokens. This endpoint does not expose completion tokens. There were no API charges. Energy and device costs were unmeasured. An earlier run completed the first round but failed in the restart harness because it called the boolean Fetch response status as a function. The corrected run passed both rounds.

The no-model control passed the same two outcomes. Neither the scripted decisions nor the offered alternatives were changed by the draft. One run per configuration cannot estimate the expected time difference. The checklist separately replayed in 1.461 seconds.

In the no-model replay the test also searched for private note markers, launcher and mailbox secrets, sample private mail fragments and guest details in captured relay, browser and node logs. No marker was found. It checked the relay store for the same markers, the node directories for private mail and plaintext note markers, and the guest thread for credentials and private note markers. These are limited string checks. They do not prove anonymity or exclude metadata exposure. The relay can observe timing and volume. The supervisor can inspect local files.

The guest's contribution was necessary under the scenario rules. With no email response available there was no authorized recommendation. The room Sam proposed was absent from both earlier lists. After independent reviews of the replacement, Sam received the requested revision result once. The withdrawal occurred on a second goal involving the same pair. The independent restarted processes restored their own private notes. Lee's fresh permission was needed to display the earlier role note. The second recommendation became unavailable after withdrawal, and the previous approval request failed.

The checklist matched the delivered recommendation with fewer technical dependencies. For one trusted group with straightforward constraints and no need for mechanically enforced review, keep ordinary email available. This test demonstrates an enforced withdrawal boundary in Planetary. It does not show that a careful email coordinator would miss a withdrawal.

## Persistent objective check

The [optional paired launcher](alpha-6.md#resume-the-same-objective-with-a-contributor)
resumed an owner project with an existing email offer, shared an exact
question, withheld the private criterion marker and removed the peer
response after withdrawal. The standalone workspace retained the original
project and active email offer on restart. The two browser roles share a
trusted local supervisor in this check. A separate earlier trial with
“without sharing AX-419” in the criterion withheld all offers. This
conservative lexical hold can also block safe contact and needs explicit
owner clarification.

```sh
npm run build
PLANETARY_PAIR_DEPS="$RESONANCE_DEPENDENCIES" node --experimental-transform-types --test tests/objective-pair.e2e.ts
```

With real loopback Resonance the three checks passed. The new restart
case took 5.70 seconds on this Mac. Without the environment variable
these browser cases use a transport double.

## Voluntary method transfer

Run `node --experimental-transform-types --test tests/alpha-six-method.local.ts`
with the same checkout and dependency variables. The [method rehearsal](../tests/alpha-six-method.local.ts)
sends one allowlisted identifier, version and scope for a public
fallback-first reminder order over the existing authenticated Resonance
pair. The consenting sender reveals a preference for this method.
Provenance is the enrolled sender within this session. No identity,
objective text, prior examples, grants, results or executable code are
fields in the method packet. The trusted local supervisor knows both roles.

The receiving learner rejected unknown versions, extra authority, missing
local confirmation evidence and missing adoption approval. It required
two independent supporting examples and a later check. Only after a
scripted owner decision could its own local candidate change the order
of reminders for joint work. Solo work stayed unchanged. Undo and a
later failure each restored the earlier order. The sender remained
unchanged. The real relay trial took 1.36 seconds. The procedure and
observations are scripted, and access to the channel is separate from
permission to consider the procedure.

The same three observations already let the receiving owner learn the
order locally. Adoption saved zero examples or inference calls. Keep
transfer in the rehearsal until it solves a real cost or coverage gap.
No production import surface, arbitrary programs or transferable
permissions were introduced.
