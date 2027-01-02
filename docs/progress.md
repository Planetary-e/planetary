# Engineering progress

## Windows x64 desktop candidate

The [Windows personal workspace](windows.md) shares the desktop modules and first-owner node with the Mac. Windows Server 2025 CI opened the native WebView2 composer, exercised the private bridge, parsed a synthetic PDF, checked turn timing and rejected altered relay settings. Separate Windows checks covered project persistence, DPAPI, recovery into an empty profile, revoked and consumed backups, a shared directory and loopback process identity. Authentication tests used a synthetic provider. The Mac disposable public profile still updated and restored. A PowerShell timeout on one early native launch led to native DPAPI for the installed node with the same per-user key format.

[Release-only validation](releases.md) still needs a published version to exercise the actual speech bundle, installer, reinstall and removal. Physical audio, OCR language packs, account access, local inference, real communications, signed distribution and Windows device control remain unverified.

## Personal Mac · Build 1225

[One primary agent](decisions/148-conversation.md) handles continuing ChatGPT project text and finalized voice turns. It can finish an ordinary reply directly, use existing tools or request help. The [EXP-185 follow-up](experiments/EXP-185.md#build-1225--integration-follow-up) matched both corrected answers in three Astra requests, including one contextual review after a local calculation. These two familiar cases came through an isolated research adapter. Voice detection and its known limitations are unchanged.

## Personal Mac candidate · Build 1224

The [conversation plan and checks](conversational-runtime.md) cover contextual replies, questions while a project runs, changing a task and resuming interrupted speech. Continuing ChatGPT conversations can use approved history at intake. The worker keeps the existing Pi loop, tool checks and approval boundaries. [EXP-185](experiments/EXP-185.md) found all four Astra routes answered both fictional questions correctly. The single agent took two calls and the contextual dispatcher took five. A separate Mac microphone test recognized the pause and follow-up. Manual interruption worked. The same-speaker interruption failed. Installed voice use with a human remains unverified.

## Personal Mac voice · Build 1223

The [personal conversation](mac-app.md#build-1224--voice-in-the-personal-mac-app) now uses the [EXP-184](experiments/EXP-184.md) pause and interruption rules. Pocket playback uses a short rolling buffer. Only sustained speech starts transcription and the resulting draft requires review. If the detector stops, the conversation shows **Mic off** and keeps **Interrupt** available. The chat provider and project permissions are unchanged.

The packaged English and Spanish checks exercised synthetic speech through the input converter, detector, live captions and final transcription. They also checked manual fallback, player volume and offline cancellation. The browser test used a simulated bridge and provider. Personal and public Mac checks used disposable workspaces. This integration does not establish physical microphone performance, room echo rejection or live response latency.

## Mac voice before packaging · EXP-184

[Replaying the same pauses](experiments/EXP-184.md) reduced early decisions from nine to two on 611 turns, with longer waits. A fixed timer still won on accented speech. During Pocket playback, the local speech detector now lowers volume before stopping a reply. The new stop rule triggered on 241 of 260 sustained meeting clips and none of 23 brief utterances. These are offline decisions. The installed app is unchanged and room echo remains untested.

## Public speech replay · EXP-183

[Real recordings](experiments/EXP-183.md) exposed premature decisions on nine of 611 held-out general turns. A trigger based on Silero reacts faster during sustained speech and often fires on brief interjections. No change to the installed Mac app.

## Personal Mac voice · Build 1222

[Voice in chat](mac-app.md#build-1224--voice-in-the-personal-mac-app) now uses TinyASR for captions and Parakeet for final text. Two local turn detectors set the wait. Pocket TTS can listen for interruptions with echo cancellation. The Mac voice remains selectable. [EXP-182](experiments/EXP-182.md) found fewer word errors and mixed timing results. The microphone, acoustic echo and live provider latency still require a human trial.

## Personal Mac voice · Build 1221

The first voice composer prototype combines TinyASR live captions and the Mac system voice with ordinary project chat. Following [EXP-181](experiments/EXP-181.md), the completion estimate can only lengthen the wait. The prototype requires 2.5 seconds of quiet with a positive estimate and 3.5 otherwise, measured from the latest activity or transcript change. The precise combination has no human false-ending rate yet. The earlier speculative note reader remains experimental.

Synthetic English and Spanish files passed conversion, partial, within-turn pause, final transcript and system voice output checks. A browser fixture exercised two linked turns, interruption, a local command held for review, permission denial, project change and cancellation. The browser used a simulated bridge and provider. Neither real microphone acoustics nor live ChatGPT voice latency is established.

## Mac voice research · Cancellable local replies

[EXP-181](experiments/EXP-181.md) measures local English and Spanish specialist decisions around 2 ms. With acoustic evidence and speaker guards, nine of 96 synthetic turns still ended early. Delaying local speech preparation until near the deadline reduced wasted renders. The prototype remains outside the installed app.

## Mac voice research · When to reply

[EXP-180](experiments/EXP-180.md) compares six timing policies on 96 synthetic turns after 24 practice turns. A hybrid with speaker-specific waits interrupted eight turns versus 46 for a 500 ms timer. Its median delay exceeded a second. A shared conservative guard interrupted only four. No production microphone, profile or provider changes.

## Mac voice research · Local speech pilot

[EXP-179](experiments/EXP-179.md) compares synthetic speech inputs, spoken replies and project vocabulary on one Mac. Parakeet made 18 clean word errors to Whisper’s 19 on 332 words. TinyASR offered early partials but sometimes split a paused sentence. Most learned name improvements were capitalization, with errors on ordinary words. Keep ambiguous corrections optional. This research adds no microphone access or production voice mode.

## Personal Mac · Image questions

[Build 1220](mac-app.md#build-1220--pictures-in-conversation) adds photo and screenshot input to the existing personal ChatGPT conversation. A [browser test](../tests/twelve-images.cases.ts) uses a scripted provider to verify a single visual request, removal before send, persistence across a node restart, text-only follow-up and a simulated local recognition action. The transport fixture checks the inline image envelope separately. These tests do not measure model accuracy.

In the native Mac rehearsal, the attachment control and **Use text only** recovered the number 482 from a synthetic image via Apple Vision. In a separate live check, the installed personal app used its existing ChatGPT connection in a new project. One fictional workshop chart accompanied a question about the leader, bar color and margin over the smallest workshop. The reply correctly identified Orchid, purple, 73 registrations and a lead of 42 over Kite at 31. This is one image, one request and one model configuration. No live follow-up or other input formats were evaluated.

## Personal Mac · Reviewed pull requests

[Project actions](mac-app.md#prepare-a-planetary-pull-request) can prepare one public source edit, display its diff and request separate approval to publish. The [browser rehearsal](../tests/twelve-change.cases.ts) used a scripted provider and a recording GitHub adapter. It verified the outgoing edit, omitted private conversation history, and rejected changed accounts, stale revisions, mismatched source, invalid syntax and replay. In a separate live run, build 1219 used the existing ChatGPT connection to prepare [PR #124](https://github.com/Planetary-e/planetary/pull/124). Codex reviewed the diff and confirmed publication through the installed Mac app after owner approval. GitHub recorded one changed line on a new branch. No merge was requested. This demonstrates one reviewed edit, not autonomous maintenance.

The live run required a manual model catalogue refresh after restarting the app. A follow-up change permits the existing agent request to refresh the catalogue when the owner prepares a change. The selected model, profile and publication checks still apply. The restart test uses a fictional provider.

## Alpha 12.1 · Build 1218 · Find a section after renaming a task

On the installed 1217 Mac app, selecting the second open task from Today or Plan focused the same four-issue draft, with the composer empty. Finding a specific issue still required scrolling. The exact-title shortcut also disappeared on a task rename.

The [project draft list](mac-app.md) reads the current conversation and uses the same Markdown boundaries as the reply and copy controls. The [browser workflow](../tests/eight-mac.cases.ts) reopened a numbered section after a rename with zero new provider or search calls. A fenced example supplied no shortcut. A separate project with the same objective showed no drafts. After clearing the synthetic conversation and reloading, the renamed task remained and the list was empty. These checks used a scripted provider. No external publication, human time saving or new inference quality result was measured.

## Alpha 12.1 · Build 1217 · Return to an existing draft

On the installed 1216 Mac build, two identical goals appeared with distinct labels, the four real issue drafts reopened with readable headings, and the saved plan still had three open tasks. Choosing the already drafted task in Today offered another request. There was no shortcut back to the work and Copy operated on the entire batch.

The [new workflow](mac-app.md) links a task to its latest matching reviewed reply within the current conversation. Nothing is copied into another store. No task is marked done. A changed title or edited request may require finding the answer in history instead. Numbered Markdown sections can be copied separately. Project labels now also appear in search.

The [disposable browser check](../tests/eight-mac.cases.ts) used a scripted provider and an isolated clipboard. After reload, opening a matching reply from Plan and Today required zero additional provider calls. Copying a section stopped before the next repository and kept code examples intact. A separate project with the same objective did not inherit the shortcut. Renaming the task removed the shortcut and preserved the original reply. This exercise measures navigation and isolation, not draft quality.

## Alpha 12.1 · Build 1216 · Reading a saved draft

A [Mac workflow](mac-app.md) trial exposed raw Markdown and indistinguishable projects. Common headings, emphasis, lists and code now have a readable presentation. Checklists inside a model reply are inert. Copy and export retain original text. Repeated project names receive a local display number in the sidebar, project header and Today. This number is a display hint and never identifies a project for authorization.

The [browser test](../tests/eight-mac.cases.ts) exercises a saved draft after reload, duplicate names, literal code and inert markup with a scripted provider. No further inference is required to format a stored answer.

## Alpha 12.1 · Build 1215 · Pick up the chosen task

The fixed-length README preview missed setup and contribution instructions. A second anonymous check with [Planetary](https://github.com/Planetary-e/planetary#readme) and [Resonance](https://github.com/Planetary-e/resonance#readme) found Planetary’s contribution guide and Resonance’s source prerequisites. The adapter samples headings within the same bounded response, with no additional fetches. Headings are a heuristic. Missing content in an excerpt proves nothing about the repository.

In the [Mac workflow](mac-app.md), Today now selects the actual task. A plain numbered list appears once with the original reply expandable. Additional prose stays visible. Editing and completing steps no longer opens a dialog. The [browser rehearsal](../tests/eight-mac.cases.ts) reopened two unfinished steps, chose the last one, checked the unsent draft and then requested the next open step. It used the renamed task, left the checkbox open and issued no model requests for the local edits. A separate disposable run passed with real GitHub reads and scripted inference. Neither run measures live answer quality or outreach.

The 187-case offline run passed. The personal Mac package passed the native startup and restart rehearsal. A disposable install and upgrade left a single app and a restorable signed archive. These checks used temporary data and did not update the owner’s installation.

In a separate live personal Mac check using public project information, Astra selected both correct GitHub repositories without supplied URLs. One approval covered both reads. The app reported 60 seconds and seven external calls for a launch draft including a revision. A follow-up saved three steps. After a full quit and restart, Today opened the second task. Without repeating the repository names, the agent drafted starter issues for both projects in 25 seconds and four external calls. The tasks remained open. These are two turn timings from one run, not the total for the conversation. The run did not verify setup instructions, search for duplicate issues, measure adoption or publish anything.

## Alpha 12.1 · Build 1214 · Research and a working project plan

The [personal Mac workflow](mac-app.md) now returns an approved public lookup to the same conversation. Numbered tasks can be saved as a group, edited and checked off. [Decision 147](decisions/147-project-work.md) describes the scope and limits. No change to Resonance, publication, mail grants or the public workspace network policy.

In the [browser rehearsal](../tests/eight-mac.cases.ts), one approval covered two fictional repositories. The agent received both public results. A follow-up saved three steps. After completing one and renaming another, two open steps survived a service restart and appeared in Today. The local edits required no further inference. This exercised the actual dispatcher, workspace and UI with scripted provider and lookup replies.

A separate anonymous read returned 1,200-character README excerpts from each public project. The broad GitHub search “Planetary Resonance” returned four unrelated results. The app supplies its public repository identities when the request names Planetary. This assists disambiguation and does not establish that the agent can discover arbitrary repositories. No outreach was performed.

The native rehearsal initially stalled on project creation when WebKit reported a hidden window. The test target now checks that a hidden submission is ignored and simulates foreground interaction for the next attempt. This does not change release behavior. Both Mac package rehearsals, the disposable upgrade and rollback check, and the public workspace recovery after loss passed. The browser and service run covered 186 cases with model tests disabled. Live ChatGPT task quality remains unverified for this build.

## Alpha 12.1 · Build 1213 · Recover an incomplete review

The Mac now asks explicitly for both review fields. In standard ongoing ChatGPT project work, a neutral incomplete response can trigger one metered review of the same proposal. The second check cannot delegate. Objections, provider failures and unknown shapes do not trigger recovery. The [writing path](decisions/141-writing.md) keeps its existing treatment of a first writing draft.

The [scripted promotion case](../tests/eight-node.cases.ts) reproduces a missing feedback field. It checks matching draft inputs, a single additional call, a request for clarification and failure without release. No raw provider response from the reported failure was retained. The test establishes one mechanism, not the frequency of that failure.

One live fictional promotion request on the installed personal Mac build produced a saved draft in 19 seconds. The app reported four ChatGPT Astra calls including one review. This run exercised the normal path. Only the scripted tests exercised recovery. No promotional message was sent.

## Alpha 12.1 · Build 1212 · Sending a message

[ChatGPT setup](mac-app.md#optional-assistance) can now include the choice to continue conversations. A returning owner with a current check can enable it beside the message box without another sample. Only Send submits the draft. The lock opens sharing details. Cancelling first-use review no longer creates a project.

The [composer rehearsal](../tests/eight-mac.cases.ts) used a scripted provider with the real project service. One Return started a new conversation after setup. A follow-up used the saved conversation after restart. Dropping the acknowledgement of an accepted request produced one submission and one visible answer. A rejected submission kept the draft through refresh. [Permission tests](../tests/eight-routing.cases.ts) rejected unrelated checks, unavailable approval and mismatched models. Live provider behavior and perceived effort on this build remain unmeasured.

## Alpha 12.1 · Finding a saved skill

The Mac library separates ready, paused and retired installations. Filters use local status and counts. In the [browser rehearsal](../tests/eleven-ui.cases.ts) a repeated Print Workshop operation led to a suggested report question. Saving, enabling and forgetting the skill left the running total of 62 intact. The suggestion uses a name and a count. It does not infer a procedure from the owner's messages.

## Alpha 12.1 · Blank app exchange

[EXP-178](experiments/EXP-178.md) transferred one reviewed Studio definition over real loopback Resonance. Separate encrypted test installations kept separate records. The recipient adapted the app after sender loss and rolled back with two entries. This was an arranged test with synthetic approvals. The Mac app has no new network sharing control.

## Alpha 12.1 · Project report skills

[EXP-177](experiments/EXP-177.md) checked two combined project reports, restored unfinished edits and stopped reads on withdrawal. Five Studio balances matched ordinary arithmetic. Two inappropriate suggestions on sixteen questions support keeping approximate matches optional. No provider or real workspace participated.

## Alpha 12.1 · Build 1211 · Personal apps

The [personal app workflow](alpha-12-1.md) passed a Chromium rehearsal with a scripted provider. The Studio report after a reload used no additional model call. In a separate [encrypted disaster test](../tests/twelve-portable.cases.ts) a reviewed blank copy survived source removal and nine simulated days, restored paused, then kept entries added after the upgrade through rollback. Independent QA found a saved question that could block backup after normalization. The host now checks the normalized form before saving. Only the two public EXP-176 programs and one developer revision qualify for detachment. No installed owner profile or live provider was used.

## Alpha 12 · Build 1210 · Apps suggested during ordinary work

[EXP-176](experiments/EXP-176.md) found two working unsolicited apps on two fictional projects, up from zero on the same messages. Correct answers rose from six to nine out of nine. Discovery still waits for two earlier turns and relies on a model judgment. The creation turns took roughly a minute each. The public Mac candidate exposes the same owner approval and pause controls. Its [owner guide](alpha-12.md#suggestions-from-your-work) explains the seven-day source limit.

## Alpha 12 · Unsolicited application discovery

[EXP-175](experiments/EXP-175.md) found one unsolicited status view and zero working apps in two recurring projects with live Astra. The print view passed offline filtering, correction and pause checks but could not calculate commitments. The hall stopped twice. The unrelated control received no offer. Build 1209 is unchanged.

## Alpha 12 · Live application creation

[EXP-174](experiments/EXP-174.md) completed the live authoring check for build 1209. Astra generated Review Queue and Print Workshop in six included-usage calls. The original programs passed through the Mac browser interface, store restart and clean recovery with no more inference. A separate process counted down one real minute after its launcher exited. The live part used the research CLI. The interface replay used a provider double. The installed Mac app and owner projects were untouched.

## Alpha 12 · Interactive programs and independent copies

Build 1209 extends the [owner workflow](alpha-12.md#run-an-interactive-app) under [Decision 145](decisions/145-interactive-applications.md). The Mac browser test used a scripted author. An invalid action failed in isolation before review. A repaired queue kept a draft across closing and reopening the panel, accepted it and started a separate browser copy without the saved reference. Additional actions used zero model calls. The code-only export omitted the saved reference. The second example checked a fictitious quote of 44 for a 35-unit batch with a 9-unit surcharge.

The [independent host trial](../tests/twelve-applications.cases.ts) exited the launcher before adding a fictional item. After a real minute the copy changed its due count from zero to one. Stop then denied further requests. The checks covered expiry, duplicate submissions, wrong origin, invalid control inputs, rollback, rejection of destructive updates, failed timer pause and approval of the exact source in another process with an empty working directory. One computer, loopback only. No public deployment, durable hosting, independent physical device or real recipient. The [recovery test](../tests/twelve-portable.cases.ts) restored a pending item in a fresh profile with execution paused. It resumed after a blank trial and owner approval.

All 272 cases passed across Alpha 8 and 10–12 with model flags off, including the existing Resonance and test SMTP scenario. All five sovereignty steps and the channel and objective regressions passed separately. Both native Mac smoke runs passed on disposable profiles with sandbox extension warnings. ZIP integrity and the 14 checked runtime and web files matched for each package. No installation was changed.

Before EXP-174, only the protocol of the [two-request study](../scripts/twelve-applications.ts) had been exercised offline. The original acceptance criteria follow. Score the generated queue on discard, confirmation and a minute crossing zero. Score the workshop on retaining an accepted 44, discarding another estimate and accepting an 18 for a total of 62. Check saved data across reopening and reject any claim of deployment. A trace of self-selected examples cannot establish correctness or autonomous authoring quality.

## Alpha 12 · Tools in the conversation

Build 1208 passed 263 offline checks across Alpha 8 and 10–12, including the loopback Resonance and test SMTP scenario. Both native Mac rehearsals passed on disposable profiles. Archive integrity checks passed and the 15 checked runtime and web files in each archive matched the development tree. Native tests emitted sandbox extension warnings during temporary launches. The app opened and completed recovery. The founder’s installation was unchanged.

[Decision 144](decisions/144-reuse.md) and the [owner guide](alpha-12.md#make-something-reusable) describe the Mac branch. The browser trial used scripted provider responses. It created a local rule from the replies 11, 23 and 35 for inputs 2, 5 and 8. After approval and reload, a fourth request at 17 returned 71 with zero additional provider calls. The program and its usage count survived. The local answer stayed out of chat and out of the saved result after a first failing reload test. The exact numeric expression was synthesized by a constrained deterministic search. The interactive orders and inbox programs in the browser fixture were supplied by the test author.

A counterexample changed the implementation. A fictional quote cost 3 plus 4 per seat for the first 10 seats and 3 per seat thereafter. The same three examples supported the incorrect extrapolation of 71 instead of 64 at 17 seats. A naive revision from 12, 15 and 19 seats fixed 17 but returned 28 instead of 23 at 5. The [regression](../tests/twelve-induction.cases.ts) now checks the earlier examples, combines two disjoint ranges, evaluates 3, 5, 7, 13, 17 and 18, refuses 1, 9, 10, 11 and 20, and reverses the change. The new function has no knowledge of the actual price threshold. It can still be wrong on unseen cases. A spreadsheet with an explicit tariff is preferable when the tariff is known.

In the [browser rehearsal](../tests/eleven-ui.cases.ts), the owner inspected calculated orders, filtered and searched them after a reload and connected a second calculation to a list. A changed visible row updated the count. Pausing, removal and invalid outputs were checked separately. A blank form derived from guest types accepted a fictional update in another browser context with no outbound requests. No public hosting, real recipient, live model, arbitrary application deployment, phone use or productivity benefit was demonstrated. The [portable rehearsal](../tests/twelve-portable.cases.ts) restored three paused programs and one record without automatic execution or chat bindings.

Reproduce with Chromium configured and model flags unset. Run `npm run build`, then `node --experimental-transform-types --test --test-concurrency=2 tests/eight-*.cases.ts tests/ten-*.cases.ts tests/eleven-*.cases.ts tests/twelve-*.cases.ts`. For the native checks use `npm run test:mac` and `npm run test:daily`. For separate archives use `npm run build:mac -- --versioned` and `npm run build:daily`. No installation step is required.

## Alpha 12 · One owner across devices

[Mac build 1206](alpha-12.md) and [iPhone controller build 4](project-homes.md) are preview candidates. The Mac shows the selected service beside the message, keeps privacy controls visible and puts reply diagnostics under More options. The phone opens on Projects with a separate Mac connection and offline notes. Both use neutral message bubbles without a repeated logo. Settings, project history, recovery, work cancellation and review before sharing retain their existing boundaries.

The 44 desktop checks used synthetic data and scripted providers. The iPhone simulator exercised two replies, stopping, revoked access, project changes and reopening isolated phone notes. These checks cover interaction paths, not ease of use for the owner. No physical deployment or live inference was part of the preview.

[Mac build 1205](alpha-12.md) and [iPhone controller build 3](project-homes.md) share a conversation layout. Today puts recent projects before the repository briefing. The Mac trial opens the selected project, with Stop beside the composer during work. The phone separates Mac chat from searchable offline notes. Previous replies remain display-only, bounded by the current grant and each original display deadline. The ordinary Mac package does not start a phone listener.

A navigation experiment produced a blank list and cancelled the opening read. Restoring explicit selection recovered the session. A later simulator relaunch sent an unexpected refresh before the step edit. The driver now lets the list mount before acting, and cancelled screen tasks cannot start a request. The original twelve-command sequence passed on rerun. This does not establish reliability on a physical phone. Native Mac tests installed into a temporary home, reopened work and restored an encrypted backup after removal of the test profile. The conversation tests used scripted providers. Neither candidate was installed over an existing app.

The [supervised controller](project-homes.md#supervised-iphone-trial) has a signed iPhone candidate, device-generated enrollment keys, a separate Mac trial host and a one-project ChatGPT grant. A disposable Mac Secure Enclave identity passed enrollment and revocation without opening a network listener. The simulated client completed two turns and stopped a third through the existing agent with a scripted provider. The Mac UI test exercised initial model approval and grant without a reload. Review exposed a stale grant button, clock-skew sensitivity, overlapping polls and a cancellation mismatch. The fixes preserve one-use approvals. No physical conversation or private-use readiness follows from these checks.

The [Mac agent trial](project-homes.md#ask-the-mac-agent-in-an-isolated-simulator) now sends requests from Swift to the existing Mac project agent over authenticated loopback. A separate owner grant binds one project and the configured continuing ChatGPT route. A scripted provider supplied two four-call exchanges. The second included the first reply. Two turns persisted on the Mac, a third was stopped, a revoked read failed and the phone project file was unchanged. The first isolation assertion matched “guide” in a pre-existing phone task. The replacement compares the complete archive. Independent checks found a cold model catalog after restart and loss of unfinished input on view expiry. A Mac-side model check and an earlier in-scope refresh address those cases. The native run used temporary software keys and test enrollment. No real device session, personal data, live ChatGPT call or subscription consumption was involved. The first installed iPhone build remains a local notebook.

The [temporary Mac trial](project-homes.md) now uses the native Mac window and workspace service. The earlier launcher selected and paired a single fixture itself. The first integrated launch failed when a standalone binary read a packaged build number. A second run completed the phone operations but timed out waiting for Mac confirmation. The trial now has a separate title, checks for changes on Mac reopen and waits for the phone to receive the final result. In a subsequent run the WebKit driver selected one of two Mac projects, granted access, observed the completed step and revoked control. A further read failed and the simulator cleared its displayed scope. The unrelated Mac project and phone-local project remained separate. This tests deterministic control on one computer with synthetic pairing. Build 1204 and real devices have no remote access.

[Decision 143](decisions/143-project-homes.md) separates project ownership, execution and control. In the [Native companion v3 trial](project-homes.md), the first runs stalled after one of nine expected commands. The navigation path reset during the opening read. Keeping the selected project in explicit state allowed all nine commands to complete. The test stopped one Mac worker and launched another. The second finished syntax checks on 67 public TSX files at `e5c863a` with the simulated phone app terminated. The app reopened the result, marked the Mac step complete and later edited one of two local projects with the Mac session closed. The encrypted Mac project reopened with its step and update. The two synthetic marker texts remained in their respective stores.

The extended run completed twelve commands. It also opened the project's source editor, reviewed a proposed label change and discarded it without changing the source. The standalone edit test separately applied and reversed a patch. The phone used an iPhone 18 Pro simulator, Swift actions, a temporary container bridge and synthetic pairing. The loopback peer channel and Mac worker were real. The Xcode simulator and unsigned offline device builds compiled. No physical deployment, live inference, open-ended programming, private data, real conversations or time savings were tested.

## Alpha 12 · Start inside Planetary

The [development rehearsal](alpha-7-mobile.md#development-rehearsal) exercised a native iOS Simulator client and a disposable Mac node. A static source search and label edit produced a checked patch. The request and patch survived terminating and relaunching the phone client within one session. Applying and reversing the change restored the original source bytes. Both patches survived reopening the encrypted test project. The test drove the Swift actions with synthetic pairing and no inference. Physical connectivity, open-ended coding and human use remain unverified. The earlier desktop handoff is an optional integration.

## Alpha 12 · Work with developers

[Build 1204](alpha-12.md#work-with-developers) adds an opt-in local handoff for a single public request and an editable developer feedback draft. The packaged node read public PR #115, a local helper returned a scripted report, and a disposable Chromium session saved and found that unverified report after restart. The outgoing draft excluded both the coding request and the report. Other checks covered a stale result, revocation during a connection, time rollback, a different project and a repeated submission. No provider, physical phone, recipient or live communication channel took part in the handoff. The next acceptance tests require a real phone-controlled coding session and a developer who benefits from the exchange.

## Alpha 12 · Test the value of independent reports

[EXP-173](experiments/EXP-173.md) repeated the 30 synthetic days with separate stores. The owner completed 24 days alone. Five additional reports raised the count to 28 through actual local transport. Supplying the reports directly matched 28. After a controlled interruption, the saved correction survived and an explicit retry completed the calculation. The direct frontier reference has an offline-tested runner. No human effort or economic advantage has been established.

## Alpha 12 · Carry decisions into the next morning

[Build 1203](alpha-12.md) shows owner steps across projects, saves local decisions and keeps a GitHub review draft in the selected project. [Public recovery v2](decisions/142-public-workspace.md) migrates public v1 in memory and requires new tests before adopting restored sorting rules and formulas. A signed disposable Mac copy reopened a project saved by build 1202. The installer rejected a damaged copy, an occupied destination and a linked Applications folder. Browser tests used a scripted provider for tool changes and offline checks for continuity. No private release or live account validation follows from these checks.

## Alpha 12 · Search the saved project

The public release rehearsal saved a live GitHub sample and retained all 14 source references after restarting the bundled node and clearing the briefing. Review exposed a gap in build 1201. Questions could miss both saved snapshots and unconfirmed updates. Build 1202 adds local keyword excerpts and pull request number matching for these sources. Browser checks cover a recovered document, the previous observation, project isolation and a saved reference after clearing the cache. Excerpts do not become confirmed facts or model inputs.

## Alpha 12 · What helped over a month?

[EXP-172](experiments/EXP-172.md) measured 7/30 complete days for memory, 24/30 with taught wording and a historical generated view, and 28/30 with five scripted reports. The same wording and a conventional filter matched 24 and 28 with the generated view disabled. The filter handled one additional unknown correctly in the list. Repeated teaching cost five approvals per capability. No live model, fresh tool generation or observed human timing entered the replay.

## Alpha 12 · First public morning

[Build 1201](alpha-12.md) opens a separate public workspace. The installed preview and a newer archive had both reported 0.8.0. Their packaged assets differed. The new native candidate reopened a synthetic project and update and extracted a generated PDF. The packaged node resumed after quitting with AI off. A read-only check on main at e5c863a returned six commits and eight recent pull requests without authentication. Browser fixtures checked stopping, restart, source attribution and saving a dated snapshot.

A browser downloaded and verified an encrypted backup, lost its disposable source and restored three document extracts and a note into a clean installation. Separate tests exercised a failed write, expiration and an eligible program at day 30. The current Resonance checkout needed Node type transformation during integration tests. The corrected command passed all ten. The existing synthetic collaboration check retained the 14 to 18 change with guest input. No real participant, subscription inference, owner installation, reboot or private deployment was tested. [Decision 142](decisions/142-public-workspace.md) records limits and gates.

## Alpha 11 · Writing in the ordinary Mac workspace

[Decision 141](decisions/141-writing.md) brings a narrow first-answer path into project conversations. A scripted browser test exercised a title in one task call, a translation in two, an incomplete review kept outside the transcript, and a return to the ordinary loop in four calls when two saved turns were available. Separate model qualification calls are excluded. This verifies the actual routing and isolation with fictional responses. Live quality, savings and the cause of the historical empty results remain unverified.

## Alpha 11 · How much help does each executor need?

[EXP-171](experiments/EXP-171.md) used 302 included ChatGPT research requests including practice and design. Direct Luna, Terra and Astra passed 9, 12 and 11 of 12. Ordinary dispatch passed 6, 8 and 10. Minimal execution passed 10, 10 and 12. The adaptive path reviewed every available draft, repairing one and losing two to empty results. [Decision 140](decisions/140-model-harness.md) keeps the strategy experimental. Investigate empty outcomes and independent calculation checks before increasing review. No owner route changed.

## Alpha 11 · When the first answer is wrong

[EXP-170](experiments/EXP-170.md) recorded 24/24 across direct Astra (24 calls), generic review (42) and targeted review (30). All first drafts were correct. On a separate bank of scripted drafts, generic review detected 8/8 errors and targeted review 5/8. All three losses bypassed review. [Decision 139](decisions/139-targeted-verification.md) keeps targeting in research. A subsequent offline rule restores review for edits and additional claims. The shared repetition check now accepts the EXP-169 labeled handover. It still misses many paraphrases.

## Alpha 11 · Did review change the answer?

[EXP-169](experiments/EXP-169.md) graded the same candidates before and after review. Direct Astra and both policies passed 17/20, with different misses. Selective review saved two calls against fixed, still using 32 against 20 direct. Twelve of thirteen reviewed drafts survived unchanged. The other was correct until the local repetition guard rejected a labeled extraction. No repairs. [Decision 138](decisions/138-selective-review.md) keeps the change research-only. No change to ordinary Mac use.

## Alpha 11 · What can the first response finish?

[EXP-168](experiments/EXP-168.md) tested [first decisions](decisions/137-first-decision.md) in eight fictional two-turn projects. Fixed and calibrated policies each passed 16/16 with 20 calls. Direct Astra passed 15/16 in 16 calls and ordinary Planetary passed 8/16 in 50. Both policies paused on all eight sensitive or uncertain turns. Calibration produced the same review choices as the fixed rule. Both missed the efficiency target. The Mac rehearsal remains injected only. No live adoption, cross-model result or demonstrated learning advantage.

## Alpha 11 · Paused requests

[Decision 136](decisions/136-handoffs.md) keeps the execution status and available question together through conversation, draft saving and reload. [EXP-167](experiments/EXP-167.md) measured 17/18 passes for adaptive Planetary and direct Astra, 10/18 for the previous dispatcher. The adaptive version used 41 calls against 58 standard and 18 direct. All missed the next verification step in the same quote comparison. The experimental Judge and quick replies remain withheld. The Mac status change has separate offline coverage.

## Alpha 11 · How much work should a reply take?

The first policy in [EXP-165](experiments/EXP-165.md) saved no calls. Two phrase parsers rejected most unfamiliar edits. In the narrower [EXP-166](experiments/EXP-166.md) the Talker completed four edits directly and the Judge provided more specific handoffs. Adaptive Planetary passed 7/8 in 12 calls, standard Planetary 4/8 in 24, direct Astra 8/8 in 8. The Spanish request to deliver a notice lost an answer against direct. [Decision 135](decisions/135-quick-replies.md) holds the control in the synthetic rehearsal only. No live actions, learned policy or demonstrated improvement in autonomous tool discovery.

## Alpha 11 · Entries from conversation

[Decision 134](decisions/134-conversation-updates.md) lets the owner enable chat updates for one compatible tool. [EXP-164](experiments/EXP-164.md) recorded eight correct updates and two appropriate abstentions on two predefined views with simulated approval. Both routes passed 10/10 answer checks. Direct Astra was 3.35 times as fast. The device can now propose a separate rule change for the earlier stale caption example. That check uses hand-written logic. Test discovery and continued use together on unfamiliar ordinary conversations before judging payback.

## Alpha 11 · Ordinary project messages

The original 36 messages contained no typed batches. [Decision 133](decisions/133-blank-suggestions.md) adds an optional private tool suggestion from ordinary conversation. [EXP-162](experiments/EXP-162.md) was interrupted. In [EXP-163](experiments/EXP-163.md), both routes passed 12/12 content checks. Planetary took longer, switched languages on three answers and proposed one filter in three professional threads. That filter missed a withdrawal. Grouped suggestions and a clearer language instruction were added afterwards and tested offline. No autonomous data entry, demonstrated payback or real deployment.

## Alpha 11 · Preserve the answer and reuse the operation

[EXP-161](experiments/EXP-161.md) recorded 16/16 exact for both direct Astra and full dispatch. Three unsolicited suggestions worked on new batches after simulated approval. Direct inference took about a quarter of the time. Owners can check fresh spreadsheet cells locally without adding entries. [Try the synthetic example](alpha-11.md#from-an-answer-to-a-reusable-view). Unstructured discovery and real savings remain open.

## Alpha 11 · A generated guest interaction

[EXP-160](experiments/EXP-160.md) used an explicit workshop request. Astra composed two views and a guest field. In the local replay, owner review changed the outstanding count from two to one without adding a duplicate. Four live authoring calls, no inference at reuse, no real participants.

## Alpha 11 · Live discovery and reuse

[EXP-159](experiments/EXP-159.md) found one exact record view in six scored discovery positions. With typed evidence and explicit assistance, three of six succeeded. Only the manufacturing owner completed both versions and undo. One projected filter crossed a real local channel with independent validation. The owner can preview changes to first-view membership before adoption. Paused record updates require resuming the tool. No controlled personal deployment has begun.

## Alpha 11 · Request an answer or exchange a method

[Two loopback rehearsals](alpha-11-exchange.md) isolated each owner in a separate process. They checked one remote total and a signed blank calculation revised by the receiving node. Approval and adaptation were scripted. No shared records, physical network, new inference or general remote execution service.

## Alpha 11 · Three independent professions

[EXP-158](experiments/EXP-158.md) freezes 36 owner turns and separate checks. Both the spreadsheet proxy and handwritten views matched six exact sets. Unchanged views failed all three requirement changes. No live discovery, productivity or economic conclusion.

## Alpha 11 · Record views and guest review

The [personal workspace](alpha-11.md) can retain multiple local programs, update compatible views, and collect one limited response. Synthetic browser checks used a provider double. A separate service check exercised ordinary test mail. No real participant, automatic delivery or measured human benefit.

## Alpha 10 · Discover tools in ordinary work

The personal workspace now has a [Tools & apps page](alpha-10.md#tools--apps). In [EXP-157](experiments/EXP-157.md) Astra proposed two programs, skipped two controls and produced four correct results on fresh inputs through offline execution. The initial exchanges were scripted. A separate browser rehearsal exercised search, review, local use and project isolation. [Decision 130](decisions/130-tool-library.md) keeps approval, retention and rollback in the project.

## Alpha 10 · Python tools in the personal workspace

[EXP-156](experiments/EXP-156.md) produced four Python programs and one failed attempt. Reuse passed 20 of 25 checks versus 25 for the archived JavaScript arm. JavaScript remains the default. [Personal projects](alpha-10.md#reuse-a-small-program) can load small fictional CSV and text files directly into either kind of approved tool. A provider double exercised the interface. The temporary Mac build ran both interpreters. Shared executable imports remain blocked.

## Alpha 10 · Guardian for shared tools

The [personal workspace](alpha-10.md#check-a-shared-calculation) can issue and independently check a signed table. [EXP-155](experiments/EXP-155.md) exercised the same controls across two isolated owners over loopback Resonance. A valid but misleading calculation passed one example. A better sample exposed it. An explicit local block preserves a different previous version for recovery. General code imports stay disabled.

## Alpha 10 · Generated tools with private state

[EXP-154](experiments/EXP-154.md) passed 25 independent checks across five small programs after 19 Astra requests. Reuse required no inference. A Python fixture continued one generated register. At that stage only the JavaScript adapter accepted generated functions. The [Mac preview](alpha-10.md#reuse-a-small-program) remains fictional and owner-only.

## Alpha 10 · A question can leave a working tool

[Project tools for numbers](alpha-10.md#turn-a-question-into-a-tool) let the Doer create and execute a program from one question, the owner keep it and a guest use a blank offline version. [EXP-153](experiments/EXP-153.md) verified 283 numeric entries and a 213-byte transfer over loopback Resonance. Three runs stopped early. During the completed comparison, fresh reasoning reached the study ceiling on one case. A period error disqualified two reused metrics. The app now shows the input scope and changes labels to formula descriptions when the row count changes. The next comparison needs equivalent interpretation and a checked spreadsheet. The desktop provider test remains separate from live research.

## Alpha 10 · Preserve direct answer quality

[Decision 125](decisions/125-quality.md) ties tested shortcuts to exact wording, meaning, program version and separate owner approval. [EXP-152](experiments/EXP-152.md) found 11/12 correct on transfer for both the hybrid and direct Astra, against 7/12 for the prior reader. Three correct readings ran locally. Nine used the same paired Astra responses. All 41 research calls were consumed. The Mac composer now distinguishes tested shortcuts from private previews and lets the owner choose ordinary chat before submitting. Browser checks use a fictional provider. Actual savings and sustained performance remain open.

## Alpha 10 · Ordinary work can suggest a shortcut

[Message shortcuts](alpha-10.md#discover-a-shortcut-from-chat) use existing Doer hints without a separate teaching step. Each project can opt in, inspect three examples and accept a reversible proposal. [EXP-151](experiments/EXP-151.md) found two correct transfers in the first series but a false delivery from the old parser. After adding a guard, the new series improved from 1/4 to 2/4 with learning and produced no false clear proposals. Fresh Astra got 4/4 on both transfer sets. The local grammar still missed two opportunities even with perfect labels. Next measure how often real conversational work yields a useful hint. Keep the synthetic Mac provider test distinct from the 88 isolated live extraction calls.

## Alpha 10 · From sentences to follow-ups

[Decision 123](decisions/123-language.md) connects recent owner messages, selected sources and an optional Doer hint to the existing review. Two personal examples can teach a private expression. [EXP-150](experiments/EXP-150.md) found a costly validation mistake. The first filter sent 19 correct fresh interpretations to review without their fields. The revision retained 22/22 in a separate series. One pattern recognized a new commitment without inference. No measured improvement from adding examples to Astra or evidence of net human savings.

## Alpha 10 · Private follow-ups

[Follow-through](alpha-10.md) connects the project composer and headless agent to the same device-local operation. Two reviewed examples can yield an inspectable proposal with separate activation, expiry and reversal. The synthetic Mac service test covers a restart, source attribution, blank copy review and project separation. Real loopback SMTP carried a fictional delivery, correction and withdrawal. After restart the linked item remained absent. Free-text interpretation and adoption remain human tasks. [EXP-149](experiments/EXP-149.md) tied last-label lookup on new work and lost in practice. ChatGPT preflight stopped before prompts. No provider comparison or cost advantage is established.

The [blank method transfer](alpha-10-transfer.md) ran on two isolated owner processes over pinned loopback Resonance. The recipient tested a 185-byte definition against local decisions, rejected stale approvals and ran its own copy after the source retired it. A scripted third person returned a dispatch reference by test email. The checked reference changed one status from open to delivered. Mac users can exchange files manually. In-app network discovery is still unverified.

## Alpha 9 · Checking offers in the Mac app

[Decision 120](decisions/120-mac-negotiation.md) brings the price and request tradeoff to [project conversations](mac-app.md#checking-offers). The two model adapters received scripted replies. Both produced the same €290 workshop estimate and an unsent draft in five role calls each. A browser test exposed a stale revision immediately after a reply. Actions now refreshes before approval. Two completed checks trigger a reversible suggestion. Native WebKit verified opt-in, restart, restoration and forgetting without a model. No live negotiation, efficiency gain or human outcome is claimed. The exact counts artifact remains pending and the sequence version remains retired.

## Alpha 9 · Negotiation Evolver

[EXP-148](experiments/EXP-148.md#partial-results) completed six live Astra negotiations over loopback Resonance. Counts solved both completed cases while unchanged and sequence each solved one. The decisive difference was the fifth request in Chorus. Fold was interrupted and usage reached the approved cutoff. Half the panel remains ungraded. No general efficiency or quality gain is established and no advice was activated.

[EXP-147](experiments/EXP-147.md#results) completed 12 blinded fictional negotiations using ChatGPT Astra and loopback Resonance. Unchanged, counts and sequence each passed 4/4. Counts used 20 exchanges against 23 but its three agreements totaled €18 more in fictional fees. Its efficiency gain hinged on one case. It remains pending replication. Sequence was retired. Neither procedure entered ordinary negotiation after restart. Next compare a simple stop at first agreement on fresh cases with explicit cost and burden preferences.

[EXP-146](experiments/EXP-146.md#results) tested an Astra-designed stopping procedure against the unchanged coordinator. Both passed 2/4 and used 23 exchanges and 50 calls. The coordinator retired the proposal and verified its absence after restart. New observations can distinguish attention concentrated on one role and unexplored alternatives. The [learning cycle](decisions/119-negotiation-evolver.md) runs in the isolated negotiation harness. The regular Mac agent received no new procedure or inference authority.

## Alpha 9 · Negotiation

[EXP-145](experiments/EXP-145.md#final-assessment) recorded three correct decisions in four cases for a single Astra coordinator and four for the fresh network at twice the calls. History added no wins on three matched cases. The interrupted fourth history case passed a separate sensitivity run. Historical evidence saved one live exchange but cost more to acquire. Test alternative offers and stopping once the parties have a workable package. This is a research comparison with fictional participants and no purchasing authority.

## Alpha 9 · Evidence collection and synthesis

[EXP-144](experiments/EXP-144.md) found the same completion rate with one Astra reader given the network’s final evidence, both on eight familiar tasks and four new ones. The fresh network obtained missing facts on three of the four new projects. The initial-information control appropriately withheld those three answers. No first-contact gains appeared with memory, relationships or generated advice. Compare the cost of obtaining evidence under equal outreach authority next.

## Alpha 9 · ChatGPT research

[EXP-143](experiments/EXP-143.md) ran the fresh network with ChatGPT inference throughout. Four of six collaborative proposals and both solo tasks passed the combined checks. A fifth collaboration passed independent reading but switched languages. This result warrants a new comparison with a single ChatGPT reader given equivalent evidence. Local model testing is paused. The Mac app retains its owner-selected providers.

## Alpha 9 · Independent network trial

[Trial guide](alpha-9.md) · Mac owners can review direct email replies and set optional project limits. The isolated research network exercises multi-turn consultation, project-specific learning and a review before delivery. [EXP-142](experiments/EXP-142.md) applied the [frozen protocol](alpha-9-protocol.md) in exploratory quick mode. Relationships improved one collaborative answer and lost one solo pass. The fresh network gave both solo answers without extra contact. Keep automatic outreach experimental and check the actual recommendation against each participant’s conditions.

## Mac packaging · One installed application

Spotlight treated each expanded backup and the release build as another app. [The Mac build and installer](mac-app.md#build-and-check) now keep a ZIP in the checkout, replace the signed bundle in home Applications and retain compressed rollback copies outside the checkout. The fictional workspace reuses a separate window inside the same app with its own nonpersistent WebKit store, service and data directory. Closing that window ends its service.

The native check exercised both windows and verified that closing the fictional window leaves the personal node alive. The installer check installed twice in a temporary home, counted one app and restored and checked the signature of the previous version. The packaged owner service also passed the synthetic local Resonance exchange and withdrawal check. No real account or external inference was used.

## Mac agent · Work until the goal or a blocker

The [personal node](mac-app.md#project-actions) now uses the same progress rules with Local AI, ChatGPT and Custom. [Decision 117](decisions/117-mac-node.md) supersedes the earlier numeric call and draft ceilings. All four roles can request isolated specialist findings. The desktop queue runs approved public searches, local steps and individual email handoffs. Local work can resume from a reviewed checkpoint. An email with unknown delivery cannot replay automatically.

A scripted model sequence took 108 calls through each of the two preset paths. It exercised the real dispatcher and provider adapter, all four roles consulting specialists, and repeated revisions beyond both the old cutoff and the activity list size. No subscription calls were made. A separate simulated clock advanced through 32 minutes of work. Expiring the evidence at minute 15 stopped the paired run. These exercise control flow. They do not measure reasoning quality or the frequency of unnecessary calls.

The native Gemma test performed two four-call tasks in a disposable workspace. Hidden completion took 43.0 and 42.1 seconds. The second answer reused the edited meeting room after restart. Cold Talker time was still 17.3 and 21.9 seconds including load. The local receipt appears before inference. No new latency improvement is established.

The browser test submitted a fictional search via a fixture and sent mail via a local test relay, then checked both results after service restart. Separate public index probes returned Wikipedia and Crossref records. Real mail delivery, live ChatGPT delegation, unattended machine wake and unrestricted web browsing remain unverified or unavailable. The 63 Alpha 8 tests, 731 general tests, five offline sovereignty checks and four local Resonance checks passed.

## Mac agent · reviewed project drafts

[Decision 117](decisions/117-mac-node.md) now applies the combined Pi loop and DeepSeek goal and tool services to the [personal workspace](mac-app.md). The same dispatcher serves Local AI, ChatGPT and Custom. The Doer can choose to calculate, search additional local notes, draft and revise. The conversation presents reviewed work with a suggested next step. A separate local service continues while the window is closed. Reopening explicitly refreshes the job because WebKit sometimes still reported a hidden window.

A fictional zero-budget promotion goal ran through the packaged service and its web interface in Chromium with the existing Planetary connection to GPT-6.3-Astra. Two earlier attempts stopped at the Reviewer qualification gate after seven calls each. We had recorded insufficient diagnostics to establish the exact missing citation. We clarified that the check requires citing the claim as well as the conflicting evidence. The next fresh run passed the same grading rule. It used four fictional checks and four role requests, 2,075 input and 670 output tokens. The result included timed work, two audience-specific invitations and a next step. A service restart preserved the result and next step with no additional request. No invitations were sent. This was an included-only integration check, with no independent billing measurement. It was not a comparison of model quality.

The native WebKit test used Gemma on a disposable workspace. It checks hidden completion, saving an edited multiline agenda, reopening and reusing a detail in the next request. Early trials exposed an unnecessary clarification, stale window state and a stopped follow-up. Follow-up review now distinguishes the current request from previous work. The passing cold runs took 40.86 and 45.81 seconds, each with four local calls. The local receipt appeared within the one-second test limit. The actual Talker replies took 15.14 and 15.81 seconds including startup. The follow-up used the room name added by the synthetic owner after the original agenda was written. A separate test with scripted model decisions exercises both real local tools, revision and expiry of dependent work. That test cannot establish how often a model selects these tools correctly.

## Pi and DeepSeek Harness

[EXP-141](experiments/EXP-141.md) ran the shared dispatcher, direct responses and tool loops with local Gemma and the authorized ChatGPT subscription. A stopping rule saved calls on new cases without improving the pass count. Pi ran with DeepSeek goals and tools. At this benchmark baseline both frameworks remained outside the app.

## Shared agent harness review

The [comparative review](agent-harness-review.md) examines DeepSeek Harness, Pi, Deep Agents and other public implementations. On the unchanged Mac node at `60aec76`, Gemma suggested writing a post but supplied no copy until the prompt specified the deliverable in a separate fresh trial. Both trials used four calls. The report includes the exact fictional responses, reproduction steps and a proposed comparison. No runtime was added or changed.

## Mac provider parity

The ChatGPT button previously returned a single provider reply outside the personal node's dispatcher. The [Mac workspace](mac-app.md) now sends the same agent job for Local AI, ChatGPT and Custom. The provider selection sets the engines. [Decision 117](decisions/117-mac-node.md) records the updated authorization boundary.

The 71 Alpha 8 and recovery checks passed, plus five offline sovereignty checks. Scripted model outputs drove both providers through the same eight role inputs and two revisions. The initial comparison exposed an extra private target in the local fixture. Matching authorized inputs removed that difference without sharing the target. Chromium exercised a promotion request, correction, persistent context, arithmetic with no extra model calls and project isolation. Native WebKit exercised the local workspace. The packaged node completed local Resonance question, answer and withdrawal.

No live subscription inference was used for this change. The tests establish agent execution and disclosure boundaries. They do not measure real model quality, latency, willingness to delegate or value to a person. The shared agent remains bounded to short proposals and existing actions. It cannot independently search the web or send outreach.

## Persistent Mac project conversations

The [personal workspace](mac-app.md) now reopens the last project. Completed direct ChatGPT exchanges and all-local final exchanges are encrypted with the project. Choosing conversational ChatGPT use once replaces the 15-minute plan confirmation. Same-project history is bounded and scoped to the same model and registration. People can prepare a request for help. Plan can pin a reply and turn list items into tasks. The plus button imports private Markdown and plain text. [Decision 117](decisions/117-mac-node.md) records the current boundaries.

All 70 Alpha 8 and recovery checks passed, plus five offline sovereignty checks. Chromium exercised a provider double across node restart, reuse of two earlier exchanges, document import, a second project, deletion and revocation. An encrypted restore retained conversation content without its cloud route. The packaged node completed local Resonance question, answer and withdrawal.

Native WebKit exercised real local Gemma with a fictional workshop agenda and a follow-up after restart. The second answer included the room from the saved draft. The local receipt took under a second, while the Talker took 18.0 and 15.0 seconds including model startup. Total elapsed times were 44.1 and 81.5 seconds. The procedure used four and six calls. This remains a latency problem. No live subscription request, live internet research by the app, automatic outreach or human usability study was performed.

## Direct ChatGPT messages in the Mac composer

The personal workspace now shows the destination beside Send. The owner can inspect the exact text, send once or remember a plan settings check in that project for up to 15 minutes. Each Send still approves one message. Custom agent steps retain separate approval. Direct questions carry no prior exchanges.

The Alpha 8 suite passed 50 tests. Chromium sent three consecutive fictional messages to a provider double without a modal and returned to individual checks on request. The node rejected expired, reused, altered and wrong-project requests. Native WebKit passed the offline and restart checks. The packaged node completed local Resonance question, answer and withdrawal. Five offline sovereignty checks passed with zero inference calls. No live subscription request or human usability study was performed for this change.

## Custom assignments v2 · All four Mac roles

The [personal composer](mac-app.md#choose-a-model-for-each-role) accepts a separate authorized model for the Talker, Judge, Doer and Reviewer. No local weights are required. The [Mac node](decisions/117-mac-node.md) enforces every disclosure and retains all authority over permissions and network actions. An external Talker waits for approval. Concurrent quick questions still require a local Talker.

The Alpha 8 suite passed 49 tests. In a Chromium workspace without local models, four different simulated ChatGPT models each passed a fictional check and received one separately approved request for a draft. The outgoing texts matched their previews. A second request stopped for owner review after a peer suggestion. The node rejected a Judge response with a forged approval and discarded a pending request when assistance was switched off. A personal server double exercised category restrictions, public-only confirmation and revocation. These tests establish control flow. They cannot establish live model reliability or latency.

Native WebKit checked all four selectors and ran real local Gemma across window closure and restart. The packaged node completed local Resonance approval, question, answer and withdrawal. All five offline sovereignty checks passed with zero inference calls. No live subscription request was made.

## Choose models by conversation role on Mac

The [personal composer](mac-app.md) now offers Local AI, ChatGPT and Custom. Custom stores the four assignments alongside owner settings. Local conversation and routing can be combined with separately approved drafting and verification. [Decision 117](decisions/117-mac-node.md) describes the reduced context, disclosure boundaries and memory trade-off. This applies to project conversations. The existing advanced single-task checks remain separate.

In one local run Gemma 4 E4B handled conversation and routing and Qwen 3.5 4B drafted, reviewed and revised a 30-minute workshop agenda. The result reserved 10 minutes for introductions and split the rest equally. Six calls took 125.4 seconds with 2,129 input and 3,539 output tokens. This was slower than the earlier roughly 45-second all-Gemma example. The extra passes and model loading confound the difference. One example cannot establish a quality advantage.

All 47 Alpha 8 tests and five offline sovereignty checks passed. Native WebKit ran real Gemma in the background and resumed a saved draft after restart. A separate Chromium workflow paired real Gemma with a subscription double and verified a separate approval for each of the Doer and Reviewer, excluding the previous project. Other tests rejected cancelled, stale and replayed approvals and invalid assignments. No live subscription request was made for these changes. Real provider formatting, allowance use and latency for the hybrid loop remain unverified.

## Two choices for Mac replies · 22 December 2026

The [personal composer](mac-app.md) now offers **Local Gemma** and **ChatGPT subscription**. The node remembers the provider across projects and restarts. A checked model is selected within the chosen subscription. Cloud requests retain individual review. The lock leads to manual operation, account management and advanced controls. See [Decision 117](decisions/117-mac-node.md).

The 45 Alpha 8 tests passed. Browser checks used fictional data at desktop and narrow widths, preserved an unsent draft across switches, and verified the outgoing text. Service tests covered an empty catalog after restart, a missing model, account changes, a revoked review ticket and no automatic fallback. All five offline sovereignty checks passed. Native WebKit exercised actual local Gemma with the window closed. The new selector used a provider double. No additional subscription inference was requested.

## Earlier local replies and reviewed ChatGPT planning on Mac · 22 December 2026

The [Mac composer](mac-app.md) now distinguishes node acceptance, the actual Talker reply and reviewed completion. The native synthetic smoke check required a receipt in under one second. On a cold agenda turn Gemma needed 15.861 seconds of startup, returned its first reply at 17.774 seconds and completed the four calls at 46.128 seconds. A separate cold restart recovered the saved room in a new welcome at 43.990 seconds. Both completed with the window closed. Increasing model verification read sizes did not clearly reduce startup. In a separate same-thread measurement, an already loaded worker replied to a changed duration in 1.399 seconds and completed at 27.287 seconds. A quick question during the initial job returned in 2.623 seconds. These are individual observations on one Mac with different prompts.

An explicitly authorized fictional planning check used Planetary’s existing Mac registration. The first request failed without a usable diagnostic. The second returned HTTP 200 but hit the strict media type check. Both have unknown provider consumption. After requesting event-stream delivery and validating the bounded event stream directly, GPT-6.3 Astra passed the scheduling screen in 2.865 seconds with 152 input and 30 output tokens. No project data was supplied. This exercise used the real service adapter and a temporary planning-only test preference. The composer, disclosure preview and project answer flow were exercised with a provider double. This is one integration check outside the frozen qualification benchmark. It cannot establish general planning quality, live project reliability or provider billing.

The packaged node also passed question, answer and withdrawal over local Resonance. Offline sovereignty checks used zero inference. See [Decision 117](decisions/117-mac-node.md) for retention, resource limits and account separation.

## A personal Mac node that stays active · 22 December 2026

[Decision 117](decisions/117-mac-node.md) connects the Mac composer to the existing agent dispatcher and separates the fictional workspace. In the [native check](mac-app.md), closing the window during intake allowed the node to finish a 30-minute agenda in 44.476 seconds (four Gemma calls, 1,202 input and 941 output tokens). After adding “Bluebell” only to the reviewed draft and restarting, a second request for a welcome message named the right room. It took 45.081 seconds (four calls, 1,522 input and 961 output tokens). Both results appeared after reopening. The test removed the draft. Cold starts and repeated reviews remain slow. This single synthetic example establishes continuity, with no evidence of general reasoning quality or improvement through training.

The separately tested signed node exchanged an approved question and free-form answer with a second local role over real Resonance. Withdrawal cleared the answer. The tests used scripted interactions, local credentials, a loopback relay and no real outreach. The five offline sovereignty checks still passed. No remote service, login item or paid inference was enabled. Sensitive personal deployment and production communications remain unverified.

## One workspace with project conversations · 22 December 2026

The [Mac preview](mac-app.md) opens directly into a first objective or Today. Project conversations reuse the owner service, scoped records and existing authorization checks. Native WebKit tests cover sign-in handoff up to the browser boundary, cancellation, project creation, test mail and restart. The browser regression checks project isolation, forgetting and disclosure with a provider double. No new personal deployment or live inference is implied.

## A bounded clarification · 22 December 2026

[EXP-140](experiments/EXP-140.md) compares a single exchange with one authorized clarification. Two fictional owners used separate workspaces. A scripted technician offered two slots and a guest replying by test email left one feasible. No booking or automatic forwarding.

## Owner assistance · 22 December 2026

[Alpha 8](alpha-8.md) adds optional provider setup to the existing owner experience. The fictional owner kept a task and recorded the outcome after losing access to a simulated provider. [EXP-139](experiments/EXP-139.md) also recorded two unsuccessful local planning checks out of three. An approved live connection and human usability remain open.

## Hardware recovery · 22 December 2026

[EXP-138](experiments/EXP-138.md) restored a Mac project in a separate clean Linux container after deleting its source. The Mac used real Secure Enclave protection for the writer. A second owner-controlled [recovery station](decisions/115-hardware-recovery.md) rejected rolled-back records using an emulated TPM. Interrupted writes resolved after restart. The station must survive and stay reachable. Physical TPM validation and cross-device deployment remain open. No model ran and Resonance stayed unchanged.

## Recovery continuity · 22 December 2026

[EXP-137](experiments/EXP-137.md) kept each backup usable across seven ordinary saves. The owner can choose a fixed snapshot or include task updates for existing open projects. The [restore review](alpha-7.md#back-up-or-restore) warns about work left behind. A replay of the recovery folder and protected workspace failed after revocation. A current original repaired missing and older folder records. [Decision 114](decisions/114-recovery-continuity.md) requires a second local record that must remain current. Simultaneous rollback of both records is outside the evidence.

## Owner recovery · 22 December 2026

[EXP-136](experiments/EXP-136.md) tested the new [backup and recovery controls](alpha-7.md#back-up-or-restore). A scripted owner downloaded, revoked and replaced a backup, moved to a clean node and resumed after restart. Older files failed after correction, withdrawal, forgetting and erasure. The three-node test now uses the same store. No model ran. [Decision 113](decisions/113-owner-recovery.md) records the current-folder dependency, the one-way move and the cost of invalidating a backup after every saved workspace change.

## Sovereignty acceptance · 22 December 2026

[EXP-135](experiments/EXP-135.md) passed all five [Decision 112](decisions/112-sovereign-core.md) steps locally with inference disabled. Three isolated nodes restarted. A guest’s test email raised confirmed workshop coverage from 14 to 18 places. A revoked result had no effect. Owners can now pause and resume a verification step without extending the original seven days. The synthetic handover restored only permitted state and required a fresh grant for the replacement fixture. Owner-facing recovery and stale backup handling remain open.

## Owner control without inference · 22 December 2026

[Decision 112](decisions/112-sovereign-core.md) makes the [mission commitment](../MISSION.md#personal-intelligence-belongs-to-people) testable. The combined outage, manual collaboration and recovery test remains pending. Model quality is a separate question. This documentation change enables no new provider or permission.

## Alpha 7 · Preserve quality at the edge · 22 December 2026

[EXP-134](experiments/EXP-134.md) failed the [prospective screen](alpha-7-edge.md). The all-local network produced four usable results against six for the frontier network and two for a fresh local writer. It reached all required contacts but two asked for clarification without providing essential evidence. Test bounded partial answers before changing any route.

## Alpha 7 · Use different models for different jobs · 21 December 2026

[EXP-133](experiments/EXP-133.md) used Luna for questions and contributions, Terra for decisions and drafting, and Astra for checking evidence. Both reviewers accepted 6/6 network drafts. Frozen checks passed 3/6. The network reached three people beyond the required set and changed language once. One independent comparison was interrupted. Improve the stopping decision before expanding the study.

## Alpha 7 · Reasoning by responsibility · 21 December 2026

[EXP-132](experiments/EXP-132.md) compared twelve settings on sixteen new fictional tasks. Terra low, Terra high and Astra high passed all sixteen. Both reviewers accepted four of four Luna max drafts and one of four Luna low drafts. No local setting produced a complete draft in four attempts. The lookup key was ambiguous on one item and two reference requests were interrupted. [Compare the results offline](alpha-7.md#try-it-in-your-project). Keep owner choices intact and replicate with harder evidence before changing any route.

## Alpha 7 · What a stronger model changed · 21 December 2026

[EXP-131](experiments/EXP-131.md) repeated the six jobs with Gemma quick and Astra high. With the same acquired evidence, both blinded reviewers judged five of six Astra drafts usable against two of six for Gemma. Both networks obtained seven of eight sources, missing different facts. A single Astra reader given its network’s documents tied the full Astra workflow. No automatic provider change or evidence of learning. Test a bounded clarification when a useful contact asks for more information.

## Alpha 7 · Check the finished work · 21 December 2026

Owners can [request a separate check](alpha-7.md#try-it-in-your-project) of a private draft and compare the advice with the original. In [EXP-130](experiments/EXP-130.md), a blinded development agent judged four of six drafts usable after quick review, up from two. Both review modes retained a wrong quantity. The same three jobs passed with relevant and unrelated personal histories at matched input lengths. A discovery change avoided three requests but still missed a cost. Keep review optional and test independent recomputation before trusting advice about quantities or commitments.

## Alpha 7 · Reasoning together · 21 December 2026

[The workspace](alpha-7.md) can generate a private local draft with a selected record. The [native rehearsal](alpha-7-mobile.md) remains disconnected from physical phones. A separate [bounded collaboration study](experiments/EXP-129.md) used local inference for asking, replying and drafting. Three nodes produced a workable lamp plan. A guest supplied material entry and privacy conditions. The European brief was unsuitable for use despite successful replacement of a withdrawing party. Private history helped on a four-job sample, relationship context showed negative transfer and the proposed method was retired. Keep automated outreach disabled. The next comparison needs time- and length-matched irrelevant history, independent grading of commitments and an evidence-equivalent reader.


## Alpha 6 · One running service

[Decision 110](decisions/110-project-sessions.md) connects a [saved objective](alpha-6.md#one-running-service) to one temporary session at a time. An authenticated companion wrote a task into the persistent owner store. A guest used loopback SMTP and a contributor answered over local Resonance. After withdrawal and restart only the owner's work remained. The [full workshop](alpha-6-network.md#from-a-saved-objective) also changed course on a guest proposal and delivered a receipt. Each participant uses independent controls. No result or permission travels back into the owner vault automatically.

Review found three problems with the initial integration. A private goal could enter the temporary organizer notebook, a stale withdrawal could end a replacement exchange and an expired contributor listener remained open. Checks now cover private and solo projects, stale workspace actions and portal retirement. The workshop supervisor also cleans up on desktop process failure. The first parallel regression ran into a test port collision at 15880. The personal-agent test now uses a separate range. One browser preview cannot establish iPhone readiness or human benefit. [EXP-128](experiments/EXP-128.md) remains research evidence. Keep relationship advice inspectable and automatic routing off.

## Alpha 6 · Network and companion

[Two local nodes and a guest](alpha-6-network.md) revised a workshop recommendation and stopped a second release after withdrawal. The email checklist matched the first result. The shared checklist method saved no recipient examples. The [owner launcher](alpha-6.md) can resume saved work with a temporary peer session. The [private companion](alpha-6-mobile.md) supports a limited decision on loopback. Independent review caught stale approvals on hide and a rejected edit that persisted. Regression tests cover both corrections. Physical iPhone enrollment remains disabled.

## Alpha 6 · Owner experience

[The first week](alpha-6.md) uses the existing workspace with a separate runtime. A browser rehearsal continued a conversation, requested permission for a role observation, restarted, reordered a second project and reversed the change. The two replies were test doubles. A late withdrawal after contribution expiry now clears longer-lived evidence. Human usefulness remains open.

## Alpha 5 · Returning to open work

[Project switcher v1](decisions/108-resume.md) adds a short reason beside each other open objective. A 375 × 812 Chromium rehearsal resumed the project with a time-limited note after an application restart in one selection, with no increase in recorded calls. Local cases covered corrections, closure, a replacement after a refusal, withdrawal and expiry. The fictional week retained all eleven checks with zero calls. The ranking is a design choice. Real owner priorities and effort remain unmeasured.

## Alpha 5 · Condition checks · 21 December 2026

[Decision 107](decisions/107-conditions.md) adds an optional one-call local check in four owner flows. The shared map now covers 28 tasks, 20 measured, 18 with an Astra reference. [EXP-127](experiments/EXP-127.md) tested 24 new contrast pairs in 288 calls. Thinking Gemma and Astra each passed 20 pairs with separate judgments. Four gains and four losses canceled out. Astra alone passed every collaborator pair. After removing four disputed pairs in a separate analysis, Astra passed 19/20 and thinking Gemma 16/20. The fixed role policy lost to random allocation with the same number of reference calls. Six simulated consultations fixed one verdict and missed a confident false match. Retain owner control. A live mobile-width check found the missing condition in one local Gemma call taking 22.54 seconds.

## Alpha 5 · Task-specific advice · 21 December 2026

[Decision 106](decisions/106-preflight.md) brings temporary, reversible warnings to four owner checks. The task map now has 24 entries, 16 measured and 14 with an Astra reference. [EXP-126](experiments/EXP-126.md) compared 96 new fictional jobs per profile. Astra high passed 96, thinking Gemma 78, quick Gemma 63 and the usual assignment 72. Thinking improved memory but introduced a false collaborator match. A replay with delayed feedback would send 55 jobs back to the owner, including 39 the usual models would handle correctly. Both automatic policies failed. Keep settings owner-controlled. The next question is whether checking each material restriction reduces false positives at a tolerable cost in owner effort.

## Alpha 5 · Reader qualification · 21 December 2026

[Memory Evolver v3](decisions/105-reader-qualification.md) offers a supervised trial in one project. The task map now includes 20 jobs, 12 measured and 10 with matched Astra references. [EXP-125](experiments/EXP-125.md) found 17/20 strict successes for the chronological replay against 16/20 for thinking Gemma and 20/20 for Astra. The extra point came from clarification format. Only 268 of 10,000 reordered replays passed the screen. Keep the saved reader and measure future changes across owners and feedback delays.

## Alpha 5 · Task requirements · 21 December 2026

[Decision 104](decisions/104-task-requirements.md) maps 18 responsibilities. Ten have a measured comparison from existing archives, eight include Astra. [The owner guide](alpha-5.md#compare-task-requirements) shows results for saved settings. The Memory Evolver uses one-source evidence to suggest what to check during topic trials. Gemma quick passed all eight one-source questions but only five of sixteen two-source questions. Extra thinking changed those results to five and thirteen. This is a retrospective analysis. No automatic model selection or general minimum was established.

## Alpha 5 · Memory verification · 21 December 2026

[Decision 103](decisions/103-memory-verification.md) adds an experimental local second reading for one approved lookup. [EXP-124](experiments/EXP-124.md) compares 32 Gemma and 32 Astra calls on identical synthetic evidence. Gemma fell from 12/16 to 8/16 when exact agreement was required. Astra stayed at 16/16. Neither released an answer on the four insufficient cases. The additional Gemma check lost four valid answers and kept one mismatch against the key. Retain the single reading by default. Compare future synthetic reader changes with Astra and separate unsafe claims from formatting errors.

## Alpha 5 · Memory capture · 21 December 2026

[Decision 102](decisions/102-memory-capture.md) lets the owner [separate the heading from the passage](alpha-5.md#keep-the-heading-with-a-project-fact). [EXP-123](experiments/EXP-123.md) scored 5/12 with approved topics and 5/12 with additional headings. Sole correct citations on the ten questions with reference answers improved from 6 to 10. Correct clarification fell from 1/2 to 0/2. Keep the extra context optional. Prioritize recognizing missing and disputed evidence before encouraging wider use.

## Alpha 5 · Memory context · 21 December 2026

[Decision 101](decisions/101-memory-context.md) lets owners [inspect omitted matches and test topics](alpha-5.md#test-topic-hints). The actual local trial withdrew on its second check. On ten separate questions, [EXP-122](experiments/EXP-122.md) scored 1/10 with passages alone, 7/10 with all displayed topics and 5/10 with the frozen candidate. Every arm contained the intended source on seven of eight answerable questions. The useful change here was how context was presented. Personalized selection has yet to beat the simpler method. Leave both topic sharing and learning optional.

## Alpha 5 · Memory Evolver · 21 December 2026

[Decision 100](decisions/100-memory-evolution.md) integrates Gemma medium for memory generation and retrieval with manual alternatives. [EXP-121](experiments/EXP-121.md) measures one approved trial. The desired source ranked first on 9/12 scripted questions after learning, up from 5/12. On independent crowded questions first rank fell from 2/5 to 1/5. Both orders scored 3/5 actual Gemma answers without source labels and 5/5 with one-time label approval. Keep the Evolver experimental. Verify broader usefulness under changed conditions before recommending adoption. [Local instructions](alpha-5.md#look-up-a-fact-in-memory).

## Alpha 5 · Model comparison · 21 December 2026

[EXP-120](experiments/EXP-120.md) separates writing from reasoning over identical owner-corrected records. Astra at high effort scored 24/24 original and 12/12 fresh strict answers against Gemma without thinking at 14/24 and 8/12. Nine of fourteen gains recovered complete citations for an already correct phrase. On the same CPU, 256 extra thinking tokens raised Gemma to 17/24 and 12/12 but regressed three previously correct single-source answers. Extra thinking reduced missed refusals from six to one on the six fresh refusals. Keep the owner in control of status and processing location. No new product provider or automatic route.

## Alpha 5 · Memory writer · 21 December 2026

[EXP-119](experiments/EXP-119.md) compares 48 statements and 24 questions with Gemma held fixed. Full automatic extraction tied verbatim replay at 12/24 strict answers, perfect synthetic correction reached 14. The writer labelled all three refusals as positive reports. [Remember a statement](alpha-5.md#remember-a-statement) now withholds the model classification and requires owner choice before allowing project use. Next isolate two-source citation failures and absent evidence. Keep the application synthetic.

## Alpha 5 · 21 December 2026

[Memory assessment](alpha-5-memory.md) and [117-experiment ledger](alpha-5-history.md). [EXP-118](experiments/EXP-118.md) found 10/30 complete masked replies with focused broader evidence against 7/30 before. Both produced five wrong replies, including an erroneous attribution of approval in the new arm. Keep scope explicit and selection optional. The reviewer missed seven flawed or incomplete replies. Separate suitability review avoided all unsuitable offers in this small bank and missed four suitable ones. No automatic decision or outreach. Next isolate recognition of the subject and object of a claim at write time and reading time.

## Alpha 5 · 20 December 2026

[Personal continuity](alpha-5.md) carries the same fictional goal across seven days and three vault reopenings. The [year](alpha-5-year.md) matched equal-document replay on required facts and improved first contacts from 2/8 to 5/8. Three requests still missed. [Follow-up scoring](alpha-5-focus.md) reversed the relative ranking of narrow and broad context under masked review. [EXP-117](experiments/EXP-117.md) keeps the first failures, corrected replays, compute costs and the ten release questions. Stay synthetic. Prioritize an independently graded role, prerequisite and cost check with a manual baseline.

## Direction · 20 December 2026

[Alpha 4 dependency review and verification learning](decisions/096-dependency-learning.md) separate delivery from available contacts. In [EXP-116](experiments/EXP-116.md) revised Gemma identified all 36 clear dependencies or solo cases but guessed on three of six ambiguous requests. An explicit conditional preference tied the adaptive reminder order. One owner-derived check transferred to four unfamiliar objectives with no further inference. A mobile owner and contributor tested a temporary task assessment alongside a separate email offer. Private example v1 passed 8/12 versus 3/12 for plan generation under two masked development graders. A subtraction error prompted a narrow hold. No human productivity claim.

[Reviewed contribution v1 and Objective grounding v1](decisions/095-reviewed-contributions.md) bring an optional two-browser exchange and a local numerical check into Alpha 4. In [EXP-115](experiments/EXP-115.md) a live Resonance answer changed a private assessment, then disappeared on withdrawal. The independent email offer remained. Three incorrect model rankings were held without increasing usable answers. Learning tied both saved preferences at 6/12. Directory overlap is an unreliable indicator of dependence on another person. The two synthetic sessions share a trusted host.

[Alpha 4 · Objective workspace v1](alpha-4.md) integrates a natural-language entry point, optional offline Gemma, source checks, working briefs, contributor recovery and [Harness Evolution v19](decisions/094-objective-workspace.md). [EXP-114](experiments/EXP-114.md) transferred a reminder order from prior projects to energy planning. Owner commands fell from 14 to 11 in one scripted task. Evidence coverage matched the deterministic control. The prior model path remains incomparable. Next test a simpler preference, verify model claims and connect independently controlled contributors. [Local Resonance transfer](alpha-4-sharing.md) is verified separately.

[Harness Evolution v18](decisions/093-personal-advice.md) brings private feedback, rule generation, later testing, approval and rollback into [calculator advice](alpha-3.md#teach-planetary-when-to-ask). [EXP-113](experiments/EXP-113.md) used 14 local Gemma calls across seven requests. The change survived restart and a conflicting rating restored usual advice. A separate fixed-suggestion probe scored 4/6 against 3/6 with one loss. The model never reads feedback. Revisions use local rules and saved Astra signals. Build, 31 focused tests, 12 browser/server tests and 502 platform checks passed. Eight historical reports validated. Prior model outcomes remain incomparable. Next compare the effort and reliability of learning with an explicit standing preference.

[Calculator advice and private comparison](decisions/092-private-tool-advice.md) connect the EXP-111 fit check and proposed opening procedure to the [standalone owner workflow](alpha-3.md#optional-local-advice). One opt-in per request. No automatic application or remote fallback. [EXP-112](experiments/EXP-112.md) reproduced 48/48 recorded opening decisions. Live checks of one repeated request used two calls and 13–17 seconds including startup. Build, 25 focused tests, ten browser tests and 496 platform checks passed. Eight historical reports validated. The previous model comparison remains incomparable. Measure the effort of reviewing a suggestion against choosing directly.

[Harness Evolution v17](decisions/091-clarification-procedures.md) tests executable clarification rules with a fixed local Judge. In [EXP-111](experiments/EXP-111.md) the first procedure failed to ask about missing facts. On a fresh second bank direct Gemma scored 24/48, an extra model check 34/48 and the revision 36/48. Four gains, two losses and a mistaken continuation after a correction rule out adoption. The [owner guide](alpha-3.md#everyday-calculations) now explains a mismatch separately from uncertainty. Build, 22 focused tests, eight browser tests and 493 platform checks passed. Eight historical reports validated. The earlier model baseline remains incomparable. Next measure recovery from a wrong assumption and the cost of asking extra questions.

[Harness Evolution v16](decisions/090-tool-routing.md) adds an optional guide to [Everyday calculations](alpha-3.md#everyday-calculations). The person chooses the result and confirms an assumption before entering numbers. In [EXP-110](experiments/EXP-110.md) the proposed instruction scored 45/72 against 46/72 for direct Gemma. Even strict agreement with rules led to four wrong suggestions. Automatic selection remains off. The build, eight browser tests and 486 platform checks passed. Eight historical reports validated. The older model comparison remains incomparable after the model path change. Next compare the guide with the direct picker on unfamiliar requests and measure unnecessary steps.

[Harness Evolution v15](decisions/089-discover-calculations.md) adds [six local calculators](alpha-3.md#everyday-calculations) from mixed synthetic experience. In [EXP-109](experiments/EXP-109.md), Astra recognized eight missing operations. The combined local control matched the first six and failed on the two confirmation groups. After grouping, local search and generated expressions tied at 1,024/1,024. Quick Gemma routed 17/36 correctly. Keep selection explicit and test prospective routing on independent requests. Discovery remains a synthetic research workflow. Platform checks passed 483/483 with eight historical reports validated. The earlier model baseline remains incomparable.

[Harness Evolution v10–v14](decisions/088-owner-tools.md) now supports [private workshop calculations](alpha-3.md#plan-a-workshop), inspection of Astra-generated formulas, a temporary local routine, reversible maintenance and exchange by file. An independent offline Resonance transfer passed in the test harness. [EXP-108](experiments/EXP-108.md) found the lowest overhead with the built-in calculator. Both selectors got 16/16, including 15 cases distinct from screening. A deliberately flawed formula passed all 64 screening tests and failed during use. Keep the per-call check and automatic quarantine. All 478 platform checks passed with eight earlier reports validated. The historical model comparison remains incomparable. Next require measurable value over a simple algorithm before expanding this language or allowing automated adoption.

[Evolver v2](decisions/087-target-specific-evolution.md) assigns Astra high to design separate changes for Gemma routing and Astra planning. [EXP-107](experiments/EXP-107.md) improved routing from 12/16 to 13/16 but missed a permission boundary. Planning stayed at 8/8 and took longer. Both original procedures remain. Prioritize robust detection of action requests, withdrawals and draft-only requests before adoption.

[EXP-106](experiments/EXP-106.md) separates the inventor and executor of a procedure. Direct Gemma scored 36/48. Astra's drafts gave Gemma 41 and 37, each with new risks. Direct Astra and its own drafts scored 48. Both Gemma drafts reduced Astra to 36 by suppressing every necessary clarification. Keep the existing defaults. Test a new method against its intended executor and protect clarification before any adoption.

[Evolver v1](decisions/086-semantic-evolver.md) invents, tests and revises instructions in a bounded synthetic research cycle. In [EXP-105](experiments/EXP-105.md), the two selected procedures scored 88/112 versus 90 for direct Gemma and 90 for a short hint. Five new risky errors blocked adoption. Alpha 3 includes a private practice exercise. Next test an explicit comparison of changed obligations against side-by-side manual review before considering generated tools.

[Harness Evolution v8](decisions/085-joint-preparation.md) adds [joint preparation](alpha-3.md#prepare-a-joint-choice) from three ordinary lists, plus one-time reuse without learning. In [EXP-104](experiments/EXP-104.md), repeated clauses fell from 512 to 56 across 96 synthetic projects. All 512 status judgments remained. Six harder cases would have produced incorrect shortlists without owner intervention. V7 stays unchanged after two shorter trials failed. Next measure how often people catch omitted conditions and whether reusable lists actually reduce effort.

[Harness Evolution v7](decisions/084-prospective-reviews.md) adds an optional [randomized comparison](alpha-3.md#compare-orders-as-i-work) with a frozen proposal and two independent requirements for adoption. In [EXP-103](experiments/EXP-103.md), 20/192 new stable profiles qualified versus zero with v6. Follow-up gained 98 early resolutions. Over the whole sequence, 58 profiles spent more answers. Changing the schedule reduced adoption to 14. Keep this optional and investigate lower exposure to experimental orders.

[Harness Evolution v6](decisions/083-procedure-evolution.md) adds an optional [private procedure trial](alpha-3.md#test-a-new-private-procedure) with two bounded versions and automatic withdrawal. [EXP-102](experiments/EXP-102.md) found 331/384 early resolutions versus 145 with original order after complete synthetic teaching. Ordinary answers qualified zero of 96 profiles. The blind language check regressed before fallback. Keep ordinary order as the default. Next investigate prospective comparisons using only observed private outcomes.

[Harness Evolution v5](decisions/082-verified-checks.md) scores private check resolution automatically with a separate grant. [EXP-101](experiments/EXP-101.md) matched the fully reported sequence on 512 previous and 1,024 new cases. First then last resolved 701 new cases versus 581 for the learner. Keep the original default.

[Harness Evolution v4](decisions/081-outcome-learning.md) uses explicit private results. [EXP-100](experiments/EXP-100.md) found 52 more resolutions in 512 mixed cases with automatic question ordering, including 46 lost successes. The 24 answers saved required 512 outcome reports. Human benefit remains open.

[Harness Evolution v3](decisions/080-project-guidance.md) adds four independently reversible project preferences. [EXP-099](experiments/EXP-099.md) matched 393/512 later choices versus 237 for defaults and 450 for recent choices grouped by deadline. Reversing question order saved no answers overall. Keep the trials optional.

[Harness Evolution v2](decisions/079-automatic-wording.md) runs bounded private trials automatically after opt-in. [EXP-098](experiments/EXP-098.md) found 28 correct drafts, four wrong and 16 blank after retrial on 48 later updates. Reusing the latest correction gave 43 correct and five wrong. Keep the feature optional until the relative burden is measured.

[Evidence review v1](decisions/078-evidence-review.md) separates private requirements and asks one question that can change a decision. [EXP-097](experiments/EXP-097.md) matched the sorted checklist on 88 synthetic cases. The narrower grammar still needed rewrites on 13 of 24 separate updates. No human performance advantage is established.

[Quote check v1](decisions/077-quote-check.md) enforces itemized fees and minimum reach. [EXP-096](experiments/EXP-096.md) reduced incorrect choices from five to one by moving calculations out of the model. The closed vocabulary checklist beat both inference routes. Misread staffing evidence and the cost of checking it with people remain open.

[Coordination effort v1](decisions/076-coordination-effort.md) separates measured software latency, offline decision replay and observed work. [EXP-095](experiments/EXP-095.md) found the simulated host unreliable. No human effort or productivity advantage has been measured.

[Outcome memory v1](decisions/075-outcome-memory.md) adds an optional next-day return. [EXP-094](experiments/EXP-094.md) tests three independent approvals, refusal, restart and deletion in the same project. Scripted mail took less machine time. The owner can delete a copy. Remote recall after saving is unavailable.

[Decision 060](decisions/060-peoples-network.md) prioritizes verified cooperation and participant effort. [Shared goal review v1](shared-goal.md) addresses the separate email and team objectives in [EXP-068](experiments/EXP-068.md). [EXP-078](experiments/EXP-078.md) compares a one-host rehearsal with ordinary test email. The venue changes the decision. Email remains the simpler control. Validate the effort of each person before any broader pilot. Alpha 1 and earlier results remain available.

## Current milestone · 19 December 2026

[Connected brief v1](decisions/074-connected-brief.md) brings one shared decision back to the original project for a limited time. [EXP-093](experiments/EXP-093.md) compares a local Resonance and SMTP rehearsal with scripted email. It checks private state after withdrawal and restart. Whether the added controls justify the extra work for people remains unknown.

[Alpha 3](alpha-3.md) adds a synthetic single-owner path. The [audit](inference-audit.md) covers the baseline through EXP-089. [EXP-090](experiments/EXP-090.md) finds no decision advantage over a complete checklist. Remembering the reserve saves eight scripted entries. [EXP-091](experiments/EXP-091.md) shortens two Alpha 2 runs under normal relay limits. [EXP-092](experiments/EXP-092.md) preserves a simpler method's win. The original preview used a simulated contact.

[Alpha 2](alpha-2.md) is available as a local preview alongside Alpha 1. [EXP-089](experiments/EXP-089.md) delivered two different decisions with ordinary email as the deciding contribution, and exercised offline planning separately. Email alone reached the same results faster. [Decision 072](decisions/072-alpha-two.md) records the release boundary. Test human effort and comprehension before expanding the preview.

[Harness Evolution v1](decisions/071-harness-evolution.md) lets a person [test a private note order](local-network.md#try-a-different-order-for-related-notes), inspect paired results, approve a change or restore the original. [EXP-088](experiments/EXP-088.md) ran 200 offline Gemma decisions. With enriched notes, the learned method scored 19/24 versus 20 for fixed overlap. With mixed note categories, personalized ordering scored 13/16 versus 11 for the strongest fixed rule. Both tests required frequent simulated ratings. Keep it optional and session-only. No human effort or collaboration benefit has been established.

[Decision 070](decisions/070-workshop-community.md) selects local workshop organizers, volunteers and venue hosts. [EXP-087](experiments/EXP-087.md) rehearses the [first community trial](shared-goal.md#first-community-trial) in both orders. No participants have been contacted. The next evidence must come from consenting people.

[EXP-086](experiments/EXP-086.md) tests [returning a result to the email participant](shared-goal.md#return-the-recommendation-by-email) with independent approval by all three people. The next product gate is the supervised comparison with ordinary coordination. Measure each person’s effort before adding more steps.

[EXP-085](experiments/EXP-085.md) tests [renewed use of a private requirement](shared-goal.md#remember-a-requirement-between-goals) on two independent personal nodes with different goals.

[EXP-084](experiments/EXP-084.md) replays the audio failure with a [private feasibility check](shared-goal.md#check-a-requirement-privately). The test mail client stops a conflicting draft when Sam supplies the observation. Plain email relies on honest self-reporting. Both workflows still need testing with independent participants.

[EXP-083](experiments/EXP-083.md) exercises [one revision](shared-goal.md#negotiate-one-alternative) from either a peer or an ordinary email participant. Both scripted workflows delivered two revised recommendations and stopped twice. Ordinary email was faster. A rehearsal exposed how consent can pass even when a suggestion conflicts with a private requirement. Test comprehension and effort with people before expanding negotiation.

[EXP-082](experiments/EXP-082.md) exercises the [same proposal workflow](shared-goal.md#propose-alternatives-across-domains) for an online project, an offline gathering, a fictional purchase and a nonbinding recommendation. Each owner enters or reviews named options in the browser. The third person replies by ordinary test email. The scope ends at an agreed recommendation.

[EXP-081](experiments/EXP-081.md) tests [learning across two goals](shared-goal.md#carry-lessons-into-a-different-task). The organizer can correct a spending limit, review a prior role by renewed mutual agreement and restore an earlier method. The known-pair comparison cannot establish a discovery or human benefit.

[EXP-080](experiments/EXP-080.md) exercises [Workshop routing v1](shared-goal.md#rehearse-routing-across-live-contributors). Three live contributor processes can offer help for a limited time. The organizer can choose again after an explicit refusal. The newcomer is pre-enrolled. The original paired usability session remains separate and pending.

[EXP-079](experiments/EXP-079.md) prepares [two supervised rounds](shared-goal.md#run-the-paired-session) in either order. Scripted checks exercised a directory, two independently controlled owner processes, ordinary test mail and the email-only comparison. Human observations are still pending.

[EXP-077](experiments/EXP-077.md) repeated the eight open-ended designs with local Gemma at high effort. None of the three workflows delivered a fully usable design. Eight of 24 attempts were missing and 16 incomplete designs reached review. A separate map reproduction hit the 960-token cap. At 1,280, the answer finished but still violated a route constraint. [Replay](../benchmarks/README.md#open-ended-local-gemma-replication).

[EXP-076](experiments/EXP-076.md) repeated the twelve community cases with [offline Gemma 4 E4B](decisions/061-gemma.md). The network scored 11/12 versus Qwen’s 6/12, and direct Gemma scored 9/12. Both Gemma arms solved eight feasible requests. The network correctly rejected two more infeasible requests at 4.24 times the direct token use. The application now uses Gemma. Earlier Qwen grants and overnight schedules cannot authorize the new engine. [Setup](local-network.md#local-gemma-setup) · [Replay](../benchmarks/README.md#live-community-pilot).

[EXP-075](experiments/EXP-075.md) used 108 live local Qwen calls, 24 logical assistant workspaces and 120 authenticated application messages. All teams formed. Direct Qwen scored 5/12 and the network 6/12 at 4.28 times the token use. Intersecting the approved option sets scored 8/12. Three failures persisted in the evidence and three correct intersections were lost during synthesis. Test consistency and specialist verification on new tasks before rollout. [Replay](../benchmarks/README.md#live-community-pilot).

[EXP-074](experiments/EXP-074.md) traced most additional declines to more people reaching a decision. Private offer checks, saving the last daily invitation and single-role clarification together gained 2,147 completions across twelve fresh districts. With fewer clarifications, mismatches rose. [Draft holds and reminders](alpha.md#manage-availability) are optional. The time cost to real owners remains unmeasured.

[EXP-073](experiments/EXP-073.md) adds [contributor controls](alpha.md#manage-availability) and optional retry guidance. With scripted uptake on twelve new districts, the combination gained 961 completions and avoided 13,655 busy attempts. Ordinary declines rose by 1,897. Retry filtering alone lost 753 completions. Two local browser scenarios verified controls and advice. Voluntary uptake and actual owner effort remain open.

[EXP-072](experiments/EXP-072.md) adds an [optional backup profile](alpha.md#replace-one-missing-contributor). A separately approved fourth contact raised three-role completion from 5.23% to 7.91% on twelve fresh simulated districts with 0.92% more total attempts. The original profile remains unchanged. Real approval rates and the cost to other residents require further validation.

[EXP-071](experiments/EXP-071.md) retains the EXP-070 coverage warning. Score filtering, wider rotation and a combined feasibility check missed the improvement rule in sequence. The strongest aggregate candidate reduced three-person completion on fresh populations. No contact or permission changes.

[EXP-070](experiments/EXP-070.md) adds an optional missing-skill warning and pre-contact withdrawal of one search without resetting the goal or deadline. Waiting for all essential roles in the EXP-069 replay saved 13,752 contact attempts and gained 292 completions net. Three-person completion remains below 5%. Automatic clarification and broader contact allowances remain off.

[EXP-069](experiments/EXP-069.md) tested Alpha 1 locally and modeled twelve synthetic neighborhoods over three weeks. In six follow-up populations, voluntary listing pauses increased timely completions from 10,958 to 11,794 of 35,280 while reducing contact attempts by 1,552. Accepted contacts with the wrong skill rose by 571. Test relevance before rollout. The idealized category directory still leads. [Replay](../benchmarks/README.md#community-simulation).

[Planetary Alpha 1](alpha.md) now connects the coordinator’s private assistant, team discovery, individual review, consented group synthesis, a separate test mailbox and a private goal assessment. [EXP-068](experiments/EXP-068.md) passed local browser scenarios for a declined request, paper stock and dye selection. Withdrawal invalidated drafts and assessments. The [evidence map](alpha.md#how-the-experiments-inform-this-release) assigns all 67 earlier studies a product or research role. Use synthetic data only. Real owner effort, unfamiliar contacts and verified field outcomes remain unmeasured.

[EXP-067](experiments/EXP-067.md) reproduced the EXP-066 control and tested [Memory revision v1](decisions/055-memory-revision.md). On four new histories strict answers fell from 26/40 to 21/40. Unsupported or miscited answers fell from eight to one while unnecessary questions rose from six to fifteen. Medium thinking produced 23/32 exact records versus 26/32 in fast mode. Retain owner-confirmed correction and isolate attribution on unchanged evidence next. [Replay](../benchmarks/README.md#memory-revision-evaluation).

[EXP-066](experiments/EXP-066.md) tested six natural-language owner histories with local Qwen. Exact answers with source IDs scored 30/60 from original messages, 36/60 with automatic extraction, 47/60 with reviewed claims and 50/60 with supplied sources. Removing the citation requirement reversed the first comparison. Preserve explicit dispute status and test source attribution before adoption. [Replay the study](../benchmarks/README.md#conversation-memory-evaluation-v1).

[EXP-065](experiments/EXP-065.md) introduced [Personal memory evaluation v1](decisions/053-personal-memory-evaluation.md). Combined search with one-hop links scored 55/66 against 49/66 for two-clock BM25. It missed all six missing-evidence cases. Keep owner confirmation and test abstention before integrating retrieval into answers. [Repeat the comparison](../benchmarks/README.md#personal-memory-evaluation-v1).

[EXP-064](experiments/EXP-064.md) surfaced the intended lesson set on 31/40 fresh save attempts versus 16/40 with separate saves. Six conflicts or ambiguities were missed and three independent saves interrupted. [Owner review](decisions/052-lesson-review.md) is available in **Keep a lesson**. Explicit correction remains available for missed changes. [Replay](../benchmarks/README.md#lesson-review).

[EXP-063](experiments/EXP-063.md) blocked all six obsolete selections after [owner-confirmed correction](decisions/051-lesson-lifecycle.md). All six replacements stayed usable. Browser checks rejected a copied draft after deletion and allowed a fresh manual reply. Separate saves remain independent. [Repeat the checks](../benchmarks/README.md#lesson-lifecycle).

[EXP-062](experiments/EXP-062.md) scored 24/24 with current owner terms or an explicit indication that a rule was missing. Before explicit correction, the owner could still select an older unexpired lesson. Omitting the correction caused six violations on six matched decisions. [Replay both conditions](../benchmarks/README.md#conflicting-owner-lessons).

[EXP-061](experiments/EXP-061.md) found conditional transfer of explicit owner corrections. Learning scored 11/15 against 4/15 without lessons and 12/15 with direct Astra given the relevant rule. On ten cases parseable across all workflows the scores were 10, 4 and 10. Five additional awards exposed a formatting penalty. [Replay both scorecards](../benchmarks/README.md#conditional-lesson-transfer).

[EXP-060](experiments/EXP-060.md) found no learning advantage in open-ended design. The two networks each returned six usable designs across eight attempts, direct Astra five. All three scored 23/24 on the six common completions. A shared failure ended the continuous sequence after seven tasks. The eighth was a fresh start. [Replay the scorecard](../benchmarks/README.md#open-ended-astra-pilot).

[Guardian v1](decisions/050-sovereign-reasoning.md) keeps participant authority on the node. [EXP-059](experiments/EXP-059.md) measured 4/8 supported outcomes without learning and 7/8 with it under one frontier model. Direct and independent references achieved 8/8. With external inference disconnected all local network exchanges completed. Local Qwen solved zero of six feasible tasks. [Replay the first benchmark](../benchmarks/README.md#sovereign-reasoning-v1).

[Research report](research-report.md) and [evidence record](research-evidence.md) cover the collective learning hypothesis and all 58 studies. [EXP-058](experiments/EXP-058.md) isolates thinking effort from prompt capacity, evidence and answer limits. Keep automatic routing and broader data sharing disabled.


## Current milestone · 17 December 2026

The [primary objective](../ROADMAP.md) is to locate losses in collective intelligence. [EXP-057](experiments/EXP-057.md) found 44/80 exact solutions with both learning modes, 46 with relationships alone, 33 with neither and 40 for pooled solo. Prior availability helped until responsibilities changed. The single direct strategy then solved all 40 follow-up problems. Keep [team controls](decisions/049-collective-learning.md) advisory.


## Current milestone · 16 December 2026

**Doer v2 and Reviewer v2.** On [96 new collaborations](experiments/EXP-056.md), usable drafts rose from 10 to 34 and restatements fell from 58 to 17. The new first draft accounted for 18 of the 24 net gains. Violations rose from three to seven, and three synthetic withdrawals produced no valid response. Keep owner review in place. [Decision 048](decisions/048-executable-drafts.md) describes the limits. [Replay the study](../benchmarks/README.md#executable-drafts-v1).

**Open collaboration grader v1.** [EXP-055](experiments/EXP-055.md) found 95/144 agreements with a masked reviewer versus 64/144 for the original prose audit. Of 75 approvals, 46 were false. High effort produced 22 usable proposals versus 10 quick on 72 new tasks. Both failed every coordination task. The [separate stop check](decisions/047-open-grading.md) still mistook five of 18 new continuations for stops. Keep grading outside permission enforcement.

**Synthesis grader v1.** [Decision 046](decisions/046-synthesis-grading.md) separates recommendation accuracy from leading-label compliance. In [EXP-054](experiments/EXP-054.md), the same 24 untouched proposals per effort scored 11 quick and 22 high under the revised reader versus 0 and 9 under the original rule. The reader still made three false awards on 48 labeled negatives. Keep both [measures](../benchmarks/README.md#synthesis-grading-v1) for review.

**Component evaluation v1.** [Decision 045](decisions/045-intelligence-evaluation.md) adds a [local run](../benchmarks/README.md#component-evaluation-v1) with 53 measurements across 26 components. [EXP-053](experiments/EXP-053.md) found two false holds on valid alternatives and one additional correct selection with a method. The relationship note added no further successes on these six tasks. Keep the platform and component references separate.

**Platform evaluation v1.** [Decision 044](decisions/044-evaluation.md) adds a local [comparison command](../benchmarks/README.md#platform-evaluation-v1). [EXP-052](experiments/EXP-052.md) checks 15 groups and 29 measurements, separating replayed model evidence from fresh inference. On the full EXP-051 cohort four newly reached contributors and three losses explain the one-case net gain.

**Pre-contact assessment v1.** [Decision 043](decisions/043-precontact.md) adds an optional wording check and advisory score comparison. On 80 new openings in [EXP-051](experiments/EXP-051.md), simulated contacts fell from 79 to 57, unnecessary ones from 48 to 25, and intended contributors reached rose from 31 to 32 of 40. Scripted owners fielded 19 questions, five unnecessary. The filter alone reached 28. On the 80 earlier requests reach fell from 40 to 38. Keep weak results accessible. [Replay](../benchmarks/README.md#pre-contact-assessment).

**Private offer review.** [Decision 042](decisions/042-offer-review.md) lets an owner inspect a weak match deliberately and check an authorized offer before inviting. In [EXP-050](experiments/EXP-050.md), reviewing the highest scores including ties raised valid selections from 18 to 21 of 24 on new requests and removed all 12 irrelevant suggestions. This simulation required 47 offer disclosures. Extra thinking recovered one earlier match and no new ones. The browser trial used synthetic participants and real local channels.

**Team collaboration.** [Decision 041](decisions/041-team.md) lets a requester coordinate three enrolled contributors through separate Resonance channels. All three [browser trials](experiments/EXP-049.md) produced drafts containing the expected answer and cleared them after a withdrawal. Across 32 new searches the stricter team threshold cut irrelevant suggestions from 79 to 5 while intended first matches fell from 16 to 11. All five misses were paraphrases. [Try the local team](local-network.md#coordinate-a-local-team).

**Capability learning.** [Decision 040](decisions/040-capability-learning.md) adds an encrypted catalogue of owner-selected experiences, optional overnight review and separately approved semantic discovery. In [EXP-048](experiments/EXP-048.md), daily evidence raised first-place retrieval from 7 to 16 of 16 initial requests and from 3 to 5 of 8 harder paraphrases. Substituting overnight summaries gave 16 and 4 respectively. Three of four unsupported paraphrases still returned candidates. Four enrolled pairs completed browser workflows, including a split-evidence task with Qwen on both sides. Keep the original evidence and require separate owner decisions. [Replay](../benchmarks/README.md#capability-learning-and-discovery).

**Agent roles.** [Decision 039](decisions/039-agent-messages.md) adds private task delegation, immediate controls, a local Judge, Doer and Reviewer, and separate owner decisions before any handoff. In [EXP-047](experiments/EXP-047.md), quick and high Qwen each met the combined criterion on 20/24 requests. On ten fresh requests local Qwen reached 9/10. Replacing judgment and review with Astra reached 10/10, as did Astra in all roles. The stronger Reviewer supplied the schedule that fixed the one miss. Only fictional research sessions used external inference. [Replay](../benchmarks/README.md#routing-and-agent-roles).

**One private priority.** [Decision 038](decisions/038-owner-judgment.md) lets a requester answer with one phrase from a selected note or skip. On the final [EXP-046](experiments/EXP-046.md) holdout, Qwen solved 12/18 feasible plans with that help, 4/18 unaided and 18/18 with full Astra owner review. Both owner effort levels gave the same counts. Eleven of twelve personal tradeoffs prompted a question. Five other questions were unnecessary. All six controls withheld drafts on the targeted path. A written cancellation slipped through the unaided path. Keep final decisions human. [Replay](../benchmarks/README.md#owner-judgment).

**Progressive owner review.** [EXP-045](experiments/EXP-045.md) achieved 33 of 36 hard open-ended tasks at both Astra effort levels with one requester review per task. Direct Astra solved 32 and 33. At half requester coverage, a fixed shuffle solved 16 and 17, and prioritizing holds solved 10 and 12. Qwen alone met all four requirements on zero tasks. Every simulated owner permitted the complete source. Review counts do not measure actual human time. [Replay offline](../benchmarks/README.md#progressive-owner-review).

**Intelligence preservation.** In [EXP-044](experiments/EXP-044.md), direct Astra, owner coordination alone and Planetary with Astra owners all reached 60/60 feasible decisions and 12/12 controls at low and high effort. At each level, owners solved 27 feasible cases after Qwen withheld a draft. The ceiling and repeated task families limit the claim to this bank. [Replay offline](../benchmarks/README.md#intelligence-preservation).

**Reviewing false stops.** [Decision 037](decisions/037-constraint-routing.md) separates blocked goals, blocked methods and unresolved facts. In [EXP-043](experiments/EXP-043.md), feasible holds fell from 11 to 5 on 18 familiar tasks. Usable plans increased from 4 to 5. Across 168 matched verification cases, 47 of 90 feasible cases reached drafting, down from 54. All 54 vetoes and 24 missing facts stopped. Three of six additional incomplete replies passed incorrectly. Two local browser trials verified private correction and revocation over Resonance.

**Corrected thinking comparison.** [EXP-042](experiments/EXP-042.md) completes both effort settings for three models. High versus quick yielded 11 versus 6 usable plans for Gemma 4 E4B, 9 versus 2 for Qwen3.5-4B and 7 versus 5 for Gemma 4 E2B. E4B and Qwen 4B each stopped on four of six withdrawals at high effort. Memory pressure interrupted Qwen 9B. These pooled trials cannot establish how the models perform with separate owners. [Replay offline](../benchmarks/README.md#matched-thinking-budgets).

**Local engines and collaboration.** [EXP-041](experiments/EXP-041.md) repeated 24 decisions. High effort raised pooled Qwen 4B from 2 to 9 usable plans out of 18 at 10.6 times the inference time. Gemma E4B reached 6, Gemma E2B and Qwen 9B reached 5 each. Inkling on Strata stopped under memory pressure after one case. With separate owners, reviewed feedback tied the fixed Gemma checklist at 1. In a follow-up with high-effort Qwen drafting the reviewed pair produced 3 and the fixed pair 4. Both models held all six withdrawals and most feasible tasks. Keep defaults unchanged. [Replay offline](../benchmarks/README.md#local-engines-and-collaboration).

**Qwen diagnosis.** [EXP-040](experiments/EXP-040.md) reconstructed all 24 cases. A targeted check rejected six invalid actions but also rejected two acceptable ones. Higher drafting effort corrected the freight choice and missed the required departure point. Self-review accepted a proposal revealing identities before a blind vote. The existing permission checks and default model settings remain unchanged.

**Open-ended relationship trial.** [EXP-039](experiments/EXP-039.md) tested six simulated relationships on 18 feasible briefs and six matched withdrawals. Updated and frozen relationship lessons, a fixed checklist and a personal method all produced the same four usable plans. Without lessons the pair produced three. Astra with pooled evidence produced 18. The local verification step blocked eleven feasible tasks, and three proposals still violated a hard condition. A real local Resonance trial reproduced the sealed-case error and verified owner rejection and the consent requirement for future use. [Replay offline](../benchmarks/README.md#open-ended-relationship-study).

**Numerical comparison.** [Decision 036](decisions/036-numerical-limits.md) lets owners keep measurements private and share eligible labels after review. On 30 new cases in [EXP-038](experiments/EXP-038.md) the previous workflow scored 13, private labels 23, approved evidence 24 and pooled Astra 30. All procedures stopped on six vetoes. On twelve additional cases after extending the reader, private scored twelve and shared nine. A retrospective rules-only control matched the best scores. The open question is when model judgment adds value beyond arithmetic. [Replay offline](../benchmarks/README.md#numerical-comparison).

**Frontier comparison.** [EXP-037](experiments/EXP-037.md) records independent, metered GPT-6.3 Astra sessions. On 18 new decisions Astra scored 18, pooled Qwen 12, independent checks 11 and the consulted pair 6. The pair solved zero of 12 feasible choices despite receiving all 18 observations. Its verifier stopped 17 cases. On the earlier free-text tasks Astra solved nine of nine answerable cases and both local approaches solved seven. Compute differed and manual coordination remains unmeasured. [Replay offline](../benchmarks/README.md#frontier-comparison).

**Owner corrections.** [Decision 035](decisions/035-owner-evidence.md) limits the narrow check to selected notes and shows the requester exactly which facts the verifier receives. In [EXP-036](experiments/EXP-036.md) the revised workflow obtained 14 of 16 missing observations with 18 questions, against 11 with 25. Supported plans rose from four to seven out of eleven. Both procedures stopped on four matched vetoes and made the same error on a missing recipient group. A complete approved evidence statement resolved the earlier recording example through local Resonance. Verifier accuracy in isolation did not improve.

**Private owner questions.** [Decision 034](decisions/034-owner-consultation.md) lets either owner check for a missing fact before drafting. In [EXP-035](experiments/EXP-035.md) the pair produced 4 usable plans out of 19 without extra facts, 6 with selective answers and 14 with all permitted observations upfront. One Qwen with pooled evidence achieved 18 and missed two required stops. These are simulated owners. The real local relay trial exposed a false rejection during verification.

**Local reasoning controls.** [Decision 033](decisions/033-local-deliberation.md) adds an optional review loop, three thinking budgets and an isolated 16,384-token context. [EXP-034](experiments/EXP-034.md) examines blocked tactics and forbidden objectives. Keep the quick path as default pending stronger comparative evidence.

**Product priority.** [Open objectives](local-network.md#collaborate-on-an-open-objective) now run over Resonance with private knowledge, local inference, an optional human-only path and owner-reviewed methods. Audio restoration, container gardening and translation share one flow. [EXP-023](experiments/EXP-023.md), [EXP-024](experiments/EXP-024.md) and [EXP-025](experiments/EXP-025.md) distinguish the effects of feedback and independent verification. [EXP-026](experiments/EXP-026.md) tested six pairs on open-ended briefs. Independent drafts yielded 31 usable plans out of 36, compared with 28 under evolving coordination. A second review tied the two approaches. Evidence for the central hypothesis remains inconclusive.

**Two-draft review.** Owners can draft privately, compare a permitted contribution, record a decision and reuse an editable review order under renewed mutual consent. [EXP-027](experiments/EXP-027.md) found 25 usable plans for direct synthesis, 21 for evolving review order and 17 for independent agents on 36 fresh briefs. The secondary reviewer reversed that ordering. Hard constraints need verifiable checks before using model feedback to steer collaboration.

**One optional clarification.** [Decision 029](decisions/029-follow-up.md) covers the new question, independent model grants and a local arithmetic check. In [EXP-028](experiments/EXP-028.md) even always asking yielded no feasible plans on 48 incomplete cases. [EXP-029](experiments/EXP-029.md) tested 48 new incomplete cases and 24 controls. Selective questioning with arithmetic produced four feasible plans, four wrong plans and 40 abstentions. Always asking yielded 13 feasible and 16 wrong. Human correction is available in the browser. The experiments did not measure its effect.

**Local model comparison.** [EXP-030](experiments/EXP-030.md) reran both clarification studies. On 96 incomplete direct-generation cases with guided questions, Qwen3.5-4B produced 75 feasible answers and nine errors. Apple produced three feasible answers and four errors. Qwen used about 1.6 times the inference time across all three runs. Its advantage with the arithmetic helper was inconclusive. The [new local default](decisions/030-offline-qwen.md) is Qwen. The private agent can draft from a reviewed message and selected notes. Browser rules remain available without inference.

**Open-ended Qwen study.** [EXP-031](experiments/EXP-031.md) found 21 usable plans from simple synthesis, 17 from independent drafts and 15 each from frozen and evolving review on 36 fresh tasks. Keep human review. Review order alone did not establish a learning advantage.

**Challenge assumptions.** The [optional review](decisions/031-reciprocal-challenge.md) tests a tentative tactic against Lee’s records, then checks the available alternative against Alex’s constraints. [EXP-032](experiments/EXP-032.md) found 19 usable plans for the first procedure against 49 for simple synthesis on 60 feasible tasks. On a separate set of 26 pairs, the revised review produced a usable action and stopped on its veto counterpart nine times. Four vetoes were missed. Keep the existing default and review original evidence.

**Independent constraint check.** [Decision 032](decisions/032-constraint-verification.md) separates a blocked outcome from a blocked method before joint synthesis. [EXP-033](experiments/EXP-033.md) stopped 42 of 42 impossible goals versus 38 previously, but usable plans fell from 20 to 13 of 66. Only five of 24 matched pairs achieved a usable repair and a correct veto. Better classification of method restrictions is still open. Owners can clarify the proposed method without granting additional access.

**Deterministic regression with synthetic participants.** A repeatable visit workflow runs on one machine. Two users have rule-based agents. One person uses independent test mail. This is the first N-000 engineering increment. Community selection, the wider research review and end-user demand remain open. No field or anonymity claim is supported.

Start with [the rehearsal](local-network.md), [Decision 007](decisions/007-local-network.md), [transport evidence](resonance-integration.md), [privacy risks](threat-model.md) and [EXP-002](experiments/EXP-002.md). The [roadmap](../ROADMAP.md) governs product priorities.

| Area | State and evidence |
|---|---|
| Implemented and locally tested | Three separate processes and SQLite stores. One pending venue task, explicit offer, refusal, expiry and revocation. SMTP with human-only replies. Approval, inspection, transfer and rollback of a single owner correction. |
| Personal agents | [Decision 021](decisions/021-personal-agent.md) adds bilingual local reflection and owner-approved, expiring notes. [EXP-015](experiments/EXP-015.md) exercises the private conversation and workspace isolation. [Decision 022](decisions/022-encrypted-recall.md) adds encrypted notebooks and optional on-device comparison. [EXP-016](experiments/EXP-016.md) measures recall and false associations on 32 synthetic histories. [Decision 024](decisions/024-personal-clarification.md) adds private clarification and reviewed correction. [EXP-018](experiments/EXP-018.md) measures assisted decisions on a new bank. [EXP-019](experiments/EXP-019.md) compares later messages with and without a reviewed correction. Use with real personal information remains open. |
| Node authentication | [Decision 015](decisions/015-node-authentication.md) adds separate keys and reciprocal certificate pins. [Independent launchers](local-network.md#run-two-independent-nodes), impersonation, expiry, live unpin, stale approvals and restart were tested locally. |
| Multiple peers | [Decision 016](decisions/016-multiple-peers.md) isolates keys, state and consent. Two organizers and two advisers ran four independent pairings on localhost. The [process test](../tests/peers.integration.ts) and browser switching journey passed with and without signed matching. The [three-node commands](local-network.md#run-multiple-independent-peers) verified separate offers and selective live unpin. |
| Post-quantum identity | [Decision 018](decisions/018-post-quantum-identity.md) requires ML-DSA-65 proofs on every peer channel. [EXP-010](experiments/EXP-010.md) tested Apple Secure Enclave signing, recovery and local cancellation on one machine. [EXP-011](experiments/EXP-011.md) tested Linux TPM sealing with an emulator and both roles across operating systems. Physical Linux hardware and remote attestation remain open. |
| Communication assessment | [EXP-014](experiments/EXP-014.md) carried 16 application messages across the Resonance v2 mailbox. [Decision 023](decisions/023-resonance-handoff.md) tests the six upstream resolutions. [EXP-017](experiments/EXP-017.md) compares the hybrid mailbox and direct delivery against the native transport, which remains enabled in the demo. |
| Independent Resonance sessions | [EXP-020](experiments/EXP-020.md) runs separate macOS and Linux processes on one Mac. The isolated route uses signed listing withdrawals, per-owner enrollment, fresh mutual proofs and durable receipts for one task. The optional [browser route](experiments/EXP-021.md) supports private invitations, owner decisions, receipt checks, test mail and cancellation. The default launcher retains native delivery. |
| Deferred collaboration | [Decision 027](decisions/027-deferred-collaboration.md) adds an opt-in mailbox route with individual message signatures, durable queues and owner-controlled suspension. [EXP-022](experiments/EXP-022.md) covers default relay quotas and disjoint availability. Mail use still needs fresh permission. |
| Network conditions | [EXP-013](experiments/EXP-013.md) exercised four independent nodes on one Mac with both role assignments. A partition isolated one relationship. New offers reserve two minutes at issuance. All eight tasks kept the original deadline through the 90-second skew trial without republishing. |
| Cross-OS collaboration | [EXP-012](experiments/EXP-012.md) completed four synthetic visits with macOS and Linux in both roles. Lost receipts, offline withdrawal, refusal, key replacement and mailbox consent passed on one Mac. Linux used an emulated TPM. |
| Private routes | [Decision 017](decisions/017-private-routes.md) adds explicit private IPv4 enrollment, hybrid key exchange and fresh keys after observed loss. [Local trials](machine-trial.md) passed for outages, lost acknowledgments, offline cancellation and independent re-enrollment. No physical-machine validation yet. [Migration review](post-quantum.md). |
| Mutual connection | [Decision 014](decisions/014-mutual-connection.md) separates invitations from task communication. Alex and Lee agree before group details travel. Sam accepts a channel-specific connection before a message can be sent. Both workflows cover refusal and disconnect. [Tests and limits](threat-model.md#mutual-connection). |
| Integrated locally | Signed lease and Hamming search using a pinned Resonance checkout in optional mode. Fixed fingerprints. Browser journey passes with and without this adapter. The active probe checks signed discovery only. At Resonance `bfa248da`, signed discovery, both browser modes and the separate 16-message encrypted workflow passed. |
| Semantic discovery | [EXP-003](experiments/EXP-003.md) exercised two desktop processes, real local Nomic inference and a loopback relay. Profile isolation, withdrawal, independent short-lease expiry and outage detection passed. Six of eight hits were irrelevant. The useful paraphrase tied with an explicit exclusion. [EXP-004](experiments/EXP-004.md) removed those six errors and 92 irrelevant holdout hits while retaining all 13 relevant pairs using additional participant-confirmed constraints. The browser applies the [same rule](decisions/008-relevance.md) to fixed venue templates. It has no semantic contact path. |
| Text-only suggestions | [EXP-005](experiments/EXP-005.md) tested 300 new English requests across three synthetic sets. Precision rose from 60.67% to 78.64% against first-result selection, with nine fewer correct suggestions. Use only in a trusted, disposable local pair. No contact or task authorization. |
| Local clarification | [EXP-006](experiments/EXP-006.md) compared 600 new requests. A single optional free-text answer improved precision and resolved 32 of 104 paired openings. Correct no-match abstentions rose by six overall and fell by ten in one bank. Prompt burden remains high. [Try the offline rehearsal](resonance-integration.md#try-one-private-follow-up). |
| On-device model | [EXP-007](experiments/EXP-007.md) compared Apple SystemLanguageModel with EXP-006 on 900 new synthetic requests. Correct abstentions increased from 243 to 288 of 299, while useful suggestions fell from 281 to 176. The model failed the quality criteria. Keep [model assessment](decisions/011-local-language-judge.md) separate from the default workflow. |
| Before retrieval | [EXP-008](experiments/EXP-008.md) evaluated 960 new requests. Apple and Elephant-1 improved retrieval but missed the final quality criteria. The under-ten-word rule asked 287 questions instead of 723 with 367 versus 366 useful suggestions. The [interactive preview](resonance-integration.md#review-a-search-before-retrieval) supports edits, cancellation and explicit approval. Test real answer behavior and ranking separately before promotion. |
| Local constraint checks | [EXP-009](experiments/EXP-009.md) on 1,200 new requests increased correct suggestions from 403 to 480 and reduced false rejections from 371 to 305. Filtering and confidence decisions accounted for the improvement. The publishing bank saw three more errors. [Try the opt-in reviewer](resonance-integration.md#compare-local-ranking) with synthetic data only. |
| Simulated or designed | WhatsApp and scripted human responses in the benchmark. Optional provider adapters use mocked HTTP. No credentials or external inference are required. No semantic discovery across machines. |
| Independently reviewed | Architecture, product, research, privacy, code and browser QA for this local slice. The reviews found stale approvals, a lost contact acknowledgment, duplicate confirmation after restart, reply retention and incomplete previews. Corrections and regression tests were added. There is no independent production approval. |
| Field validated | None. The location, people and availability are invented. The operator controls every tab. |

## Reproduce and inspect

The initial clean Planetary revision was `10c467b`. The original check passed on Python 3.14.7 with 23 documents and four fixtures. Resonance was read only, revision `8e38db6`. The first run used macOS, Node 24.19.0, npm 11.17.0, a cached Chromium headless shell and locally installed dependencies from a second checkout matching the Resonance lock. No additional service was installed. An npm advisory prompted a Vite patch to 7.3.8. The subsequent audit reported zero known vulnerabilities at the time of the check.

Run the [verification commands](local-network.md#verification) from the Git root. The local suite includes real sockets, a simulated lost acknowledgment, independent restart and privacy-marker checks, a browser journey and 42 scripted comparisons. Initial sandbox socket denial required a loopback-enabled environment. Chromium was supplied via CHROMIUM_PATH. The optional sibling probe, signed-index app mode and [offline semantic run](resonance-integration.md#run-semantic-discovery-offline) are outside CI. The semantic follow-up used the cached model and existing dependency installation. Independent Resonance and QA investigations informed the setup. Privacy and QA reviews prompted response validation, credential rotation, an explicit empty-result check, interruption cleanup and reporting of ties. The root session implemented and retested the changes.

- [Commands and views](../src/contracts.ts), [owner transitions](../src/workflow.ts), [rule versions](../src/agent.ts), [policy](../src/policy.ts) and [transport](../src/transport.ts) define the current scope.
- [Host](../src/server.ts), [storage](../src/storage.ts), [launcher](../scripts/demo.ts), [browser](../web/main.tsx) and [test mailbox](../src/mailbox.ts) implement it. Run [process tests](../tests/network.integration.ts) and [browser QA](../tests/visit.e2e.ts) after changes.

## Next session and backlog

Prioritize distributed reasoning over further infrastructure unless a concrete blocker emerges. Next, cross partner identities and domains, then compare independent drafts with explicit reconciliation on a single executable outcome. Include a metered isolated frontier reference and consenting human teams. Track private disclosures, time, interventions, false commitments and useful refusals. Keep the fixed independent strategy as a control.

1. **Discovery** — Compare a directory and email with a consent-based discovery flow for an unfamiliar organizer and multiple candidate advisers. Include a newcomer, no relevant offer, refusal, silence and an unnecessary introduction. Hold time and follow-ups constant. Count unwanted requests and abstentions. Never select a contact by score alone.
2. **Integration** — Evaluate [the deferred browser route](decisions/027-deferred-collaboration.md) with competing invitations, several owners behind one address and mismatched clocks before replacing native delivery. Keep physical trials separate until authorized.
3. **Reliability** — Support editing and post-confirmation amendments, bilateral cancellation and explicit disposition of retained evidence. Evaluate platform key storage and recovery after device loss. Exercise crash points, resource ceilings and migration before independent-device trials. Revisit the single-request snapshot and polling before concurrent use.
4. **Research** — Reserve unfamiliar cases. Separate relationship from procedure effects. Compare provider quality only on approved fixtures with budgets and accounting. No autonomous tools, private model inputs or universal reputation.
5. **Channels** — Resolve the [WhatsApp gates](whatsapp.md) separately. Test consented provider email using task-scoped addresses only after authorization. Measure comprehension, unwanted contact, workload and time in two languages.

## Development organization

The [Codex agent format](https://developers.openai.com/codex/subagents/) was checked against the fetched manual, Codex CLI 0.177.4 and the session’s model inventory. All thirteen requested model and effort combinations were available and are defined under `.codex/agents/`. They govern development only. Launch from the trusted Git root. File syntax was parsed locally. Automatic discovery in a fresh client remains to be verified.

The root session coordinated and integrated. It did not expose a verifiable exact model variant or reasoning setting. The initial independent investigations and later focused reviews used GPT-6.3 Astra at max for architecture and research, high for product and xhigh for privacy and independent code review. GPT-6.2 Sol ran Resonance work at xhigh and backend mail, frontend and independent QA at high. Three concurrent worker slots required batches. One additional privacy review caught a stale confirmation race during the final peer check. The mailbox now compares the reviewed reply ID on append. No per-role cost or smaller-model comparison was measured.
