# Alpha 7 · Native companion rehearsal

[Native companion v3](project-homes.md) adds a project list, offline phone storage and a Mac project editor. The original workshop and source checks below remain separate regressions.

Use fictional and approved public material only. Physical access remains locked. The [Alpha 6 desktop companion](alpha-6-mobile.md) can review one saved synthetic project on the computer.

## Development rehearsal

**Native companion v2** adds a simulator-only development session. The acceptance target is one owner using Planetary throughout, from the first request to reviewing the result. The current slice can search and change static JSX labels in one public Mac source file. It cannot yet solve an arbitrary development task or work from a physical phone.

From the repository on a Mac with the prerequisites below and public commit `e5c863a759c4ae030e9be031f428a5dce4444a69` available locally, use `bash scripts/seven-mobile-check.sh --interactive` for the manual rehearsal. Open **Planetary development** and choose **Review or change a label**. A fresh simulator, project and copy of `web/mac-workspace.tsx` last for five minutes. Do not enter private information. The launcher removes the disposable project and copy on exit.

1. In Planetary, type **Find “project”** to locate static labels. The summary includes up to three source locations.
2. Type **Change “New project” to “Start a project”**. Review the changed lines and expand **Full patch**. Revise by submitting a new change or choose **Discard**. The checks cover TSX syntax and Git applicability only.
3. **Apply to test copy** checks and applies the patch to the disposable file and stores the patch as a project document. **Undo change** reverses the most recent edit. Refresh after an interruption or expired view. Reopening the client during this session can retrieve the current review. Quitting the host loses the session.

The Mac launcher supplies synthetic pairing. The simulated app exchanges bounded JSON packets through its temporary container with the test driver. A separate worker holds the client identity and uses the existing mutually authenticated loopback transport. No phone network session or device enrollment was tested. Only this launcher supplies the source tool. Ordinary companion grants cannot activate it. Every decision is tied to one current project snapshot, source review and short-lived revision. No shell text, arbitrary file paths, submitted patches, provider or GitHub writes are accepted.

For automation run `bash scripts/seven-mobile-check.sh --development`. This compiles a test-only driver into the simulator target, searches, proposes, captures the review, terminates the app, reopens it, compares the restored proposal, applies it, checks the file, undoes it and reopens the encrypted store. The driver invokes the Swift actions directly. The manual build omits automatic approval. No model participates. The source operation is hand-written. It cannot run project tests or cancel in-flight coding jobs.

Before physical pairing, separately review device identity and key custody, network transport, enrollment, lock state, expiry, revocation, project selection and lost-device recovery. Require explicit owner authorization before enabling access. The next development acceptance test needs a real model-driven issue, bounded code execution, visible progress, interruption, cancellation and regression evidence inside Planetary.

## What runs

**Native companion v1** is an offline SwiftUI rehearsal of a decision in one selected project. Open a workshop, confirm what would count as success, add a personal task, mark it complete, undo it and hide the project. The [SwiftUI screen](../ios/Planetary.swift) uses an in-memory fictional workshop. Changing the criterion hides task controls until confirmation. Its fixture cannot decide holds, contact people or modify a desktop project. Closing the app loses practice changes.

The [Swift client](../ios/Companion.swift) shares a four-command contract with the existing [review service](../src/mobile-review.ts). A separate executable drives the same Swift code against real Planetary checks using local test pipes, a temporary encrypted owner store and artificial time. There is no model call. The test verifies a changed criterion and reversible task decisions. It checks denial after concurrent edits or revocation and reopens the encrypted store. The owner service rejects a criterion that would put the project on hold. The practice fixture does not replicate that policy.

**Physical access is locked at compile time.** The app's physical target compiles only the unavailable screen. The project client and workshop code are excluded. There is no runtime switch, remote endpoint, signing account, credential import, notification, pairing code, desktop token or external service. No code change in this preview enables the desktop service to accept off-machine traffic.

## Reproduce

Use the repository's Node 24 dependencies and the Apple developer toolchain already on the Mac. The host checks use Swift 6. The two builds require Xcode with iOS and iOS Simulator SDKs. The optional simulator run requires the iOS 27.2 runtime and iPhone 18 Pro device type.

```sh
node --test tests/seven-mobile.local.ts
bash scripts/seven-mobile-check.sh --compile
bash scripts/seven-mobile-check.sh --simulator
```

The [build script](../scripts/seven-mobile-check.sh) links an unsigned physical-target binary in temporary storage and checks its symbols for simulator types. It separately builds the simulator app. Only the simulator option creates a fresh private simulator set, installs and launches the app there, checks that a screenshot was produced, terminates it and exercises the Swift driver. The script cleans the temporary set on normal exit. A host crash can leave temporary files. Do not select an existing device or use a personal account.

## Observed results

On the development Mac, Swift 6.4.2 and the iOS 27.2 SDK compiled both targets. The unsigned physical build passed the exclusion check. An iPhone 18 Pro simulator displayed the fictional project start screen. The Swift driver passed all three groups on macOS and again inside that disposable simulator. These covered owner edits and restart, malformed or replayed replies, and lock or time invalidation. The simulator driver ran through local test pipes separately from the SwiftUI launch. No taps, physical phone, radio outage or independently authenticated enrollment were tested.

## Alpha 9 update

The Swift client now pins a random project-session identifier alongside its title check. A new review session for an identical title is rejected after the first view. This narrows the risk identified below. It cannot authenticate the bootstrap or enroll a phone. The original findings follow.

## Review and remaining gates

Independent code review reproduced an old revision displayed after a newer one, and a change of project within the same client. The client now rejects any previously accepted revision within its bounded session, pins the first goal's digest and requires a fresh client after 128 accepted views. That digest does not authenticate a project or distinguish two projects with identical titles. Only a separate, authenticated project grant could do that. The client discards displayed content and outstanding requests on lock. The in-memory practice fixture, comparison digest and replay identifiers remain until app termination. No erasure or screenshot-protection guarantee is made.

The tests exercise permission checks and a native serialization boundary. They do not authenticate a physical device or demonstrate that a person saved time. The principal threats still include a wrong or lost device, a forged node, replay across sessions, unauthorized projection of source material, background snapshots, unexpected retries and a lost acknowledgement.

Before any physical trial:

1. Independently review identity provisioning and revocation. Replace trusted same-computer bootstrap with explicit confirmation of both identities and a single-project grant. Evaluate [Apple device key protection](https://developer.apple.com/documentation/security/protecting-keys-with-the-secure-enclave) and [server identity verification](https://developer.apple.com/documentation/Foundation/performing-manual-server-trust-authentication). Prove interoperability with Planetary's [pinned peer channel](../src/peer-tls.ts) and [channel-bound signatures](../src/channel-proof.ts). Key storage alone cannot demonstrate that interoperability. Keep activation blocked if equivalent protection is unavailable.
2. Review one owner-controlled private route without public ingress. Validate network permissions against [Apple's local network privacy guidance](https://developer.apple.com/documentation/technotes/tn3179-understanding-local-network-privacy). A route must not confer project authority. Do not expose a desktop launcher.
3. Obtain explicit owner authorization after the security review. Start with disposable participants. Test a wrong phone, a second device, removal, network interruption, app suspension, clock changes, loss of a receipt and revocation during reconnection. Verify actual snapshots, backups, logs, accessibility and [inactive scene handling](https://developer.apple.com/documentation/SwiftUI/ScenePhase/inactive). Require a new read after an uncertain action.
4. Assess the signed build, transport, permission boundaries and deletion together before seeking separate consent to consider any non-fictional material.
