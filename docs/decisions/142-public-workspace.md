# 142 · Start daily work with a separate public workspace

27 December 2026 · Mac candidate · Extends [141](141-writing.md)

## Readiness audit

Reviewed the main line through e5c863a and the bundled interface with an empty profile. The installed archive comparison concerned executable assets only. Both pre-release builds reported 0.8.0 (1). In the installed app 181 tracked runtime files matched and 15 differed. Two newer modules for writing and tool views were absent. The pre-existing local ZIP matched all 213 tracked files checked. These counts cover different packaging sets. The installed workspace interface could start an offline project and lacked the current Tools & apps entry. No owner profile was opened.

- **P0.** Ambiguous installed version, missing portable tool state and the dependence on surviving witnesses make this unsafe for the only copy of personal work. Preserve the old installation. Offer a separate public collection and never carry execution authority.
- **P1.** Make the latest changes visible, save project observations without AI, make source selection and recovery accessible, and resume after quitting.
- **P2.** Exercise longer retention for eligible tools, selected document extracts and scheduled public reads. Capture the reason to return before expanding automation.
- **P3.** Test broader inference routing, full Office fidelity, redundant recovery stations and physical devices independently.

## Scope

Build the existing Mac application with DAILY. Give it a new data root and explicit version. Keep the same single-instance check. Do not mount previous workspaces, credentials, the personal mail outbox or a local network. The server rejects contact, pairing, test letters, guest invitations, general scheduled jobs, outreach and general web search. The normal preview retains these capabilities. A daily read is a dedicated fixed source in the existing node, because accepting arbitrary URLs, model-built queries or queued jobs would exceed this grant.

Today receives only public commit subjects, identifiers, times and pull request status. Two size-limited requests, redirects denied, at most 20 seconds, one local morning for up to seven days per grant. The timer claims its slot before reading. Closing the window keeps the node available. Quitting stops the timer. The worker stores a small encrypted local comparison, never a repo credential. Explicitly saved copies are ordinary project documents. A draft can use identifiers and statuses. Treat titles and pasted documents as untrusted. External links open in the system browser only on an explicit click on a narrowly allowed source.

[EXP-171](../experiments/EXP-171.md) makes direct output the quality reference. Keep the [limited writing route](141-writing.md), normal verification and existing owner selection. No model is necessary for the new reads, notes, file extraction, recovery or approved tool execution. Avoid synthetic provider fallback. This release adds no model qualification or orchestration policy. The candidate does not inherit local model paths or personal server configuration from a prior installation.

## Recovery boundary

The [phone project trial](143-project-homes.md) does not inherit Mac recovery. The phone-local store has a separate format and no portable recovery yet.

Use the existing authenticated encryption and owner database. Public v1 is a separate, owner-held format. An offline reader on a new computer cannot know the newest valid snapshot or what was deleted elsewhere. A file and its independent random code can recover old public text forever. Treat both as sensitive. Keep the witnessed recovery path and stale-archive rejection for the older workspace. Never convert between these trust models implicitly.

A strict projection includes eligible owner material, up to two inert summaries and a subset of the execution ledger. Include saved software and prior versions, compatible references, usage and restrictive project limits. Prune expired records and missing dependencies. Drop jobs, invitations, approvals, routing, provider context, suggestions, guest contributions and contact identifiers. The [owner guide](../alpha-12.md) lists exclusions. The destination keeps its own briefing and provider choices. The preview binds the reviewed bytes and current projection to a short-lived ticket. Reject incompatible formats without writing. Commit projects and ledger in one transaction at an empty destination. Import cannot activate a tool. Records require validated structure and explicit approval. Executable programs need an explicit sandbox trial with two matching results and separate acceptance. The owner still judges the example.

Only eligible direct public tools can be kept for a year by explicit choice. Source removal and earlier expiry continue to win. Never extend a relationship grant this way. Preserve the old version and reader for rollback. Future versions need an explicit read-only decoder, fixture verification and transactional migration before writing. A future independent station can witness a monotonic revision and revocation history for private material. Replicate encrypted content only to separately accepted devices, with fresh local authorization on each. Neither feature is part of portable v1.

## Build 1203 · Public format 2

Today shows unfinished owner steps across projects only in the desktop projection. A saved decision is a dated observation. It does not confirm itself, contact anyone or select a provider. Daily mode requires an explicit model choice even when local resources are detected. A normal quit checks for unfinished messages or active work. A forced exit can still lose a draft.

The installer stages the running bundle in the owner’s Applications directory, checks the signature and moves the new folder exclusively. The signature checks local integrity. It cannot prove publisher identity. The upgrade test seeded the prior packaged node and opened its disposable profile in the new native app. The separate public folder is shared by public builds. Earlier personal previews retain their own storage.

Portable recovery v2 reads public v1 in memory. Up to 32 short-lived summaries may carry owner learning evidence and fictional contact descriptions. No active relationship record, provider choice or model training input is restored. Eligible follow-ups retain source fingerprints and original expiry. Inferred labels return to review. A saved rule must pass a new trial and a distinct adoption decision. Active owner-created analysis formulas require surviving transcript provenance, two distinct examples with known results, then separate approval. Neither signed imports nor previous calculations carry over. The tests reject missing or revoked sources, invalid formulas, incorrect answers and stale approvals. A second backup can retain an untested recovered formula. This changes neither the independent witnessed format nor the limits of an offline archive.

## Release gates

A. Public or fictional work only. Check version, offline save and restart, source attribution, briefing opt-in and stop, then download and verify a recovery file before relying on continuity.

B. Keep private usage off pending explicit permission, independent review of local keys and deletion, recovery of eligible private relationships and learning, version migration and protection against stale offline content. Test a real secondary device and release signing before broader distribution.

C. Require separate approval after sender, recipient, consent, expiry and withdrawal checks. Keep ordinary email, guests and Resonance available in their existing test paths. WhatsApp onboarding and interoperability remain independent.

D. Test independent owners, voluntary adoption, capability inspection and removal before wider distribution. A scripted email participant establishes no evidence of human adoption.

## Reproduce

From a clean checkout with Node 24, dependencies and Chromium installed, run the following. On macOS use the native commands with model test flags unset.

```sh
python3 scripts/check.py
npm run build
npm test
npm run test:alpha:12
npm run integration
npm run test:daily
npm run build:daily
```

For the optional compatibility test, keep the exact local build 1202 archive under macos/dist and run `node macos/build.mjs --daily --test --upgrade-from-1202` after the web build. The test verifies its pinned hash and opens only a temporary profile.

The packaged smoke test uses temporary homes and a separate build. WebKit downloads an encrypted file, the test removes its disposable source profile and the installed copy restores and reopens the project. Window visibility, the file panel choices and the response to the preview are simulated in the test build. An initial run timed out because the hidden window correctly withheld the recovery code. The regression checks that hiding the page clears the displayed code. The production build has no test file chooser or confirmation handler.

The browser test independently exercises download verification, source loss and restoration. The portable tests exercise transactional rollback, malicious changes, expiry and suspended software. The read-only GitHub tests use a fixture. The week of actual owner use, new device, reboot, subscription quality, public distribution, and private release remain unverified.
