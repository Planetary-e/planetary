# Planetary for Mac · Alpha 8 preview

Open **Planetary** in your home Applications folder. Use fictional information only. One owner has a separate conversation for each project. No account or model is required.

## Try a project

1. Type “Organize a marine acoustics pilot with a technician and a commercial partner” and press Return. Shift-Return inserts a new line. The objective becomes the project title.
2. Answer the question about success with “Identify a feasible joint rehearsal for the tidal archive demonstration”. The initial plan uses local rules. Use **Plan** to change the criterion before outreach, manage tasks and checks, inspect context or review the outcome and download the brief.
3. Choose **Ask a guest** and ask “Can you discuss a public pilot this week?” Review the exact question, edit if needed and send. Mira is a scripted, one-use guest on this computer. Her reply is temporary. **People** shows other options for the selected project, including contributor sessions on a prepared node.
4. Choose **Project note · 7 days** in the message menu and record an observation. It is private to this project, unverified and excluded from AI input. For a confirmed fact or correction use **+ → Tell me what changed**. **Find in notes** searches confirmed ordinary project notes by wording. **Memory** also offers record inspection, forgetting and opt-in learning.
5. Press ⌘N to start a second project. Press ⌘1 for **Today**, or ⌘K to find a project by its objective. Quit with ⌘Q and reopen. Saved objectives, success criteria, tasks and current notes survive. Drafts typed into the composer last only in this window. Guest replies and temporary provider suggestions are never replayed from an additional chat archive.

## Optional assistance

Open **Settings** with ⌘, or click the lock in the composer for **Assistance & privacy**. Try a local model if its files are present. ChatGPT opens the system browser for sign-in. Return to the app after authorization and check for the connection status. The app has an independent workspace and requires its own sign-in. It never imports browser or developer credentials. [Review the limits](alpha-8.md#optional-connection-after-review) before any request. Use the personal-plan confirmation only on an eligible personal plan.

After testing and choosing a resource for a task, use the **Ask** option for that task. Write a self-contained brief. Check the exact request and provider before approving it once. Prior conversation, notes and participant messages are never attached automatically. A suggestion appears temporarily in the project. Open **Review suggestion** to edit and retain a step or give feedback. Selecting another project clears the suggestion.

**Settings → Export & recovery** contains the private summary, encrypted backup, restore, revocation and workspace erasure controls. The unencrypted summary and downloaded project reports do not follow later deletions.

## Build and check

Use a prepared checkout with Node 24.15 or later in the 24 series, installed npm dependencies, macOS 14 or newer and a Swift toolchain with the macOS SDK. The build targets the architecture of the local Node executable. This local build is ad hoc signed. It has no Developer ID, notarization or public installer. Keep it on the build Mac. Redistribution requires separate review including runtime licenses.

```sh
npm run test:mac
npm run build:mac
```

The test opens two successive real AppKit windows using a disposable directory. The test target intercepts browser launches, checks rejected destinations, cancels an actual local sign-in attempt, starts a fictional objective and uses loopback SMTP. It checks persistence after quit, temporary reply removal and zero inference. It does not test a live provider, paid access, physical mobile access, human participation or model quality.

The Mac interface also has a browser regression using a simulated native bridge and fictional provider. To exercise the same interface in the two-node collaboration test, use the [local rehearsal](alpha-8-dialogue.md) environment with both Resonance paths and run the following from the repository root.

```sh
PLANETARY_TEST_MAC=1 npm run test:alpha:8
```

With neither Resonance path set, the collaboration test uses a transport double. The peer always uses the existing contributor interface.

In Finder, copy `macos/dist/Planetary.app` to your home Applications folder. Quit before updating the app. The bundle contains the built interface, service code, Node executable and runtime dependencies. It runs without a terminal or development server. To reuse previously prepared model files, create a link once from the repository root before launching, if the destination does not already exist.

```sh
umask 077
root="$HOME/Library/Application Support/Planetary/Mac Preview"
mkdir -p "$root"
test -d ../models && test ! -e "$root/models" && ln -s "$(cd ../models && pwd -P)" "$root/models"
```

The app checks the existing exp030 and exp041 layout and retains the engine's verification on use. A model file is never downloaded or packaged. The packaged app omits the Chromium companion simulation and workshop test launcher. For a contributor rehearsal only, an operator can launch the executable with the same trusted `RESONANCE_CHECKOUT` and `RESONANCE_DEPENDENCIES` paths as the [local rehearsal](alpha-8-dialogue.md). The temporary contributor launcher is under `workspace` in the Mac data directory. Normal Finder launch needs neither. Resonance remains a separate checkout.

## Local boundary

The AppKit window hosts the project conversation interface over the existing owner service in a nonpersistent WebKit view. A private pipe delivers a fresh loopback URL to the window. The temporary HTML launcher is removed at startup. The child binds to 127.0.0.1 and shuts down when its input pipe closes. The app limits navigation to the owner page and sends only the sign-in destination with a loopback callback or the ChatGPT usage page to the default browser. Native confirmation and file dialogs support the existing review and export flows.

The owner store, recovery records and witness live in separate subdirectories of `~/Library/Application Support/Planetary/Mac Preview`. They share one machine and failure domain. Keep that folder private. Removing the app preserves those files. Deleting the directory can lose work and invalidate backups. This preview does not automate migration, a second recovery destination or protection against a compromised Mac. System browser sign-in, actual backup file selection and restore need separate manual validation on the installed build. Continue to use the [existing recovery rehearsal](alpha-7.md#back-up-or-restore) in its own workspace.
