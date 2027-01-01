# Planetary for Mac · Alpha 8 preview

## Build 1225 · One conversation

With **ChatGPT** already enabled for continuing conversations, type or speak in a project as usual. Try “Our workshop is called Amber Kite”, “Correction, it’s Moss Lantern”, then “What’s the new name?” Open the answer details to see whether it was answered directly or checked separately. For a total based on earlier quantities, the agent can use the Mac calculator and request a check against your corrections. Confirm important results yourself.

The same agent can propose a tool or draft, pause for a decision and take a correction. While work runs, **Ask while working** leaves the task in place. **Update task** replaces it. [What we measured](experiments/EXP-185.md#build-1225--integration-follow-up).

## Build 1224 · Voice in the personal Mac app

Open an empty message box in an existing project or start a new one. Click the **microphone**. On the first attempt, allow microphone access in macOS and click the microphone again. Choose **English** or **Español** before speaking. The language controls recognition and playback.

- **Done** puts the final transcript in the composer. Check names and numbers, edit, then send normally. If the live caption differed, open **Compare live caption** to recover the earlier wording. Differences involving detected numbers or negations hold the draft for review. Both recognizers can make the same mistake.
- For a conversation, select **Hands-free** while listening. The button names the mode and the line below it names the destination. With ongoing ChatGPT access, each sent turn uses the existing ChatGPT route and may consume allowance. With Local AI selected, the existing local route handles replies. With manual sharing, Custom or AI off, dictate a draft and use the ordinary send controls.
- Pause to send or click **Send now**. Planetary reads the completed answer aloud, then listens again. The [adaptive wait](experiments/EXP-184.md) gives you more time if you hesitate and continue. Expect about 1.5 to 3.6 seconds plus processing. A longer pause can still send an unfinished thought. Use dictation for anything that needs precise wording.
- **Pocket voice** is the initial playback choice. Its first reply can take longer to load. While **Mic on** is shown, speaking lowers Planetary’s voice. If you stop quickly the volume returns. Keep speaking to interrupt, then check the draft before sending it. The microphone can pick up the reply.
- **Mic off** means you can still tap **Interrupt** to speak. This applies when echo cancellation or detection is unavailable, after 20 seconds of playback monitoring and when using **Mac voice**. Replies over 4,000 characters stay on screen.
- With an ongoing ChatGPT conversation, choose **Ask while working**. Try “What are you doing now?” for local progress. Other questions may use your allowance and wait for the current model request to finish. You can also ask in Spanish, “¿Cómo va?”.
- Tap **Interrupt**, then say “Continue reading” or “Sigue leyendo” to resume in this session. Pocket resumes at the last complete phrase. Mac voice may start the reply again. Overlapping speech still requires review.
- **End voice** or Escape ends the session. Leaving the window or project also ends it. To stop a request already sent, use the existing **Stop** control. Ending voice cannot undo delivery.

**Try it with public information.** Say “Suggest two names for a fictional community workshop.” After the reply, ask “Make the second one shorter.” Check both messages in the same project. Voice starts in draft mode each time you open it.

### Build and verify voice

On Apple silicon the personal package includes the [TinyASR](https://github.com/dkaraush/tinyasr/tree/82df8aaa266baacd80f54f80459028dd24e55b31) streaming and Silero models, Parakeet TDT 0.6B v3, Smart Turn v3.2, English and Spanish Namo specialists and non-cloning Pocket TTS stock voices. The pack adds about 2.3 GiB unpacked. The public, rehearsal and phone interfaces have no voice bridge. No speech runtime installation or source download is required on the receiving Mac.

For developers building the personal candidate on Apple silicon with Xcode, Rust, uv and the usual project dependencies, run the following from the repository root.

```sh
bash macos/prepare-voice.sh
bash macos/prepare-speech.sh
bash macos/test-voice.sh
npm run build
node macos/build.mjs --test --voice
node macos/build.mjs --versioned --voice
```

Preparation fetches pinned source and weights, Python and speech dependencies into ignored build directories. Run preparation once in a clean checkout. Use `--voice` to require both packs. Allow several GB of temporary space. See [EXP-182](experiments/EXP-182.md) for paired checks, limitations and the distinction between local processing and conversational inference.

## Build 1220 · Pictures in conversation

In a personal Mac project or a new conversation, click **Attach images**, paste a screenshot, or drop pictures into the message box. Review the thumbnails and remove anything private. Ask a question or send just the picture. With ChatGPT selected, **Send images to ChatGPT** uses the current model for a single visual reply. The model must support images. No other provider takes over on failure.

You can attach up to three PNG, JPEG, WebP or Mac-readable HEIC images, each at most 20 MB. Planetary scales them to 1,600 pixels on the longest edge and limits the combined upload. Crop small text and check figures against the original. Only send your own material that is safe to share.

**Use text only** replaces the images with editable words recognized on this Mac. Check the draft before sending it. This also works without ChatGPT. Use **Read aloud** beside a reply to listen with an available local voice. Press **Stop reading** to stop.

The conversation keeps text and an attachment count. Reattach a picture if a later request needs the pixels. Unsent attachments are temporary. Image analysis cannot take actions, and the phone and public workspaces do not support this feature.

## Prepare a Planetary pull request

In the personal Mac app, open a project with ongoing ChatGPT access. Choose **Actions → Pull request**. Enter a public file path on Planetary’s main branch, for example `web/public-brief.tsx`, and describe one change. If a project goal already names a source file, check the suggested request before sending. Use only material suitable for public release.

**Prepare change** checks your signed-in GitHub CLI account, reads the public source and requests one edit from the existing ChatGPT route. You need a trusted GitHub CLI installation in /opt/homebrew/bin or /usr/local/bin and repository write access to publish. There is no checkout or terminal command to run for each edit. The preview supports one contiguous replacement in an existing .ts or .tsx file up to 18,000 bytes under src, web or tests.

Read the title, removed and added lines, destination, account and PR text. The local check covers syntax only. Review behavior, privacy and possible CI effects separately. Close the preview to leave GitHub unchanged. **Create public pull request** publishes the reviewed file on a fresh branch and opens a PR against main. GitHub may run workflows immediately. Review expires after ten minutes or when the project changes. If publication is interrupted, check the displayed branch on GitHub before retrying. A branch or PR can already exist. Planetary never merges it.

In build 1219, if the first preview after restarting asks you to set up ChatGPT again even though it is selected, open **Choose AI → Custom → Load ChatGPT models**. Close the panel without selecting **Use Custom**. Return to the preview and check the request again. Reopening it may restore the original project goal.

The separate public workspace still supports read-only review and handoff. It cannot publish.

## Build 1218 · Find an individual draft

Open **Plan** and choose a title under **Drafts**, or type “Show my drafts” in an open, idle personal project. Choose a numbered section to jump directly to it, then use its copy button if needed. The list is local to this conversation. It follows the original reply even if the task name changes.

The list includes reviewed drafts, reviewed replies to **Work on this** and reviewed answers starting with a top-level Markdown heading. It skips paused work, proposals and task-saving turns. Plain chat replies may still require scrolling. Only numbered Markdown sections with content get individual shortcuts. Clearing the conversation removes the list with it. Save any work you want to keep separately before clearing.

## Build 1217 · Resume work already drafted

Choose a task in **Today**. If the project has a matching reviewed reply from **Work on this**, the conversation opens at that reply. **View draft** in the checklist or **Plan** also takes you there. **Draft again** in Plan prepares another request for you to edit or send. The task stays open until you check it off.

The shortcut matches the latest reviewed reply to the exact task request in this conversation. Changing the task or the request can break the match. The original conversation still contains the reply until it expires or you remove it. A match does not establish that the draft is up to date.

For drafts with numbered Markdown headings, use the copy icon beside a heading to copy that section, including any subsections. **Copy** under the reply still copies the entire text. Neither operation asks a model or posts anything.

## Build 1215 · From a question to a working plan

In the personal Mac app with ChatGPT set for ongoing conversations, try “Check github.com/Planetary-e/planetary and github.com/Planetary-e/resonance. Draft a developer invitation based on the public READMEs. Do not send anything.”

If the agent needs a lookup, check the terms and select **Search and continue** or **Continue without searching** in chat. The search service receives the displayed terms and connection metadata. ChatGPT receives the public results for this answer. **Sources** shows the excerpts used. A search can miss the right project or return no usable sources. GitHub repository names are more precise than keywords. Longer README excerpts sample sections such as setup and contributing. Gaps are marked with […]. Check the original before running any commands. Other options are Hacker News via Algolia, Wikipedia and Crossref. The manual research and scheduling controls in Actions remain separate.

Try “Turn this into three concrete tasks in my project plan. Put a 15-minute first step for tomorrow first.” Check the saved count below the reply. The project keeps up to twelve added steps. If a reply contains an ordered list, **Save tasks** adds all its top-level steps. Unpinning a reply keeps the tasks. Use **Remove** to drop a step. Keep timing in the text unless you separately arrange a reminder.

**Today** shows unfinished steps. Pick one to highlight it in the conversation, then choose **Work on this**. With an empty message box you can also choose **Work on next step** in the project. In the project, try “What’s left?”, “Show my tasks”, “Rename task 2 to Check the installation guide”, “Mark task 1 done” or “Reopen task 1”. These commands work locally against the displayed step numbers. “Work on step 2” or **Plan → Work on this** puts that one step into a draft. Edit or send when ready. Other steps stay out of the request unless already in the conversation. These commands currently recognize specific English phrasing. Use the checkboxes if the wording doesn't match.

## Build 1216 · Reading drafts

Projects with identical objectives have a number beside their name. The original objective stays the same. Headings, emphasis, lists and code are easier to scan in saved replies. Checklists inside a draft are examples. Use the actual task checkboxes to track progress. Copy and Save as text keep the original Markdown.

## Alpha 10 preview

Under **Actions → Follow-ups → Find shortcuts in my messages**, choose **Look for shortcuts here** once for a fictional project. If three grounded messages agree, **Actions → Review shortcut** shows the examples and lets you adopt or dismiss the pattern. [Walkthrough and limits](alpha-10.md#discover-a-shortcut-from-chat).

Ask “Who is waiting on me?” to review recent project messages locally. You can check one document or note, inspect the source and teach the project your own phrasing. Use fictional information. Suggestions can miss commitments.

In a project, type “I owe Ada the draft” or open **Actions → Follow-ups**. [Try the full example](alpha-10.md) with fictional information. Learning is optional.

Open **Planetary** in your home Applications folder. Use fictional information only. One owner has a separate conversation for each project. No account or model is required.

## Alpha 9 preview

Use **People → Email and replies** for direct contributions. [Reply review](alpha-9-mail.md) is manual and limited to the project. Set [optional project limits](alpha-9-project-limits.md) in Actions. Off-device inference and new contact always need existing authority.

## Checking offers

Ask in chat, for example “Compare two unconfirmed workshop offers. I have €300 and two requests left. A tutor costs €170 on Tuesday or €150 on Friday. A venue costs €120 on Tuesday or €160 on Friday. Which options work together?” **Actions → Negotiation → Compare options** inserts an editable example into an empty composer. You decide when to send it.

Look for **Within the stated limits** and €290 with two requests needed. Friday costs €310. A check appears only when the Doer calls the tool and a result passes review. It handles two complementary roles, a common slot, whole euros and a known request allowance. Verify the input and current willingness yourself. A model can misread a price or treat an old offer as current. **Review email** only prepares a message.

**Actions → Negotiation** shows the instructions and any counters. **Remember counts** enables observation. **Try package check** also enables experimental advice. Two completed checks with no spare requests can suggest **Save requests for agreement**. You can restore the previous method, disable advice or forget negotiation learning. Forgetting keeps the conversation. To remove the conversation too, use **Plan → Clear conversation**.

For offline verification leave `PLANETARY_TEST_MODELS` unset. Run `npm run test:alpha:8` with Playwright Chromium and `npm run test:mac` on macOS. The composer test scripts model responses and runs real local checks. The packaged WebKit test changes settings across a restart without submitting a message. See [Decision 120](decisions/120-mac-negotiation.md).

## Personal node

The sidebar is available from the welcome screen. Use **View → Toggle Sidebar** (⌃⌘S) or the top-left sidebar button to show or hide it. In a narrow window the top-left menu opens the same navigation. Choose **Settings** at the bottom, including learning, backup and recovery. Peers and decisions appear in the context of a project.

Choose **Local AI**, **ChatGPT** or **Custom** beside the message. Once connected, type and press Return to send. Shift-Return adds a line while editing. A new conversation becomes a project automatically. You can also keep talking in an existing project. Try “Create a 30 minute agenda for an exhibition review with three volunteers”. Planetary remembers your choice across projects and restarts. The name beside the plus shows the active choice. Changing it keeps the text you are typing. The app reopens your last project. Completed ChatGPT agent exchanges and all-local answers are saved in that project. Mixed Custom sessions and unfinished drafts remain temporary.

- **Local AI** runs Gemma on this Mac for all four roles. It starts selected on a fresh node with compatible model files. If it is unavailable you can still manage projects here.
- **ChatGPT** uses your subscription for all four roles in the same Planetary agent. The Mac runs the dispatcher, calculator, permission checks and storage. Expand the finished answer to see which roles ran. **Stop** cancels remaining work.
- **Custom** lets you choose any available local model, checked ChatGPT model or checked personal server for each role. Choose **Use Custom** to save. **Cancel** keeps your previous assignments.
- To turn off AI, open **Settings → Assistance & privacy → Continue without AI**. You can return to any mode beside your next message.

### Work from the conversation

- Choose **+** to save a UTF-8 text or Markdown document up to 32 KB in this project. Select a passage and choose **Insert in message** to put a copy in the composer. You can edit it before sending. Removing the document leaves any copies made in messages intact.
- Use the small plan icon beside a reply to pin it. **Plan** shows the pinned answer, otherwise the latest draft or reply. Add individual list items as tasks. Detailed task, verification and outcome controls are still available.
- **People** can prepare a question about who could help and a draft to send. Review the question in the composer. The app has no access to the Mac address book. The local contributor session has its own approval steps.
- **Plan → Clear conversation** deletes this project’s exchanges and unpins its plan. Tasks, documents and the original goal remain. A provider may already have received the text. An encrypted backup includes saved conversations and documents. Restored exchanges cannot automatically go back to a provider.

### Ask for a result

Try “Help me start promoting Harborlight, a fictional open source project that helps neighbours share tools. We have two hours and no budget.” Use **Local AI**, **ChatGPT** or your existing **Custom** setup. Ask in your own words. No template or separate workflow selection is needed.

An ordinary question can get a short answer. For project work the Doer can prepare usable copy, check arithmetic, consult eligible project notes locally and revise its work after review. A draft can be copied or exported as plain text. Downloaded files are outside Planetary’s deletion controls. Check the suggested next step in **Plan** before adding it as a task. A review records a model decision and can still be wrong. The same model may fill both roles.

The agent decides how many steps to take. It can finish immediately, request help, use project tools or revise its work. Any of the four roles can consult a specialist using its own selected model and an isolated question. Open **Specialists** on the result to see who asked what. A specialist cannot run tools or delegate further. A review by the same model can share the original mistake.

In an ordinary ongoing ChatGPT project, an incomplete check with no objection can trigger one more review of the same draft. This can use another included request. The app never sends an invitation on the strength of a review. If the check still fails, **Edit request** puts the message back in the composer. You can resend it without retyping.

There is no call or draft quota to configure. **Stop** interrupts the current request. Repetitions, invalid output, unavailable providers, stale permissions and expired evidence can stop work. A worker stalled for 15 minutes is discarded. Progress refreshes only this inactivity timer. Provider deadlines and model context sizes still apply.

### Project actions

Open **Actions** in the project header or review a suggested action on a draft. Suggestions never execute on their own. Leave the time blank to start now, or choose a time on this Mac within seven days and before the underlying evidence expires.

- **Web research** sends just the displayed public query to English Wikipedia or Crossref. The service also sees connection metadata. Results include up to four citations and unverified excerpts or publisher information. Planetary does not open the linked pages. **Use in chat** inserts a source without sending. In all-local mode **Summarize on this Mac** starts local work with the first two short excerpts.
- **Local work** uses the current all-local role assignments and project context. Each reviewed step can lead to another step. A question, proposed external action, repeated step or missing review pauses progress for attention. Pause and resume queued work across app launches. If interrupted inside a step, inspect the last checkpoint and choose **Resume**. ChatGPT sends stay tied to an active owner request.
- **Email** sends the exact reviewed message to one configured address at the chosen time. The server accepting mail does not establish receipt. Once handoff begins, cancellation cannot recall the message. An uncertain handoff blocks further sends until you investigate and remove the entry. No automatic retries, bulk sends, contact discovery or reply monitoring.

Keep the Mac awake with Planetary running. Closing its window is fine. Queued actions can survive quitting. Each must run within one hour of its scheduled time. Source expiry, project edits including new conversation turns, or changes to the chosen configuration can cancel pending work. Check **Actions** for progress. Completed work survives subsequent chat messages while its original evidence remains valid. The local queue holds up to 50 entries for at most seven days. Remove old work to free space. Portable backups exclude this device’s queue. Restoring a backup clears the queue.

Mail is off by default. Follow [Email participation on the Mac](alpha-9-mail.md) to configure individual test contacts and a dedicated SMTP password in Keychain. Settings containing a plaintext password are rejected. Under an accepted email, choose **Review a reply** to import a single direct plain-text `.eml` file. Check the sender and permission before saving. Use **Write follow-up** only when invited, or **End participation** to remove replies and cancel pending contact. No inbox polling or automatic inference.

### Choose a model for each role

Open **Custom**. Connect an account if necessary and choose **Load ChatGPT models**, or load models from a configured personal server. You can use one model for all roles or mix them. No local weights are required. For quick questions while work is in progress, choose a local Talker. An external Talker waits for approval before it can reply and cannot answer side questions during a task.

| Role | Job | Fictional check for an external model |
| --- | --- | --- |
| Talker | Answer conversational questions or pass work on | Understand a request |
| Judge | Suggest the next step or ask for missing information | Identify the next action |
| Doer | Draft and revise | Plan around constraints |
| Reviewer | Check the draft | Check a claim against evidence |

Each external role needs a recent passing check on the selected resource. Only approve a fictional check if you can use the allowance. One passing example cannot establish general quality.

In Custom, when any role is external the agent works from this message alone. Include any necessary context you own in the message. The Talker and Judge each receive the current message with their respective instructions. The Reviewer can receive the draft and revision can include feedback. Inspect the exact text at each step. A draft can require four separate approvals plus more for revisions. **Discard request** stops the turn. Earlier approved calls may already have consumed allowance. An unavailable model stops that step. To use a different model, reopen **Custom**.

### Local work

Close the window with the red button or ⌘W. The node keeps working while the Mac is awake. Click the Dock icon or use the menu bar globe to return. **Stop** cancels a running turn. ⌘Q ends the node and discards temporary messages. Planetary does not start at login or wake a sleeping Mac.

The first line confirms that this Mac accepted your request. It is a local receipt. In continuing ChatGPT conversations one primary agent can answer from eligible project history, use a tool or ask for help. With a local Talker available, the Doer can keep working while you ask short questions about progress or terms, one at a time. Questions leave the original task unchanged. In a continuing ChatGPT project type a correction and choose **Update task** to stop and replace the request. If you already sent the correction as a question and Planetary recognized a change, choose **Apply change** while the original is running. This issues a new request and can consume allowance. **Stop** cancels work on the node. It cannot reverse a disclosure or a completed action. Expand a finished answer for the startup wait and time spent in each stage. The first model reply can take longer after a restart or idle period.

In fully local conversations, the dispatcher sees the objective, confirmed target, latest exchange, saved draft and up to three initial confirmed notes attached to this project. The Doer can search additional confirmed project notes, up to two matches per lookup. The calculator handles simple exact arithmetic. The Local AI preset uses Gemma for model work. In all-local Custom you can also choose Qwen 3.5 4B. Only one local model stays loaded at a time. Switching weights can be slow and pauses quick questions while the Talker is unavailable. Expand the reply details for time, calls and tokens. Review the answer yourself. A model reviewing its own output can repeat a mistake. The working brief also contains a rule-based outline.

The local worker’s short-lived job state is separate from project history. The latest saved local exchange is also available on the next local request after a restart. Forgetting or expiring a source removes dependent local exchanges. Quick progress questions and intermediate reasoning are temporary. Use **Keep in project…** to review, edit and save a multiline draft of up to 3,200 UTF-8 bytes. The project keeps one such draft, marked unverified, for at most seven days. Replacing it does not extend the deadline. Forgetting a source clears its dependent draft. **Forget draft** removes the saved text. Only owner actions can create tasks or approve collaboration.

## Previous fictional workspace

Use **Planetary → Open Fictional Workspace** to return to the separate Inés workspace in a second window of the same app. Closing that window stops its service and leaves the personal node running. Reopening it creates a fresh session. Quitting Planetary closes both. Its records, sign-in and previous settings remain there. The examples below use its seeded documents and scripted participants.

1. Type “What is the minimum order for battery lamps?” and press Return. The fictional supplier quote and minimum total appear immediately. No category, success criterion or model is required. The initial result uses local word matching and existing calculations. It can miss relevant evidence. Expand **Private working brief** for the draft, wider source register and download.
2. Ask a follow-up or write the next action. With no planning provider selected, Planetary searches current confirmed notes available to this project. A follow-up stays temporary until you choose to keep it. Use **Add as task** to create a checkable item here, **Save private note** for a seven-day observation excluded from AI, or **Use as target** for an explicit success criterion. These actions accept a single line of up to 200 characters. Use **+ → Tell me what changed** for a confirmed fact or correction.
3. Try “Organize a marine acoustics pilot with a technician and a commercial partner” as a new project. Choose **Confirm this goal** if the objective itself is the target, or set a different one in **Plan**. Only the owner can confirm a target. This is still needed before requesting help or declaring success.
4. Choose **Ask a guest** and ask “Can you discuss a public pilot this week?” Review the exact question, edit if needed and send. Mira is a scripted, one-use guest on this computer. Her reply is temporary. **People** includes contributor sessions on a prepared node. **Plan** keeps the detailed tasks, evidence, checks and outcome controls.
5. Press ⌘N to start a second project. Press ⌘1 for **Today**, or ⌘K to find a project by its objective. Quit with ⌘Q and reopen. Saved objectives, success criteria, tasks and current notes survive. Drafts typed into the composer last only in this window. Guest replies and temporary provider suggestions are never replayed from an additional chat archive.

If a send loses its acknowledgement, Planetary checks for the corresponding request once. If delivery is uncertain, choose **Refresh conversation** and check for the reply before sending again. Refresh reads the current project without resending the message. Unsent drafts still last only in this window.

## Optional assistance

Open **Settings** with ⌘, or click the lock in the composer for **Assistance & privacy**. Try a local model if its files are present. ChatGPT opens the system browser for sign-in. Return to the app after authorization and check for the connection status. If you signed in through the earlier Mac app, close the fictional workspace window and choose **Use my existing Planetary sign-in**. This links the same Mac installation and account without copying its credentials or loading any of the earlier projects. Only one workspace can use that connection at a time. **Unlink this workspace** releases the connection. **Disconnect ChatGPT** signs both workspaces out of the linked account. A sign-in from a browser-only trial or a developer account is separate. [Review the limits](alpha-8.md#optional-connection-after-review) before any request. Use the personal-plan confirmation only on an eligible personal plan.

In the personal workspace, **ChatGPT** checks available models with OpenAI and uses a recent passing planning check for this account when available. If a check is needed, review the fictional test and approve it only if your plan permits. A passing result is scoped to the current account and model for at most seven days. Selecting a provider never runs a test or submits a project message by itself.

With a new connection, **Check and use ChatGPT** runs the sample and enables conversations on success. **Approve once** authorizes just the sample. With a recent passing check, choose **Use ChatGPT** beside the empty message box. Neither action sends a draft. If you have already typed a message, **Use ChatGPT and send** enables conversations and submits it. Cancel leaves a new draft in place without creating a project.

The saved choice applies to this account and model on this Mac. Check first that app credits are off and Planetary’s limit is below 100%. Planetary cannot verify those settings. Each send starts work using the included allowance. Longer jobs can consume appreciably more of it. Exact arithmetic can take zero calls. A role without a current check can require a fictional qualification. A failed check blocks that role. The node can finish the turn while the window is closed. **What’s shared? → Ask me each time** turns the saved choice off. Leaving ChatGPT mode or disconnecting also resets it. Model qualification and account authorization must still be current.

Click the lock and open **Inspect request** to see the message and eligible history. A question during work may include the active request. Roles can also receive specialist findings from this request. The conversation agent and subsequent work can use up to 12 recent exchanges in this project with the same model and registration. The context budget is 16,000 bytes, leaving space for role instructions, draft and review feedback within 24 KiB per call. **Send once** authorizes one agent turn without prior history. One-off exchanges remain visible here and stay out of subsequent requests. Public-only mode always uses a one-off declaration. Imported files, private notes, local replies, other projects and participant records are never automatically attached. A hidden or cancelled answer can still consume allowance.

The lock opens **Assistance & privacy**. Model checks, per-task controls and usage records are under **Advanced settings**. The earlier fictional workspace retains its separate per-task composer.

**Settings → Export & recovery** contains the private summary, encrypted backup, restore, revocation and workspace erasure controls. The unencrypted summary and downloaded project reports do not follow later deletions.

## Build and check

Use a prepared checkout with Node 24.15 or later in the 24 series, installed npm dependencies, macOS 14 or newer and a Swift toolchain with the macOS SDK. The build targets the architecture of the local Node executable. This local build is ad hoc signed. It has no Developer ID, notarization or public installer. Keep it on the build Mac. Redistribution requires separate review including runtime licenses.

```sh
npm run test:mac
npm run build:mac
# Check first install, replacement and rollback in an isolated folder
swift macos/install.swift --test
# With previously prepared, verified local model files
PLANETARY_TEST_MODELS=../models npm run test:mac
# With the prepared Chromium executable and models in ../models
# Real local Gemma and a simulated subscription in a disposable browser workspace
PLANETARY_TEST_MODELS=../models node --experimental-transform-types --test --test-name-pattern="personal composer" tests/eight-mac.cases.ts
```

The test opens two successive real AppKit windows using a disposable directory. A third launch verifies that opening the fictional window twice reuses its separate service and closing it leaves the personal service running. The test target intercepts browser launches, checks rejected destinations, cancels an actual local sign-in attempt, starts a fictional objective and uses loopback SMTP. It checks persistence after quit, temporary reply removal and zero inference. It does not test a live provider, paid access, physical mobile access, human participation or model quality.

The optional test runs two additional native windows in an empty disposable workspace. It closes the window during real Gemma inference, checks the service directly while hidden and verifies the returned draft in WebKit. It adds a fictional room name to the draft before saving. After a full restart it requests a welcome message without repeating the room name, checks for that name and forgets the draft.

The Mac interface also has a browser regression using a simulated native bridge and fictional provider. To exercise the same interface in the two-node collaboration test, use the [local rehearsal](alpha-8-dialogue.md) environment with both Resonance paths and run the following from the repository root.

```sh
PLANETARY_TEST_MAC=1 npm run test:alpha:8
```

With neither Resonance path set, the collaboration test uses a transport double. The peer always uses the existing contributor interface.

Quit Planetary with ⌘Q before updating. From the repository root run `npm run install:mac`. Open **Planetary** from your home Applications folder. The installer refuses to replace an open app or an unrelated bundle. It checks the signature and swaps the new bundle into `~/Applications/Planetary.app`. A build alone produces `macos/dist/Planetary.app.zip`. Leave this file compressed so Spotlight sees only the installed app.

The previous bundle goes to a ZIP under `~/Library/Application Support/Planetary/Previous Builds`. These archives contain application code only. They are separate from personal data backups. To revert a compatible update, quit Planetary and replace the installed bundle with the verified previous version. Keep only one unpacked copy.

The bundle contains the built interface, service code, Node executable and runtime dependencies. It runs without a terminal or development server. To reuse previously prepared model files, create a link once from the repository root before launching, if the destination does not already exist.

```sh
umask 077
root="$HOME/Library/Application Support/Planetary/Personal Node"
mkdir -p "$root"
test -d ../models && test ! -e "$root/models" && ln -s "$(cd ../models && pwd -P)" "$root/models"
```

If the personal model folder is absent, Planetary also checks the previous Mac Preview model path. The app checks the existing exp030 and exp041 layout and retains the engine's verification on use. A model file is never downloaded or packaged. The packaged app omits the Chromium companion simulation and workshop test launcher. ## Local contributor sessions

Finder uses a prepared **Local Network** folder beside the workspace. From the [local rehearsal](alpha-8-dialogue.md) environment, with trusted paths and matching pinned dependencies, prepare it once. Skip this step if configured. Keep the dependency directory available between launches.

```sh
umask 077
net="$HOME/Library/Application Support/Planetary/Local Network"
mkdir -p "$net"
ln -s "$RESONANCE_CHECKOUT" "$net/checkout"
ln -s "$RESONANCE_DEPENDENCIES" "$net/dependencies"
python3 macos/verify-node.py
```

The check runs the built node with a disposable home and two scripted participants, actual loopback Resonance transport, a free-form question, reply and withdrawal. Developer launch can also pass both paths directly. With a confirmed goal, open **People → Connect to this project → Ask a contributor on Resonance** and prepare a contributor view. Use **Show contributor file in Finder** and open the file in a separate browser profile on this Mac. Review each side separately. Only the approved messages enter the exchange. No remote discovery, real email delivery or public endpoint is enabled.

## Local boundary

The AppKit window hosts the project conversation interface over the existing owner service in a nonpersistent WebKit view. A private pipe delivers a fresh loopback URL to the window. The temporary HTML launcher is removed at startup. The child binds to 127.0.0.1 and shuts down when its input pipe closes. The app limits navigation to the owner page and sends only the sign-in destination with a loopback callback or the ChatGPT usage page to the default browser. Native confirmation and file dialogs support the existing review and export flows.

The owner store, recovery records and witness live in separate subdirectories of `~/Library/Application Support/Planetary/Personal Node` or `~/Library/Application Support/Planetary/Mac Preview`. They share one machine and failure domain. Keep that folder private. Removing the app preserves those files. Deleting the directory can lose work and invalidate backups. This preview does not automate migration, a second recovery destination or protection against a compromised Mac. System browser sign-in, actual backup file selection and restore need separate manual validation on the installed build. Continue to use the [existing recovery rehearsal](alpha-7.md#back-up-or-restore) in its own workspace.
