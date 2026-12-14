# A three-person visit in one browser

Use only invented details. The operator has access to every role. No account, model, payment, real email or phone is needed.

## Start

From the Planetary Git root, use Node 24.15+ within the 24 series and npm. The host builds the React app and starts three processes on IPv4 loopback. Installation downloads pinned packages. The rehearsal works offline.

```sh
npm ci --ignore-scripts
npm run demo
```

Open the file URL printed at startup in a browser. Keep this launcher private. Each link carries temporary credentials for a separate origin. Open all three links in separate tabs. Use the launcher again after restarting, since old links expire. The operator can inspect all local data. Use one running demo per runtime.

By default, the launcher and SQLite files live in `../runtime` next to the repository. Set `PLANETARY_RUNTIME` to an absolute directory outside both repositories to isolate another session. Set `PLANETARY_PORT` to move the four consecutive ports starting at 4730. Alex, Lee, Sam and SMTP use offsets 0 through 3. Stop with Ctrl+C. To start fresh, stop the demo first and run `npm run reset`. It moves the three demo databases into a timestamped sibling directory inside the runtime. Archives remain readable. This operation does not erase the files.

## Rehearse a visit

1. **Alex** enters “I want to run a neighborhood repair café” and saves 24 people in Riverside. Search once before Lee publishes. No one receives the goal. The rules ask for constraints and identify two gaps, venue advice and a caretaker's agreement.
2. **Lee** chooses **Capacity and access**, reviews the summary and publishes a one-hour offer. Try **Capacity only** first to see the no-match outcome. Withdraw it and publish the full scope to continue.
3. **Alex** searches, reviews the connection invitation and selects **Send connection invitation**. **Lee** sees a connection invitation from Alex with no goal, group size or district. Try **Decline connection** to stop here. To continue, choose **Accept connection**.
4. **Alex** selects **Check Lee’s connection**. Lee still has no venue request. Review the group size, district and purpose. Select **Send venue request**. **Lee** can decline the task even after accepting the connection. Evaluate locally, compare the proposed finding with Lee’s private note and share the advice. **Alex** checks for advice.
5. **Alex** drafts a test email for Saturday at 10 and selects **Invite Sam to connect**. **Sam** opens Test Mail and chooses **Accept mailbox connection** or **Decline mailbox connection**. The mailbox receives only a thread reference, channel and deadline from the authenticated route. The venue, time and text stay on Alex’s node.
6. **Alex** selects **Check Sam’s connection**, reviews the actual message and selects **Send invitation**. **Sam** replies “Saturday doesn't work. Sunday at 11:30 is available.” This is a real SMTP reply on loopback. Sam needs no Planetary account or agent.
7. **Alex** checks replies, enters the agreed Sunday time, attests that Sam agreed, previews and sends the confirmation. Check Sam’s thread. Only Alex interprets the reply. The demo establishes a proposed visit, without verifying attendance or venue booking.
8. **Lee** approves the step-free check and inspects its history before disconnecting. **Alex** clears the project. Repeat with a new offer, fresh connections and a seed-sharing workshop for 18 people in Old Town. The revised method asks for step-free evidence at Market Studio. Use the WhatsApp simulation to rehearse Sam declining the visit. End the project. Roll back on Lee’s node and repeat Old Town to compare the advice.

**Stopping and retrying.** Lee and Sam can disconnect independently. Alex can cancel the project, end it or clear a completed project to close its connections. A stop takes effect locally first. If a node is offline, retry withdrawal after it returns. A recipient may retain a delivered copy. Reuse the retry button after uncertain delivery. It preserves the same reference. A connection to Lee lasts at most the original offer hour. A mailbox connection lasts up to 30 minutes within that window. After restarting, use the new launcher links and check replies again while connected. The [handshake decision](decisions/014-mutual-connection.md) describes the limits.

## What is running

- Alex and Lee have independent processes, SQLite files, temporary browser credentials and deterministic rules. Direct authenticated loopback requests simulate discovery and task exchange. This is a fixed one-adviser scenario. The [optional Resonance index](resonance-integration.md) tests signed discovery with a fixed fingerprint. Both modes use the same capability check before showing the approved summary. The full model comparison runs separately. No external relays or embedding weights are required.
- The [mail transport](../src/mail.ts) and [test mailbox](../src/mailbox.ts) use SMTP authentication, MIME parsing, Message-ID and reply references. Only two test addresses and plain text are supported. Ambiguous headers, unknown threads, automated messages, copied recipients, attachments and unsupported MIME are rejected. There is no upstream relay, mailbox import, automatic fallback or production bounce processing. The simulated WhatsApp channel uses a separate HTTP operation and thread namespace. See [eligibility and restrictions](whatsapp.md).
- C’s replies stay in the mailbox. The organizer holds a transient preview and retains the reviewed reply ID, the human-entered time and outbound messages in the objective. Clearing removes the objective from the active view and database record. SQLite remnants and backups are outside this guarantee. No persistent relationship is created. See the [threat model](threat-model.md).

## Verification

| Command | Evidence |
|---|---|
| `npm run dev` | Same build and local startup as the demo |
| `npm run build` | Strict TypeScript checks and production browser assets in ignored web/dist |
| `npm test` | Policies, workflow faults, real loopback SMTP and benchmark regressions |
| `npm run integration` | Three processes, disconnection, restart, duplicate submission, isolation and withdrawal |
| `npx playwright install chromium` | Install the test browser once if missing. Alternatively set CHROMIUM_PATH to an existing executable. |
| `npm run e2e` | Build and run the three-perspective Chromium journey in a temporary runtime |
| `npm run semantic -- <checkout> <dependency-checkout> <model-root>` | Optional [offline two-profile experiment](resonance-integration.md#run-semantic-discovery-offline). Read the relevance result separately from protocol status. |
| `npm run text -- <checkout> <dependency-checkout> <model-root>` | [Text-only comparison](resonance-integration.md#evaluate-natural-language-suggestions) with three frozen banks of 100 requests each |
| `npm run clarify -- <checkout> <dependency-checkout> <model-root>` | [Private clarification comparison](resonance-integration.md#try-one-private-follow-up) on 600 requests. Append `--try` for interactive synthetic input. |
| `npm run reason -- <checkout> <dependency-checkout> <model-root>` | [On-device language model evaluation](resonance-integration.md#evaluate-a-local-language-model) for an equipped Mac. Append `--pilot` for 30 development requests. |
| `npm run before -- <checkout> <dependency-checkout> <model-root>` | [Pre-search comparison](resonance-integration.md#review-a-search-before-retrieval) with optional MLX installation. Append `--try` for the interactive rehearsal. |
| `npm run rank -- <checkout> <dependency-checkout> <model-root>` | [Local ranking comparison](resonance-integration.md#compare-local-ranking) on 1,200 synthetic requests. Append `--development` for the previous 960. |
| `npm run benchmark` | Reproduce the [six-condition comparison](experiments/EXP-002.md) |
| `python3 scripts/check.py` | Python 3.10+ documentation and original fixture checks |
| `git diff --check` | Check unstaged whitespace |

The process tests reserve ports 4810–4813 and 4870–4873 on localhost. Run the tests on a machine that permits local sockets and Chromium. CI covers the standalone setup. The sibling Resonance checkout is optional.
