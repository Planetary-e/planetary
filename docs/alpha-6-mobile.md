# Alpha 6 · Private companion

**Synthetic loopback preview only.** A browser acts as the companion display. A separate local client talks to the personal node over an authenticated connection. The [running service](alpha-6.md#one-running-service) keeps its encrypted synthetic owner workspace. A disposable signing worker holds the device identity. A separate regression fixture uses a temporary owner as well. There is no physical iPhone connection, remote listener, real owner data or cloud inference.

## Use a saved project

Choose **Connect to this project** in the owner window. The [live companion](../scripts/live-companion.ts) shows a short code in the companion window only. Read it and confirm from the desktop. An accepted task change persists in the same store and invalidates outstanding desktop approvals. The desktop checks for changes while the session is visible. Revocation targets this session even if a companion change just arrived. A stale revocation cannot affect a later device. Neither pairing nor device identity persists across restart.

## Try a decision with a disposable owner

Use the repository's Node 24 installation, OpenSSL and Playwright Chromium. From a terminal on the development Mac, run the following command in Planetary.

```sh
node scripts/alpha-six-mobile.ts --synthetic-only
```

1. Check that the six digits on the companion and in the terminal match. Read the scope on the terminal. Type the matching code there within 90 seconds to approve one workshop project. Press Return without a code to cancel.
2. Select **Open project**. Enter “A wheelchair-accessible venue” and confirm. Review the host access check. Mark it done, add “Ask about quiet space” and hide the project. Nothing has been sent to the host.
3. Reopen it. Undo the first completion. Correct the success criterion. Marking a task done records your own decision. It cannot certify delivery or close the project.
4. Press Return in the terminal to revoke the session. The session ends automatically after five minutes. Closing the preview removes the disposable runtime in normal operation. Start again for fresh identities and a fresh workspace.

Use fictional details only. If the screen locks or the connection is interrupted, read the current state before repeating an action. A completed change may survive loss of its acknowledgement. No action is automatically retried.

## Boundary under test

**Private companion v1** lets one approved client review a single selected project. [The owner process](../scripts/alpha-six-mobile-node.ts) uses [the existing encrypted store](../src/first-store.ts) and objective service. It exposes the goal, success criterion, owner-added tasks and review metadata. Private sources, other projects, generated plans, model settings, contact details, mail, inference and outreach approvals remain outside the projection. Projects with unresolved conflicts, generated drafts, accepted learned steps, replies or holds are excluded. The isolated fixture starts with a clean workshop and an unrelated objective. The live route exposes the same limited projection for a selected eligible synthetic project.

[The launcher](../scripts/alpha-six-mobile.ts) uses trusted local process communication to exchange public certificates, the confirmation code and an ephemeral port. The owner pins the companion after confirmation. The code only confirms the synthetic pairing. A code alone cannot authenticate a network request. The terminal and client launcher share a trust boundary. This does not test enrollment over an untrusted link. Normal browser requests are intercepted inside [Playwright](https://playwright.dev/docs/api/class-browsercontext). Only the packaged page and script load. The main frame calls a narrow client binding. No desktop bearer, private key or authentication token is placed in a URL, cookie or browser storage.

[The review service](../src/mobile-review.ts) reuses the [peer TLS listener and client](../src/peer-tls.ts), fresh pinned identities and existing channel proofs for each request. The only listener binds to `127.0.0.1`. The client has no route parameter. A view revision expires in at most one minute, at the end of the session or upon earlier workspace expiry. Replacement reads invalidate prior approvals. The node checks project, state digest, scope, cancellation and both elapsed and wall time before committing. A correction that would put the project on hold is rejected before saving. Handle a stop decision in the full workspace. Hiding the client or losing connectivity clears the local grant and display. Reconnection requires a fresh read. Session termination closes the listener and removes the owner pin.

**Threat limits.** The tests exercise an unpaired peer, stale or concurrent decisions, an unavailable node and unauthorized commands. Both processes run under the same Mac account. Temporary software device keys live outside the repository. The persistent owner vault and its key share a local account. An attacker controlling that account, browser, launcher or operating system is outside the tested boundary. A crash may leave files. A viewer can copy displayed details. Revocation cannot recall those details, scrub screenshots or undo committed actions. An offline client cannot instantly notify the node to invalidate a revision. The trusted client discards it locally and the node independently enforces expiry. Network timing, terminal scrollback and host-level logging remain observable.

## Reproduce the checks

```sh
node --test tests/alpha-six-mobile.local.ts tests/live-companion.local.ts
```

Use the existing Playwright Chromium installation or set `CHROMIUM_PATH` to an approved local executable. The five original checks and four live companion checks passed on the development Mac with Node 24.19. A 375 × 812 Chromium interaction confirmed the criterion and recorded, reopened and reversed a task through the actual owner process. Separate checks verified persistence across encrypted store restart, mismatched and missing identity, pin removal, wrong code, replay, time rollback, concurrent edits, grant expiry, forbidden commands and cancellation. The tests use simulated clock changes for expiry and a browser offline event for interruption. No physical radio outage or human effort was measured. Zero model calls were required.

Independent review found an approval that survived hiding the page and a rejected correction persisted before a hold. The client now invalidates its outstanding revision on lock and the node validates the proposed view before writing. Both cases have regression coverage.

## Before the first iPhone trial

1. Obtain a separate security review and explicit owner approval for a private physical test. Keep all current launchers on loopback. Do not forward ports or copy desktop credentials.
2. Evaluate a native iOS companion with [Secure Enclave device keys](https://developer.apple.com/documentation/security/protecting-keys-with-the-secure-enclave) and [server identity verification](https://developer.apple.com/documentation/Foundation/performing-manual-server-trust-authentication). Test compatibility with the existing peer identity and channel-proof requirements. A desktop software key cannot demonstrate iOS hardware protection. Keep the route disabled if equivalent protection is unavailable.
3. Review a private authenticated device route with no public ingress. Replace trusted IPC with independently verified enrollment and explicit device removal. Exercise a second device, wrong owner, lost phone, background snapshots, backups, device lock, dropped acknowledgements and revocation during reconnection.
4. Repeat the same small decision with fictional data on a physical iPhone. Inspect device storage and logs, reproduce revocation and review the resulting owner record independently. Any use of real information needs separate authorization.
