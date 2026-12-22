# Local collaboration in one browser

For the integrated fictional exercise with two personal nodes and ordinary test email, use [Planetary Alpha 2](alpha-2.md).

Start with [Planetary Alpha 1](alpha.md) for a shared objective across private work, multiple enrolled collaborators and test email.

## Local Gemma setup

On an Apple silicon Mac, stage these two files outside Git. Paths are relative to the Planetary Git root.

- Keep [llama.cpp b13331](../benchmarks/README.md#comparing-local-reasoning-models) at `../models/exp030/runtime.tgz`.
- Save the [pinned Gemma 4 E4B IT Q4_K_M weights](../benchmarks/README.md#local-engines-and-collaboration) as `../models/exp041/gemma-4-E4B-it.gguf`. The SHA-256 digest is `85a896a047553e842f25297ee5b031d64ff30147d9c4af17b1e4b394cd1fab87`. The download is about 5 GB.

Reload the browser after updating both nodes. A prior Qwen approval does not authorize Gemma. Earlier disclosures remain available for manual use until their normal expiry. Use a fresh exchange for model-assisted work. Enable nightly review again only if you want Gemma to review eligible observations. [Decision 061](decisions/061-gemma.md) covers the migration.

Use Node 24.15+ on the 24 series. Each approved operation verifies the files and starts its own offline process. A restricted environment may prevent the macOS sandbox from starting. No API key, system language model, download at startup or persistent model server is needed. The browser questions and manual collaboration still work without Gemma. Use synthetic data only.

### Delegate a private task

Open **Your private agent** and choose **Delegate a task**. Enter a fictional request, optionally include up to three notes, then choose **Start private task**. Try “Calculate 837 × 49” for the local arithmetic tool, or “Fit a 22-minute class and a 20-minute rehearsal into 50 minutes with a five-minute break” for reasoning. Allow up to 210 seconds. You can type **status**, do a short integer calculation or type **stop** while a draft is being prepared. A new instruction during processing can be reviewed using **Stop and edit with this correction**. Restart it explicitly. Closing the dialog ends the task.

If the agent needs one detail, answer privately, skip or select **Someone else knows**. In the general collaboration demo a requester with an empty objective can copy their request into that field. Inspect the wording before saving. Choose discovery or a separate invitation yourself. The generated question and notes never populate an outgoing message. External inference is disabled. See [Decision 039](decisions/039-agent-messages.md).

### Try local review

Open **Your private agent**, write a fictional objective, choose **Think it through** and open the Gemma section. In open collaboration choose **Review private inputs** and leave labelled comparison off. Set **Thinking effort** independently of **Review and revise locally**. Off, medium and high allow 0, 256 and 768 thinking tokens per call. The original quick mode remains selected initially.

Before entering private context, either owner can choose **Check if you need my input** to ask Gemma for one private question. For a narrower check select a note, leave lessons unchecked and choose **Check selected notes for a gap**. Review the cited note. Skip unsafe or irrelevant questions with **Skip and clear answer**. Otherwise type an observation in **Extra private context** and start the named action separately. Review any draft before releasing it. See [the owner trial](experiments/EXP-035.md).

**Check selected notes for a gap** now uses only the chosen notes. Choose relevant ones. After answering, write the facts you wish to share yourself in **Supporting evidence or limitation**. The independent check cannot read the original proposed answer. For example, a playback speed alone might omit which recording it applies to. The requester can enter a private observation, open **Review evidence before the independent check** and compare it with the original records before choosing **Compare with objective**. If the owner withholds a required detail, pause or decline. The model may guess incorrectly. See [Decision 035](decisions/035-owner-evidence.md).

Gemma now has **16,384 tokens per call** including instructions, thinking and output. The private agent takes up to 10,000 encoded bytes per message. The tab can keep 30,000 characters while open. Only the displayed last message and selected notes are used for planning. Single-call plans show the actual prompt token count. The separate note comparison keeps its 700-character limit.

Use **Extra private context** to add longer background to the named collaboration action. It is included in that action's joint constraint check and any local review rounds. It is excluded from other actions, including assumption checks and two-draft review. Only select inputs you want this agent to see. Review any copied suggestion for sensitive wording. Multibyte characters and JSON escapes consume more bytes. The message and evidence limits for sharing with someone else have not changed.

For a private plan or the named open-ended action, the optional loop can check up to three drafts. You can cancel while it runs. A pause may show a question for you to resolve. Provide any new evidence yourself and start a fresh review if appropriate. Nothing is sent or saved by the loop. The separate constraint check stays on its original thinking setting. The displayed limit includes startup and relay waits. No permission is extended. See [the decision](decisions/033-local-deliberation.md) for scope and limits.

### Choose a private priority

As the requester, open **Review private inputs** while planning or comparing a contribution. Select one to three current notes. Leave extra context, lessons, labelled comparisons and iterative review off. Choose **Draft and ask only if needed**. For example, try a note saying “I am torn between a quieter room and a shorter walk.” Gemma can draft, pause, or show two short phrases from one note. Check the original note. Choose one phrase for this draft only, or use **Skip this choice**. Stop analysis at any time. Joint checks may wait a minute for ordinary relay allowance.

A choice does not send anything, record a verdict or change a permission. Check the full proposal and evidence yourself. A model can miss a prohibition or choose the wrong option. If the choice is inappropriate, skip it and use manual review. See [Decision 038](decisions/038-owner-judgment.md).

### Compare two numerical limits

Start an [open collaboration](#collaborate-on-an-open-objective). Use the same names for the quantities and the same option labels on both sides. For example, Alex could ask “Select a package using width and cost.” Use “Choose one label only if both requirements hold.” as the success criterion. Each person saves their own synthetic note.

- Alex records “Width B=10, A=11, C=9. Minimum width is 10.”
- Lee records “We recorded 4 for C, 5 for B and 7 for A. Cost must be at most 5.”

After both accept and Alex releases the question with model permission, Lee opens **Review private inputs**, enables **Compare options labelled A, B and C**, selects only the cost note and chooses **Check numerical limits**. Leave lessons and extra private context empty. The result should show B and C. Check that the assumptions, units and labels agree.

Lee may use **Copy labels and statement to draft** with empty reply fields. Review the labels and “I checked cost locally.” Lee can instead enter the exact cost note as supporting evidence if willing to release it. Decide separately whether to allow model use and whether to queue the reply. A manual contribution is also possible. Either owner may stop here.

If the reply permits model use, Alex can run the same check with the width note and review the common label B. Private measurements cannot be independently checked by Alex. If Lee supplies the measurements, Alex can inspect both calculations. A match never fills the verdict. Pause if the result conflicts with any restrictions. The check covers one nonnegative whole-number limit per note in a limited range of English wording. Use the ordinary review path for other tasks. See [EXP-038](experiments/EXP-038.md).

## Collaborate on an open objective

### Learn and offer a capability

In **Your private agent → My capabilities**, answer the opening question in your own words. Use fictional history only. Save a private observation, then confirm the wording you want to keep. During daily use, choose **Review this experience** when prompted, or open **My capabilities → Review my latest message** and select what to retain. No conversation is silently recorded.

Choose **Review now with Gemma** or **Enable nightly review** for seven days. Leave the local node running for scheduled checks at 02:00 local time. If offline, it can catch up before permission expires. **Reload capabilities** shows new suggestions. Inspect the sources, correct, confirm, pause or forget. These actions have no publication authority. See [Decision 040](decisions/040-capability-learning.md).

For optional capability discovery, set `RESONANCE_MODELS` to the local directory containing the verified `nomic-ai/nomic-embed-text-v1` folder before launching. Lee can copy confirmed wording into an empty offer, review it and choose **Publish a capability fingerprint**. Alex enters a separate description under **Search by capability** and chooses **Find by capability**. Both must opt into this mode. A fingerprint can reveal its topic. Default discovery still uses general availability. The demo supports one enrolled pair. Withdraw an independently published offer using **Close collaboration** or **Revoke contribution**. Editing private memory leaves that separate grant unchanged.

### Launch the collaboration demo

Use Node 24.15+ on the 24 series, OpenSSL, installed Planetary dependencies and the [pinned Resonance checkout](resonance-integration.md). From the Git root, omit the second argument if the checkout already has its dependencies.

```sh
npm run collaborate -- ../resonance /path/to/prepared/resonance
```

Open the printed private launcher in a browser. Use separate tabs for the three synthetic participants. The processes, software keys, notebooks, local relay and mailbox use a separate `collaboration` directory under the runtime root. Stop with Ctrl+C. Keep the launcher private. Every role is accessible to the operator. Task data is readable on disk. Use invented details only.

1. Alex saves a private objective and success criterion in ordinary language. Lee writes an offer independently. Under **Your private agent**, each owner can use **Review as knowledge** and approve a note with an expiry. Correct, pause or forget it there.
2. With [offline Gemma](#local-gemma-setup), choose **Review private inputs**. Select up to three notes, optionally check relevance and review any uncertainty. Ask for a plan. The model has no tools or network fallback. You can continue manually if it is unavailable.
3. Lee publishes availability. Alex chooses **Find a collaborator** and requests a channel. Lee can pass or allow the exchange of a signed offer. Alex can assess fit if Lee allows model use. Alex invites Lee and Lee chooses whether to accept. Only a general category and publication metadata are needed for matching. This prototype enrolls a single pair.
4. Alex writes and queues the exact question. Lee decides whether to contribute, writes evidence and reviews the answer before queuing. Each sender controls use by the recipient’s model separately. Copying a proposal into a draft sends nothing. Check for private details before release. Normal relay quotas can cause a wait of about a minute. Pause, resume or withdraw in the workspace.
5. Alex can compare a permitted answer against the objective. Before joint planning, **Independent constraint check** shows whether Gemma thinks the goal or only the tactic is blocked. Inspect the cited records and all restrictions in the reply. If only a method fails, check the suggested alternative or choose **Describe another method privately**. For an unresolved fact, choose **Add a private fact**. Then run **Compare with objective** again. Check that any reply actually answers the question. Acknowledging receipt or mentioning a related fact can mislead Gemma. **Write a follow-up for Lee** focuses an empty form for a separate, optional disclosure. If permission was withdrawn, stop and close the collaboration. **Discard assessment** clears a standalone finding. A false stop can be reviewed by adding a fresh observation in **Your private agent** and selecting it alongside the original restrictions. Planning waits for enough ordinary relay allowance to check for withdrawals. For labelled choices, Lee may send only the eligible letters separated by commas, or X for none. **Cross-check independently** withholds Lee’s conclusion and evidence from Alex’s model. Check the displayed overlap against both records before recording a private verdict.
6. To [challenge an assumption](decisions/031-reciprocal-challenge.md), include an initial approach in Alex’s reviewed question. Each owner can choose **Review private inputs**, select one to three active notes, leave lessons unchecked and turn off labelled comparison. Lee can use **Challenge the request**. Review the referenced note privately. **Copy objection into draft** fills only an empty reply. Remove private details, add a source and choose separately whether Alex can use the reply with Gemma. Alex can then use **Challenge reply before planning**. Check the assumption against every selected record, including those Gemma did not cite. Discard the review if a restriction rules it out. Otherwise choose **Inspect proposed plan** when available and verify each step. If the review stops, decide manually or ask for one missing fact when available. **Discard challenge** clears the displayed review. A copied draft stays in the editor.
7. For open questions, leave the labelled comparison off. With Lee’s permission, choose a **Review order** and **Draft privately and reconcile**. Alex’s model first drafts without Lee’s message. Then it sees Lee’s approved contribution and proposes a joint plan and check. Combine both drafts directly or ask it to look for missing evidence or conflicts starting with one side. Compare the suggestion with the records. Decide yourself or ask for clarification.
8. Before a verdict, Alex can type one follow-up or choose **Suggest a follow-up**. The suggestion uses just the shared question and Lee’s approved answer with evidence. **Ask about a missing number** offers a narrower prompt when that answer and source contain no numerals. Review and edit the exact question, decide whether to allow model use and choose **Queue follow-up**. Lee can answer with a fresh source and permission, decline or withdraw. If Alex proposed a different method in the follow-up and both messages allow model use, Alex can select **Check revised approach** under **Challenge assumptions**. The check keeps the original goal, question and selected evidence in view. A refusal keeps the original answer. A pending question blocks a verdict. Close the collaboration to stop waiting.
9. For two positive whole numbers, name them in order in the objective. With model permission on all contributed answers, select one note containing their sum, difference or product in digits and no lessons. Lee’s answer should supply one of the numbers. Open **Check two quantities** and **Calculate locally**. Inspect the equation and correct the interpretation in this tab if needed. No correction is sent, saved or accepted automatically.
10. Each owner can save a private process lesson for 24 hours. Pair-specific lessons need mutual agreement when connecting and again for later reuse. Start a new exchange after closing and clearing both workspaces. Review and select an available version explicitly. After recording a verdict, Alex can choose **Coordination with this peer**, identify whose evidence was overlooked, edit the proposed correction and explain it before saving. Selecting an unchanged preset on a later task sets an editable review order. Earlier recipients may retain copies.

    Under **Keep a lesson**, enter the change and observation. **Save private version** checks active lessons in the chosen scope. If it finds a possible change it pauses before saving. Compare the wording and select **Replace this lesson** for the same subject, **Keep as a separate lesson** for independent advice, or **Cancel and edit** if unsure. With several matches, pick the specific earlier version. Replacing keeps the earlier assessment and expiry. A relationship check may wait for relay allowance to verify consent. The lesson text stays on your node.

    The check can miss a paraphrase or mistake a changed number for a new limit. If there is no prompt, the new entry is saved separately. To change a specific lesson, open **Review private inputs** and choose **Correct lesson**. Enter the new wording and reason, confirm the subject and select **Confirm correction**. The correction keeps the existing deadline. Select it again before use.

    **Withdraw** stops use while keeping a private record. **Forget version** removes that record. Older versions stay retired. If a necessary correction is unavailable, ask its owner what applies now. If a copied suggestion becomes stale, clear the entire draft before writing a fresh reply. See [the local checks](experiments/EXP-063.md).
11. For a human-only route, start with a fresh objective and invite Sam before matching. Sam can accept or decline in test mail. Alex checks consent and sends the reviewed question. Sam replies directly. Alex checks the reply personally and closes the thread. No reply is sent to a model.

| Example objective | Alex’s private input | Lee’s private input |
|---|---|---|
| Restore a radio interview | Takes A, B and C last 60, 45 and 30 seconds. At least 40 seconds are needed. | Only take A clipped. |
| Plan a balcony garden | The pot is shaded. | Mint survived in shade. Basil failed. |
| Split a booklet between text pages and photo pages, in that order. | The total is 32 pages. | The editor requires 8 text pages. |
| Translate a museum sign | Use the informal plural in Spain. | The glossary uses “pasad” for “come in”. |

The [browser test](../tests/collaboration.local.ts) uses the same controls and transport for all four examples. It runs actual inference and scripts the humans' final wording and decisions. It checks access boundaries, mobile layout, revocation, selected plaintext markers in the relay and a separate email exchange. Allow about ten minutes for a sequential run under default quotas. Set `CHROMIUM_PATH` if needed.

```sh
RESONANCE_CHECKOUT=../resonance RESONANCE_DEPENDENCIES=/path/to/prepared/resonance npm run e2e:collaboration
```

## Coordinate a local team

Optionally select **Ask to keep private coordination notes** before inviting a contributor. If both agree, open **Private source history** before queuing a question. Check the same topic label after each new mutual agreement. Confirm availability directly. After recording a private decision you can save a current-source observation for 24 hours or delete it under **Manage saved observations**. This sends no observation to the contributor.

When all selected answers are complete ranges such as “Between 3 and 10 guests inclusive.” the private draft also shows their intersection. Keep qualifications in place. Check units, evidence and context yourself. [Decision 049](decisions/049-collective-learning.md) explains the limits.

Use the [collaboration prerequisites](#launch-the-collaboration-demo), verified Nomic model directory and [offline Gemma](#local-gemma-setup). From the Git root run

```sh
RESONANCE_MODELS=/path/to/offline/models npm run team -- ../resonance /path/to/prepared/resonance
```

The `team` and `alpha` commands open the same product. Open the private launcher for Alex, Lee, Mina, Noa and Sam in separate tabs. Alex uses loopback port 4830, Sam’s isolated mailbox uses 4832 and 4833, and the contributors use 4834–4836 by default. Each of Alex’s three enrolled relationships uses its own local Resonance relay. Use fictional details only. The operator can open each role and read local task records. Discovery fingerprints can reveal topics.

1. Each contributor can use **Your private agent → My capabilities** to prepare an offer or type directly into **What could you contribute?** Review the wording, select **Publish a capability fingerprint** and choose **Publish availability**.
2. As Alex, enter a **Private team objective** and **Success criterion**. Under **Discovery wording for Lee** and the other names, describe the same need or complementary roles. Leave a field blank to skip that person. Optionally choose **Check wording privately** on one field. Gemma sees that field only. If it asks a question, edit the description, clear the field or choose **Keep my wording**. Stop a running check at any time. Choose **Search selected routes** after reviewing the final wording. [Pre-contact assessment v1](decisions/043-precontact.md) compares existing scores for identical wording. A weak lead may be a paraphrase. If the interface suggests holding off, you can wait, close the search and reword it, or inspect a match manually. Scores below 0.75 appear under **Weak match withheld**. If the need may have been paraphrased, expand it to review the warning. **Request channel for weak match** alerts that person. Nothing is requested automatically.
3. For each promising match, choose **Request private channel**. If the contributor chooses **Allow private channel**, Alex can **Verify and read offer**. When the contributor permits model use, review **Need to compare privately** and choose **Check fit with Gemma**. Edits stay local and clear the previous result. Reloading may require entering the need again. If a strong match looks unsuitable or unclear, **Recheck with medium thinking** gives a second reading. Check both against the actual offer. Manual review is always possible. Choose **Invite to collaborate** only if you want to proceed. After **Accept connection**, review a separate question, decide whether to allow local inference and select **Queue question**. Normal relay quotas may delay delivery.
4. Each contributor reviews an answer and evidence before release and decides separately whether Alex may use local Gemma and combine that reply with others. As Alex, select **Include … in private synthesis** for at least two permitted replies. Choose **Combine selected replies with Gemma** and check the private draft against the evidence. No draft is sent.
5. Under **Review this contribution**, choose **Record private decision** to end local synthesis access to that reply. Closing a conversation or observing a withdrawal clears a draft that used it. Other conversations remain available. Stop the launcher with Ctrl+C.

See [Decision 041](decisions/041-team.md) for consent boundaries and [EXP-049](experiments/EXP-049.md) for the three synthetic trials. [Decision 042](decisions/042-offer-review.md) and [EXP-050](experiments/EXP-050.md) cover private review and its cost.

## Deterministic visit rehearsal

Use only invented details. The operator has access to every role. No account, model, payment, real email or phone is needed.

## Start

From the Planetary Git root, use Node 24.15+ within the 24 series, npm and an OpenSSL command-line installation. The host builds the React app and starts three processes on IPv4 loopback. Installation downloads pinned packages. The rehearsal works offline. On a fresh runtime the single-operator demo pairs two synthetic identities with plaintext software keys in owner-only files. Every peer connection requires TLS 1.3 with X25519MLKEM768 and ML-DSA-65 signatures. It never restores a removed pin. Earlier connection approvals expire on migration.

```sh
npm ci --ignore-scripts
npm run demo
```

Open the file URL printed at startup in a browser. Keep this launcher private. Each link carries temporary credentials for a separate origin. Open all three links in separate tabs. Use the launcher again after restarting, since old links expire. The operator can inspect all local data. Use one running demo per runtime.

By default, the launcher and SQLite files live in `../runtime` next to the repository. Set `PLANETARY_RUNTIME` to an absolute directory outside both repositories to isolate another session. Set `PLANETARY_PORT` to move the five consecutive ports starting at 4730. Alex, Lee, Sam, SMTP and the mutual TLS listener use offsets 0 through 4. Set `PLANETARY_PEER_PORT` on both nodes to override the last port. Stop with Ctrl+C. To start fresh, stop the demo first and run `npm run reset`. It moves the three demo databases into a timestamped sibling directory inside the runtime. Archives remain readable. This operation leaves the archives, identities and pins in place.

## Use Resonance for the entire peer exchange

Run from the Planetary Git root with the [pinned clean checkout](resonance-integration.md) and a trusted installation with an identical lockfile. Omit the second path if dependencies are already installed in the checkout. Use synthetic data only.

```sh
npm run demo:channel -- ../resonance /path/to/prepared/resonance
```

Open the printed launcher. Keep the three tabs separate. The launcher creates an isolated `resonance-visit` folder below the runtime root. Reuse this root after a restart and reopen the printed launcher to obtain fresh sessions. Do not run two launchers on the same profiles. The browser's Resonance status shows the local stage. The optional `demo:resonance` command still changes only discovery.

1. As Lee, publish **Capacity and access**. As Alex, set a goal and requirements, search and select **Request private channel**. The fixed category leaves the node. Personal notes, goal text, size and district stay local during matching.
2. Lee can **Allow private channel** or **Pass and withdraw**. Passing is silent. Alex can stop waiting by canceling. When allowed, Alex chooses **Verify and view offer**, reviews the summary and sends a separate connection invitation.
3. Lee accepts or declines. Alex checks the decision before releasing the exact request. Lee evaluates locally and chooses whether to share. Alex retrieves the finding and can invite Sam through the separate mailbox. Review each message and the final reply before confirming.
4. After a restart, **Verify channel** renews only the identity proof. For uncertain delivery use **Check request receipt** or **Check delivery receipt** before deciding whether to retry. An empty receipt check leaves the outcome open. Cancel to stop further use. **Retry withdrawal** or **Retry channel closure** finishes a pending close. Copies already dispatched can remain with recipients.

Run the two [browser fault and consent journeys](experiments/EXP-021.md) with an installed Chromium. Set `CHROMIUM_PATH` when needed. Allow about two minutes.

```sh
RESONANCE_CHECKOUT=../resonance RESONANCE_DEPENDENCIES=/path/to/prepared/resonance npm run e2e:channel
```

## Collaborate across disconnections

Use this variant for default Resonance quotas. The interactive launcher above uses a higher-quota local fixture. Each mode has separate profiles. Use the same clean checkout and prepared dependency directory described above.

```sh
npm run demo:async -- ../resonance /path/to/prepared/resonance
```

Open the new private launcher under `resonance-async`. Follow the same offer, channel review, verification and connection steps. A signed offer and each decision arrive on a later sync. Keep the launcher running. The two owners share ten writes and thirty reads per minute. Allow a minute for the first task to leave the queue.

1. Once connected, select **Pause sync** as Lee. As Alex, review the exact group details and choose **Queue venue request**. The status distinguishes waiting locally from relay acceptance. Either owner can still stop locally.
2. Pause Alex and resume Lee. Lee can evaluate locally and choose **Queue advice** or decline. Resume Alex to receive the decision. To test withdrawal, revoke as Lee before resuming Alex and allow the closure to reach the relay. Revocation ends this collaboration.
3. Restart with the same runtime to recover a queued decision. A pause survives restart. Resume to propagate a local withdrawal. After a temporary failure during initial publication or channel setup, use **Retry channel operation**. An outage never resets the original deadline of at most 58 minutes. If permission expires, start again with new approvals.
4. Keep both agents online to use advice for test mail. If the live check times out or capacity is exhausted, wait for the next window and review the action again. No message to Sam is sent in the background.

The [process trials](experiments/EXP-022.md) kill individual owners with the relay still running. The combined browser launcher stops all its children on exit. Closing a tab leaves the agent running. Use **Pause sync** to hold all peer traffic for that owner.

## Try your private agent

1. Open Alex or Lee, select the intended workspace and choose **Your private agent**. Sam’s mailbox stays independent. The demo interface is in English. Use fictional information.
2. Enter “Quiero organizar un taller de cerámica.” Choose **Think it through**. Answer the follow-up with “Una sala tranquila.” The agent should mark the need as inferred from your reply. Clear the conversation to discard this example.
3. Enter “Necesito una sala tranquila para cerámica. Prefiero las mañanas.” Choose **Review note** on the need. Edit the wording or category if necessary. Select a lifetime and choose **Remember this**. Only this one approved note persists.
4. Close and reopen the panel. Enter “Quiero aprender cerámica.” The related need should be visible. Turn off **Use active notes for these questions** and compare the next question.
5. To request a plan, open **Plan privately with Gemma** or **Compare meaning on this Mac** if notes are active. Inspect the displayed message. Select up to three notes or leave all unchecked. **Draft a private plan** uses this message and those notes together. Review the suggestion, evidence and uncertainties. **Discard plan** clears it. Nothing is automatically saved or shared. **Think it through** by itself stays in the tab.
6. Turn active notes back on. Optionally select **Compare meaning on this Mac**. Review the displayed last message, select up to three notes, optionally enable **Ask me about uncertain context**, then choose **Compare once on this Mac**. Each pair is processed separately by [offline Gemma](#local-gemma-setup). Check the original words before deciding whether a suggestion applies. You can cancel, clear or close the panel. Other configurations can continue using the browser rules.
7. To clarify without a model, select one note and choose **Clarify in this tab**. Answer freely, inspect the interpretation and apply it to this message, override it or skip. Try “No, eso era para otro sitio.” Use **Review a correction** only if you want to edit the saved note. Check the exact text before saving. This preserves the existing deadline.
8. Try **Pause**, **Correct**, **Resume** and **Forget**. Clear the conversation separately to remove unsaved text from the view. Review [retention limits](threat-model.md#private-agent-notes) before use.

The notebook migrates on startup. Keep the original device and the private `memory-key.json` alongside its database. Deleting the key can make all notes inaccessible. Preserve the same key protection on rotation. The combined demo stores the software seed locally, so anyone with the full directory can decrypt it. An independent Mac node uses a separate Secure Enclave key. Old archives may contain plaintext. See [Decision 022](decisions/022-encrypted-recall.md).

### Try a different order for related notes

In **Your private agent**, use **Write my own note** twice to save “Garden meetings are indoors” followed by “Garden lighting costs €22”. Enter “I need garden lighting” and choose **Think it through**. Open **Improve the order of these notes** and choose **Try learning in this view**. Pick the lighting note with **This one first**.

Repeat with “I need garden lighting prices”, “I need garden lighting costs” and “I need garden lighting details”. Compare the two earlier and two later choices. Choose **Use this order** to try it. To demonstrate rollback, enter “I need garden meetings before lighting costs” and choose the meetings note. Inspect **Order history**. You can also restore manually. Turning off recall, editing the notebook or leaving this view clears learning. No choice sends a note to a model or another person. See [Decision 071](decisions/071-harness-evolution.md).

## Run two independent nodes

Use this alternative for separate provisioning on one machine. Keep each runtime outside the repositories. Use a fresh private directory for each node and run only one instance per directory. The following commands assume a single trusted tester in two terminals. With separate operators, exchange only copies of the public certificate files. Never exchange private keys, trust files, database files or launcher links.

Independent macOS identities default to [Apple Secure Enclave](post-quantum.md#key-custody). Use a compatible Apple silicon Mac, macOS 26+ and an installed Swift toolchain with the macOS 26 SDK or newer. Run `npm run test:hardware` first. If hardware is unavailable the operation stops.

On Linux, independent identities default to [TPM 2.0 sealing](post-quantum.md#linux-tpm-20). Use a system with an accessible `/dev/tpmrm0`, an ECC storage primary under the owner hierarchy with empty authorization, `/usr/bin/openssl` and `/usr/bin/python3` with system TPM2-PyTSS bindings. Debian packages include `openssl`, `python3-tpm2-pytss` and the device TCTI library. Run `npm run test:tpm` with your normal account first. Stop if device policy or permissions prevent access. Both private keys are encrypted at rest and unlocked for software use. Use only loopback for this profile.

For a disposable loopback test without hardware, append `--software` to each `init` command, after any name. For example, use `npm run identity -- init a north --software`. The same option is available for rotation and recovery of software fixtures. It cannot replace a hardware identity.

In Alex’s terminal, initialize the organizer and leave the environment set.

```sh
export PLANETARY_RUNTIME="$HOME/.planetary-test/alex"
export PLANETARY_PORT=4930 PLANETARY_PEER_PORT=4934
npm run identity -- init a
```

In Lee’s terminal, initialize the adviser.

```sh
export PLANETARY_RUNTIME="$HOME/.planetary-test/lee"
export PLANETARY_PORT=4940 PLANETARY_PEER_PORT=4934
npm run identity -- init b
```

Each command prints a public certificate path, SHA-256 fingerprint and expiry. To inspect an existing identity, use `npm run identity -- show a` or `show b`. Independently verify the full fingerprint with the other operator through a trusted channel. Never take the expected value solely from an unverified certificate file or a match. Replace the quoted placeholders below with the verified values, including the separators.

In Lee’s terminal, pin Alex's public certificate and launch Lee.

```sh
npm run identity -- pin b "$HOME/.planetary-test/alex/node-a/identity/public.pem" 'A_VERIFIED_SHA256'
npm run node -- b
```

In Alex’s terminal, pin Lee's public certificate and launch Alex and the isolated test mailbox.

```sh
npm run identity -- pin a "$HOME/.planetary-test/lee/node-b/identity/public.pem" 'B_VERIFIED_SHA256'
npm run node -- a
```

Open each private launcher in its own browser context. Try the visit below. Alex uses port 4930, Lee uses 4941, the mailbox and SMTP use 4932 and 4933, and both nodes use 4934 for the peer connection. All listeners bind to IPv4 loopback. A pin allows verification of the node key. Both people still decide whether to connect and what to share. For optional signed matching, append the checkout and dependency paths from the [integration guide](resonance-integration.md) to Lee’s command only.

### Stop trusting a peer or replace a key

To close a specific collaboration, use the in-app disconnect or cancel action first when possible. To revoke trust locally, use another terminal pointing at the same runtime. For example, on Lee’s side run the following command.

```sh
PLANETARY_RUNTIME="$HOME/.planetary-test/lee" npm run identity -- unpin b
```

Use the equivalent Alex directory and role `a` on Alex’s side. Unpinning blocks subsequent local peer operations even while running. The other operator may remain unaware. An offline peer may retain a pending connection until expiry. A trust change retires local grants, including old retries. A new enrollment never sends a close request for an old connection to a replacement peer. Stop with Ctrl+C, verify the peer again, pin and restart to resume with fresh offers and approvals.

**Upgrading a classical pairing** requires both owners. Stop the nodes, unpin the old relationship on each side and rotate both keys. For a named pairing, use the same local name after the role, for example `npm run identity -- rotate a north`. A successful rotation replaces the old private file. Exchange only the new public certificates, compare the full fingerprints independently, pin again and restart. Obtain fresh consent. A removed file may remain in backups. For a disposable demo you can instead select a new, empty runtime.

Certificates last 90 days. To rotate a key, stop the node, unpin if still paired, then run `npm run identity -- rotate b` or `rotate a` in the correct environment. After interruption between file replacements, repeat the rotation before pairing. The other operator must unpin the old certificate. Verify both fingerprints independently and repeat the two pin and launch steps. Protect the runtime and any backups. See the [security limits](threat-model.md#node-authentication).

For a separately enrolled private IPv4 route or a missing key, follow the [machine trial and recovery guide](machine-trial.md). The commands here keep the original loopback configuration.

## Run multiple independent peers

One organizer can work with several advisers, and one adviser can serve several organizers. Each pairing has its own certificates, port, store, optional matching index and consent decisions. A local name identifies the other party only in the owner's workspace. Use 1–31 lowercase letters, digits or hyphens, beginning with a letter. Reserve `default` for the original two-node setup. Use a fresh name and fresh keys for a different participant.

The following example connects one organizer, Oak, to two advisers, North and South. It uses three private runtime roots on one trusted test machine. Use one terminal per node. Set the corresponding environment and initialize each pairing once. Keep the printed fingerprints available for verification.

**Oak**

```sh
export PLANETARY_RUNTIME="$HOME/.planetary-test/oak" PLANETARY_PORT=5300
npm run identity -- init a north
npm run identity -- init a south
```

**North**

```sh
export PLANETARY_RUNTIME="$HOME/.planetary-test/north" PLANETARY_PORT=5310
npm run identity -- init b oak
```

**South**

```sh
export PLANETARY_RUNTIME="$HOME/.planetary-test/south" PLANETARY_PORT=5320
npm run identity -- init b oak
```

Share only each pairing's public certificate. Verify all four fingerprints independently as in the [two-node setup](#run-two-independent-nodes). Replace each quoted placeholder with the matching verified SHA-256 value. The paths below assume a single tester. Separate operators use their own paths to the exchanged public files. The last argument on each pin is the dedicated loopback port for that relationship. Pick a free port outside all owner and mailbox port ranges.

**North** trusts the key Oak generated for North.

```sh
npm run identity -- pin b "$HOME/.planetary-test/oak/node-a/peer-north/identity/public.pem" 'OAK_FOR_NORTH' oak 5340
npm run node -- b
```

**South** trusts the separate key Oak generated for South.

```sh
npm run identity -- pin b "$HOME/.planetary-test/oak/node-a/peer-south/identity/public.pem" 'OAK_FOR_SOUTH' oak 5341
npm run node -- b
```

**Oak** verifies and pins each adviser.

```sh
npm run identity -- pin a "$HOME/.planetary-test/north/node-b/peer-oak/identity/public.pem" 'NORTH_FOR_OAK' north 5340
npm run identity -- pin a "$HOME/.planetary-test/south/node-b/peer-oak/identity/public.pem" 'SOUTH_FOR_OAK' south 5341
npm run identity -- list a
npm run node -- a
```

Open each private launcher. Alex and Lee are demo role labels. **Peer workspace** identifies the intended counterpart. Publish an offer at North and search from Oak's north workspace. Switch to south and verify there is no project or offer from north. Publish independently at South. Accept one invitation and decline the other. Even after acceptance, review and release each task separately. Unsent form input clears on switching. Saved projects stay in their respective local workspaces.

To exercise live revocation, open a fourth terminal and run the following command.

```sh
PLANETARY_RUNTIME="$HOME/.planetary-test/oak" npm run identity -- unpin a north
```

Check that south remains available. The next local check blocks access to north. A remote operator can retain previously delivered information. To inspect or rotate a named identity, append the local name, for example `npm run identity -- show a north` or `npm run identity -- rotate a north` in Oak's environment. Follow the [rotation procedure](#stop-trusting-a-peer-or-replace-a-key) for that pair. Restart after adding or replacing pins. Named ports are stored at enrollment. Only the original default pair uses `PLANETARY_PEER_PORT`.

To add a second organizer, repeat the process from a fresh organizer root and add a new named pairing on each adviser. Use different keys and ports for every pair. The [four-node test](../tests/peers.integration.ts) automates this arrangement. Use `npm run node` for named workspaces. The combined demo and reset commands refuse named profiles to protect independent owner access and histories.

## Rehearse a visit

1. **Alex** enters “I want to run a neighborhood repair café” and saves 24 people in Riverside. Search once before Lee publishes. No one receives the goal. The rules ask for constraints and identify two gaps, venue advice and a caretaker's agreement.
2. **Lee** chooses **Capacity and access**, reviews the summary and publishes a 58-minute offer. Try **Capacity only** first to see the no-match outcome. Withdraw it and publish the full scope to continue.
3. **Alex** searches, reviews the connection invitation and selects **Send connection invitation**. **Lee** sees a connection invitation from Alex with no goal, group size or district. Try **Decline connection** to stop here. To continue, choose **Accept connection**.
4. **Alex** selects **Check Lee’s connection**. Lee still has no venue request. Review the group size, district and purpose. Select **Send venue request**. **Lee** can decline the task even after accepting the connection. Evaluate locally, compare the proposed finding with Lee’s private note and share the advice. **Alex** checks for advice.
5. **Alex** drafts a test email for Saturday at 10 and selects **Invite Sam to connect**. **Sam** opens Test Mail and chooses **Accept mailbox connection** or **Decline mailbox connection**. The mailbox receives only a thread reference, channel and deadline from the authenticated route. The venue, time and text stay on Alex’s node.
6. **Alex** selects **Check Sam’s connection**, reviews the actual message and selects **Send invitation**. **Sam** replies “Saturday doesn't work. Sunday at 11:30 is available.” This is a real SMTP reply on loopback. Sam needs no Planetary account or agent.
7. **Alex** checks replies, enters the agreed Sunday time, attests that Sam agreed, previews and sends the confirmation. Check Sam’s thread. Only Alex interprets the reply. The demo establishes a proposed visit, without verifying attendance or venue booking.
8. **Lee** approves the step-free check and inspects its history before disconnecting. **Alex** clears the project. Repeat with a new offer, fresh connections and a seed-sharing workshop for 18 people in Old Town. The revised method asks for step-free evidence at Market Studio. Use the WhatsApp simulation to rehearse Sam declining the visit. End the project. Roll back on Lee’s node and repeat Old Town to compare the advice.

**Stopping and retrying.** Lee and Sam can disconnect independently. Alex can cancel the project, end it or clear a completed project to close its connections. A stop takes effect locally first. If a node is offline, retry withdrawal after it returns. A recipient may retain a delivered copy. Reuse the retry button after uncertain delivery. It preserves the same reference. A connection to Lee lasts at most the original offer hour. A mailbox connection lasts up to 30 minutes within that window. After restarting, use the new launcher links and check replies again while connected. The [handshake decision](decisions/014-mutual-connection.md) describes the limits.

## What is running

- Alex and Lee have independent processes, SQLite files, temporary browser credentials and deterministic rules. The default peer requests use [mutually authenticated TLS](decisions/015-node-authentication.md) for discovery and task exchange. The combined demo pairs one organizer with one adviser. Independent nodes support [multiple peers](#run-multiple-independent-peers). The [optional Resonance index](resonance-integration.md) tests signed discovery with a fixed fingerprint. Both modes use the same capability check before showing the approved summary. The full model comparison runs separately. No external relays or embedding weights are required.
- The [mail transport](../src/mail.ts) and [test mailbox](../src/mailbox.ts) use SMTP authentication, MIME parsing, Message-ID and reply references. Only two test addresses and plain text are supported. Ambiguous headers, unknown threads, automated messages, copied recipients, attachments and unsupported MIME are rejected. There is no upstream relay, mailbox import, automatic fallback or production bounce processing. The simulated WhatsApp channel uses a separate HTTP operation and thread namespace. See [eligibility and restrictions](whatsapp.md).
- C’s replies stay in the mailbox. The organizer holds a transient preview and retains the reviewed reply ID, the human-entered time and outbound messages in the objective. Clearing removes the objective from the active view and database record. SQLite remnants and backups are outside this guarantee. No persistent relationship is created. See the [threat model](threat-model.md).

## Local Qwen setup

For historical Qwen studies only, keep [the original weights and runtime](../benchmarks/README.md#comparing-local-reasoning-models) under `../models/exp030/`. The application never switches to these weights if Gemma is missing.

## Verification

For the independent assessment of recommendations, use the [synthesis grading commands](../benchmarks/README.md#synthesis-grading-v1). For open-ended work, [compare two automated readers with a masked reviewer](../benchmarks/README.md#open-collaboration-grading-v1). Run [the executable draft comparison](../benchmarks/README.md#executable-drafts-v1) for Doer and Reviewer changes.

For fresh per-component measurements see the [component evaluation prerequisites and commands](../benchmarks/README.md#component-evaluation-v1).

| Command | Evidence |
|---|---|
| `npm run eval` | [Platform evaluation v1](../benchmarks/README.md#platform-evaluation-v1), including paired gains and losses. |
| `npm run study:precontact` | [Pre-contact assessment v1](experiments/EXP-051.md) with 80 prior and 80 new requests. |
| `npm run study:fit` | [Private offer review](experiments/EXP-050.md) on 32 original and 48 new requests. |
| `npm run study:intervention` | [Progressive owner review](experiments/EXP-045.md) on 48 open-ended fictional briefs and control variants. |
| `npm run study:preservation` | [Intelligence preservation](experiments/EXP-044.md) with two Astra owner effort levels and exact paired results. |
| `npm run study:scope` | [Goal restrictions, method changes and clarification](experiments/EXP-043.md) with recorded Qwen outcomes. |
| `npm run study:matched` | [Matched thinking budgets](experiments/EXP-042.md) on the same 24 pooled decisions. |
| `npm run study:field` | [Local engine and collaboration comparison](experiments/EXP-041.md) with recorded decisions and resource use. |
| `npm run study:working` | [Open-ended relationship trial](experiments/EXP-039.md) with pooled, independent and fixed controls. |
| `npm run study:limits` | [Numerical comparison](experiments/EXP-038.md) with the fixed arithmetic control and recorded model usage. |
| `node --test tests/effort.local.ts` | High-effort Qwen correction with a synthetic long input. |
| `node --test tests/consult.test.ts` | Private questions, consent checks and [owner trial replay](experiments/EXP-035.md#reproduction). |
| `node scripts/owner-check.ts` | [Recording correction and refusal probes](experiments/EXP-036.md) with local Qwen. |
| `node scripts/effort-run.ts` | Compare the four local reasoning modes on synthetic paired tasks. |
| `npm run dev` | Same build and local startup as the demo |
| `npm run build` | Strict TypeScript checks and production browser assets in ignored web/dist |
| `npm run test:recovery` | [Owner recovery](experiments/EXP-137.md) on local Chromium and isolated stores without inference |
| `npm run test:recovery:hardware` | [Device loss and rollback](experiments/EXP-138.md) with a real Mac Secure Enclave, emulated Linux TPM and separate clean Linux destination |
| `npm run test:sovereignty` | [Decision 112 without inference](experiments/EXP-135.md#reproduce) on macOS with a local Resonance checkout and loopback email |
| `npm test` | Policies, workflow faults, real loopback SMTP and benchmark regressions |
| `npm run test:tpm` | Linux system TPM checks using the configured kernel device. Requires Linux and TPM access. |
| `npm run test:channel -- ../resonance /path/to/prepared/resonance` | [Updated controls and mailbox workflow](experiments/EXP-017.md). Allow over three minutes for normal relay quotas. |
| `npm run test:resonance-nodes -- ../resonance /path/to/prepared/resonance` | [Independent macOS and Linux processes](experiments/EXP-020.md) on one Mac with a local relay, hardware-backed Mac keys and simulated Linux TPM. Allow about six minutes. |
| `npm run benchmark:transport -- ../resonance /path/to/prepared/resonance` | [Paired transport comparison](experiments/EXP-017.md) with synthetic tasks. |
| `npm run test:future` | [Reviewed corrections on future messages](experiments/EXP-019.md), using local Gemma. Historical Apple results remain in the report. |
| `npm run test:clarification` | [Owner-assisted recall comparison](experiments/EXP-018.md) on an equipped Mac. |
| `npm run test:network` | [Four-node network trial](experiments/EXP-013.md) on one Mac. Uses Linux traffic control inside a disposable offline container and per-process clock offsets. |
| `npm run test:visit` | [Four complete cross-OS collaborations](experiments/EXP-012.md) using the prepared Docker image, Secure Enclave, loopback SMTP and simulated WhatsApp. |
| `npm run test:interop` | [Mac and Debian loopback trial](experiments/EXP-011.md) with an isolated TPM emulator. Requires a prepared local Docker image. |
| `npm run test:personal` | [On-device recall comparison](experiments/EXP-016.md) with 32 fictional profiles. Requires an equipped Mac. |
| `node --test tests/memory-key.local.ts` | Private notebook key isolation, device sealing and loss checks on a supported Mac or Linux TPM system. |
| `npm run test:hardware` | Real Apple Secure Enclave signing and TLS key protection, restart, tampering, cancellation and recovery. Requires compatible hardware. |
| `npm run integration` | Mutual TLS, ML-DSA-65 channel proofs, four independent nodes, cross-peer isolation, impersonation, replay, key changes, restart and withdrawal |
| `npx playwright install chromium` | Install the test browser once if missing. Alternatively set CHROMIUM_PATH to an existing executable. |
| `npm run test:async -- ../resonance /path/to/prepared/resonance` | [Default-quota process trials](experiments/EXP-022.md) with synthetic owners. Allow five minutes. Append a scenario name to isolate one trial. |
| `PLANETARY_TEST_MODEL=1 node --test --test-concurrency=1 tests/personal-agent.e2e.ts tests/personal-clarification.e2e.ts` | After building, exercise Gemma planning, comparison and cancellation in Chromium. |
| `npm run e2e:collaboration` | [Six open objectives](#collaborate-on-an-open-objective) with on-device inference, real Resonance and a separate human thread. |
| `npm run e2e:async` | Deferred browser decisions, pause, recovery and withdrawal. Use the same environment variables as for the interactive channel. |
| `npm run e2e:channel` | [Resonance visits and interruption recovery](experiments/EXP-021.md). Set the checkout and dependency paths as described above. |
| `npm run e2e` | Build and run the visit and multi-peer Chromium journeys in temporary runtimes |
| `npm run semantic -- <checkout> <dependency-checkout> <model-root>` | Optional [offline two-profile experiment](resonance-integration.md#run-semantic-discovery-offline). Read the relevance result separately from protocol status. |
| `npm run text -- <checkout> <dependency-checkout> <model-root>` | [Text-only comparison](resonance-integration.md#evaluate-natural-language-suggestions) with three frozen banks of 100 requests each |
| `npm run clarify -- <checkout> <dependency-checkout> <model-root>` | [Private clarification comparison](resonance-integration.md#try-one-private-follow-up) on 600 requests. Append `--try` for interactive synthetic input. |
| `npm run reason -- <checkout> <dependency-checkout> <model-root>` | [On-device language model evaluation](resonance-integration.md#evaluate-a-local-language-model) for an equipped Mac. Append `--pilot` for 30 development requests. |
| `npm run before -- <checkout> <dependency-checkout> <model-root>` | [Pre-search comparison](resonance-integration.md#review-a-search-before-retrieval) with optional MLX installation. Append `--try` for the interactive rehearsal. |
| `npm run rank -- <checkout> <dependency-checkout> <model-root>` | [Local ranking comparison](resonance-integration.md#compare-local-ranking) on 1,200 synthetic requests. Append `--development` for the previous 960. |
| `npm run study:dispatch` | [Agent routing and role comparison](experiments/EXP-047.md) from recorded scores, offline |
| `npm run study:priority` | [Private priority study](experiments/EXP-046.md) from recorded scores, offline |
| `npm run benchmark` | Reproduce the [six-condition comparison](experiments/EXP-002.md) |
| `python3 scripts/check.py` | Python 3.10+ documentation and original fixture checks |
| `git diff --check` | Check unstaged whitespace |

The process tests reserve ports 4810, 4812–4814, 4821, 4870–4874, 4890–4894, 5100–5143, 5200–5243, 5300–5343, 5400–5443, 5500–5543, 5600–5643, 5700–5743, 5750–5793 and ephemeral TLS ports on localhost. Run the tests on a machine that permits local sockets and Chromium. CI covers the standalone setup. The sibling Resonance checkout is optional.
