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
2. **Lee** selects **Capacity and access**, reviews the summary and publishes the one-hour venue offer. To test a mismatch first, select **Capacity only** and publish. Alex's search should show no offer or contact button. Withdraw that offer and publish the full scope to continue. Lee can advise but declines to host. Alex searches again, reviews the request and authorizes contact. Lee receives the group size, district, purpose and scoped request metadata. The local demo uses fixed aliases and one potential adviser.
3. **Lee** evaluates locally and reviews Willow Hall’s capacity, access and source. Compare with Lee’s private note. Share the finding. Alex checks for advice. Try declining or revoking in another run. Neither action authorizes another contact.
4. **Alex** chooses test email, enters “Saturday at 10” and reviews the invitation before sending. **Sam** opens Test Mail and replies “Saturday doesn't work. Sunday at 11:30 is available.” The separate webmail client sends a real SMTP reply through the isolated server. No Planetary account or agent is created for Sam.
5. **Alex** checks replies and reads Sam’s words. Only a human decides what they mean. Enter Sunday at 11:30, attest that Sam agreed, preview and send the confirmation. Check Sam’s thread. The evidence supports a proposed site visit accepted by the organizer. Event booking and hosting remain unresolved. No system verifies that the visit took place.
6. **Lee** explicitly approves the step-free check and inspects its history. Alex clears the completed project. Repeat with a seed-sharing workshop for 18 people in Old Town. Publish a fresh offer. The revised method asks for step-free evidence at Market Studio. Use the WhatsApp simulation to rehearse a decline from Sam and end the project. Roll back on Lee’s node. Repeat Old Town and compare the earlier recommendation. Decline the request instead of sharing it.

If a node disconnects, retry the same step after it returns. A pending withdrawal can be retried before clearing. An expired request requires a new search. A withdrawn or expired finding blocks new use. Existing recipients keep their copies. After a restart, check replies again to load a human-only preview. Closing a project locally does not notify Sam or retract a message. The rehearsal handles a counterproposal before confirmation. Later amendments, withdrawal notifications to Sam and editing a sent message remain open.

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
