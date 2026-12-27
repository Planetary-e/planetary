# One workspace across devices

[Decision 143](decisions/143-project-homes.md) defines the product direction. **Native companion v3** is a limited public and synthetic development preview. It uses a common SwiftUI project editor for local records and a separately authorized Mac project. The shipping Mac candidate still has its original capabilities. Do not enter private information, sign in, enroll a physical device or use a personal installation for this trial.

## Try phone-only projects

Open [Planetary.xcodeproj](../ios/Planetary.xcodeproj/project.pbxproj) in Xcode, choose an iPhone **simulator** and press Run. Use iOS 17 or newer. No account, Mac node or inference service is required by the local app.

1. Choose **New project on iPhone** and enter a goal such as “Make it easier for a developer to contribute”.
2. Record a decision under **Project updates**. Set the desired outcome, add a next step and mark it complete. Tap the step again to reopen it.
3. Create another project, close the app and reopen it on the same simulated device. Each project retains its own updates and progress, even if the titles match.

The local archive is inside Application Support. Writes request iOS complete file protection, atomic replacement and exclusion from device backup. There is no separate application encryption, export or phone recovery yet. Removing the app or simulator may lose this work. Do not treat simulator checks as hardware protection evidence. A damaged or incompatible archive blocks further writes. This first format allows 64 projects, each with 12 steps and 12 updates of up to 200 UTF-16 units. Unsaved drafts do not survive closing the editor.

## Work on the Mac from the same screen

The following trial runs on a development Mac with Node 24, repository dependencies, Xcode, the iPhone 18 Pro simulator, iOS 27.2 and the public Git object for commit `e5c863a759c4ae030e9be031f428a5dce4444a69`. In Finder open the repository's `ios` folder and double-click **Try Planetary.command**. The equivalent command is `bash scripts/seven-mobile-check.sh --interactive`. This separate temporary device and project expire after five minutes. The launcher removes both stores at exit. The ordinary Xcode preview has no Mac grant.

- With [Device Hub](https://developer.apple.com/documentation/xcode/managing-your-simulated-and-physical-devices-in-device-hub), select the newly created **Planetary Trial** simulator with the suffix printed by the launcher. Only this interactive mode creates a temporary simulator in Xcode's standard set. The launcher addresses its new UUID and removes it on normal exit. If interrupted during cleanup, check for that exact trial name. Other modes keep a separate disposable device set.
- Select **Planetary development** under **On your Mac**. The project already exists on the disposable Mac node. The same outcome, steps and updates editor writes through the home node. The phone can see the updates it created during this session. Earlier documents are outside this grant.
- Choose **Check public source**. This checks TSX syntax for top-level web components in the fixed public snapshot. The Mac can continue while you leave the project. Reopen the project to see the result or stop an active check. This check covers the pinned public revision. It excludes working tree edits, type checking and application behavior.
- **Review or change a label** opens the [source review](alpha-7-mobile.md#development-rehearsal) for a disposable copy. The separate Git and syntax checks there cover that specific patch.
- After a lost response, refresh and check the home state before submitting again. One-minute decisions are single use. Expiry or revocation of the overall grant stops the test worker. Phone-local work remains separate. Never send a local project to another node to resolve a failed operation.

## Boundaries and verification

The launcher provisions one synthetic control session for one selected project. It speaks to the Swift simulator via its temporary app container. The existing separate signing worker and mutually authenticated peer transport run on loopback. Temporary packets may exist outside the in-memory view during the test, including after an interruption. Only the test host may request the broader grant. The older companion cannot upgrade its own access. The controller cannot choose a shell command, repository, provider or additional Mac project.

Run `bash scripts/seven-mobile-check.sh --projects` for storage and integrated simulator checks, `--development` for the earlier standalone source review, and `node --test tests/twelve-phone.cases.ts` for denied actions and recovery behavior. The automated test drives Swift actions directly. Treat a successful run as software evidence only. Check both stores after relaunch and compare job cancellation with completion after client termination. All operations are deterministic and consume zero inference.

The dedicated Xcode project requests an offline-only unsigned device build when built without signing. The original default device target remains locked. Remote controls are excluded from both physical builds. Pending work includes physical enrollment and transport review, protected phone recovery, more than one hosted project, host-authorized creation, project migration, persistent conversation with models, open-ended development, tools and full Mac feature parity.
