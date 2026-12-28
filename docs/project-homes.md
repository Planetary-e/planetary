# One workspace across devices

[Decision 143](decisions/143-project-homes.md) defines the product direction. **Native companion v3** is a limited public and synthetic development preview. It uses a common SwiftUI project editor for local records and a separately authorized Mac project. The shipping Mac candidate still has its original capabilities. Do not enter private information, sign in, enroll a physical device or use a personal installation for this trial.

## Try phone-only projects

Open [Planetary.xcodeproj](../ios/Planetary.xcodeproj/project.pbxproj) in Xcode, choose an iPhone **simulator** and press Run. Use iOS 17 or newer. No account, Mac node or inference service is required by the local app.

1. Choose **New project on iPhone** and enter a goal such as “Make it easier for a developer to contribute”.
2. Choose **Save goal**. Record a decision with **Save note**. Set the desired outcome, add a next step and mark it complete. Tap the step again to reopen it.
3. Create another project, close the app and reopen it on the same simulated device. Each project retains its own updates and progress, even if the titles match.

The local archive is inside Application Support. Writes request iOS complete file protection, atomic replacement and exclusion from device backup. There is no separate application encryption, export or phone recovery yet. Removing the app or simulator may lose this work. Do not treat simulator checks as hardware protection evidence. A damaged or incompatible archive blocks further writes. This first format allows 64 projects, each with 12 steps and 12 updates of up to 200 UTF-16 units. Unsaved drafts do not survive closing the editor.

The original phone build saves goals and notes only. Its arrow did not start an agent. The revised labels describe that behavior. A project created on the phone stays there. Choosing an existing Mac project does not transfer anything from the local list.

## Work on the Mac from the same screen

The following trial runs on a development Mac with Node 24, repository dependencies, Xcode, the iPhone 18 Pro simulator, iOS 27.2 and the public Git object for commit `e5c863a759c4ae030e9be031f428a5dce4444a69`. In Finder open the repository's `ios` folder and double-click **Try Planetary.command**. The equivalent command is `bash scripts/seven-mobile-check.sh --interactive`. This separate temporary device and project expire after five minutes. The launcher removes both stores at exit. The ordinary Xcode preview has no Mac grant.

- With [Device Hub](https://developer.apple.com/documentation/xcode/managing-your-simulated-and-physical-devices-in-device-hub), select the newly created **Planetary Trial** simulator with the suffix printed by the launcher. Only this interactive mode creates a temporary simulator in Xcode's standard set. The launcher addresses its new UUID and removes it on normal exit. If interrupted during cleanup, check for that exact trial name. Other modes keep a separate disposable device set.
- In **Planetary · Temporary iPhone trial** on the Mac, choose **Improve the public Planetary workspace** or create a fictional project of your own. Select **Allow iPhone control**. The other project stays outside the session. The temporary Mac window uses a fresh encrypted store. It cannot open your installed profile, connect a provider or fetch repository updates.
- When **Ready on your Mac** appears, select **Open Mac project** under **On your Mac**. Check the title, set an outcome and add a step. Mark it done and watch the count change on the Mac. The phone can see the goal, outcome, owner steps and updates it created during this session. Earlier documents stay on the Mac.
- Choose **End control** on the Mac. A saved project change on the Mac or selecting another Mac project also ends the grant. For another session, allow control again, return to **Projects** on the phone and reopen the Mac project. Closing the trial window ends the entire rehearsal and discards both stores.
- Choose **Check public source**. This checks TSX syntax for top-level web components in the fixed public snapshot. The Mac can continue while you leave the project. Reopen the project to see the result or stop an active check. This check covers the pinned public revision. It excludes working tree edits, type checking and application behavior.
- **Review or change a label** opens the [source review](alpha-7-mobile.md#development-rehearsal) for a disposable copy. The separate Git and syntax checks there cover that specific patch.
- After a lost response, refresh and check the home state before submitting again. One-minute decisions are single use. Expiry or revocation of the overall grant stops the test worker. Phone-local work remains separate. Never send a local project to another node to resolve a failed operation.

## Boundaries and verification

The launcher starts the Mac workspace service and native WebKit shell with a compile-time trial entry point. The owner URL passes through a private pipe. Only this launcher injects the simulator connection. The Mac must authorize one selected project before the launcher completes synthetic pairing. The existing separate signing worker and mutually authenticated peer transport run on loopback. The Swift simulator exchanges packets via its temporary app container. A scope marker lets it clear a displayed project after revocation. The marker cannot authorize access. Temporary packets may remain after an interruption. The older companion cannot upgrade its own access. The controller cannot choose a shell command, repository, provider or additional Mac project.

Run `bash scripts/seven-mobile-check.sh --projects` for storage and integrated simulator checks, `--development` for the earlier standalone source review, and `node --test tests/twelve-phone*.cases.ts` after building the web workspace for denied actions and recovery behavior. The automated test clicks the Mac controls in WebKit and drives Swift actions on the simulator. It checks both stores after relaunch and compares job cancellation with completion after client termination. All operations are deterministic and consume zero inference.

## Ask the Mac agent in an isolated simulator

Run `bash scripts/seven-mobile-check.sh --agent` with the same prerequisites. This is an automated integration check. Neither the installed application nor the interactive source trial opens a real ChatGPT route to a phone.

The test creates two Mac projects and two phone projects. The Mac owner driver selects one project and grants **Allow Mac agent with ChatGPT**. Ordinary control cannot submit requests. The separate grant cannot edit a source file, change the provider, grant itself access to another project or approve a proposed action. The phone explicitly sends the selected goal, asks a follow-up and stops a third request. It displays the latest exchange. The Mac keeps the transcript and rebuilds eligible same-model history with the ordinary desktop dispatcher. A stopped request can already have consumed provider resources.

The scripted provider simulates model qualification and an existing continuing conversation approval. A cold model list requires an explicit check on the Mac. An account or model mismatch blocks the grant. The controller cannot sign in, authorize a model or enable ongoing sharing. The test verifies both saved turns after the Mac service closes, byte-for-byte preservation of the phone project archive during the session and a failed read after revocation. The separate host tests cover a late reply after revocation, expired approvals and a changed profile.

### Transport boundary

The agent trial uses [a native Swift test peer](../tests/phone-native.swift) on iOS Simulator 27.2. It opens a fresh loopback TLS connection for each request with Network.framework and verifies both channel proofs using CryptoKit. The same [Mac listener](../src/mobile-review.ts) enforces authority. The project packets do not use the older container bridge. The [test runner](../tests/phone-native.ts) is trusted for synthetic enrollment. It reads a newly generated public signing key and supplies a disposable TLS identity and Mac pins through the simulator container. The signing key stays in simulator memory. The file marker only signals availability and revocation. This is unsuitable for a real deployment.

The dedicated Xcode project can build a phone-local application. The original default device target remains locked. Both exclude remote controls. Before physical access, implement device-owned protected keys and mutual enrollment without the test runner, verify the private route and lock behavior, exercise lost-device removal, complete an independent security review and obtain explicit owner authorization. Do not forward the test listener. Verify actual ChatGPT usage separately. Project creation at a remote home, verified migration of existing phone records, phone recovery, open-ended development and full Mac parity remain open.
