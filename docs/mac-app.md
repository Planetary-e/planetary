# Planetary for Mac · Alpha 8 preview

Open **Planetary** in your home Applications folder. Use fictional information only. Choose **Continue without AI** to create your first project. Try “Organize a marine acoustics pilot with a technician and a commercial partner” with a success criterion of “Identify a feasible joint rehearsal for the tidal archive demonstration”. Under **Ask a guest by test email**, ask Mira when she can discuss a public pilot. This is a scripted, one-use guest on this computer. Quit with ⌘Q and reopen to resume the project. Temporary guest replies disappear.

**Assistance & privacy** lets you change your choices. You can try a local model if its files are present. ChatGPT opens the system browser for sign-in. Return to the app after authorization and check for the connection status. The app has an independent workspace and requires its own sign-in. It never imports browser or developer credentials. [Review the limits](alpha-8.md#optional-connection-after-review) before any request. Use the personal-plan confirmation only on an eligible personal plan.

## Build and check

Use a prepared checkout with Node 24.15 or later in the 24 series, installed npm dependencies, macOS 14 or newer and a Swift toolchain with the macOS SDK. The build targets the architecture of the local Node executable. This local build is ad hoc signed. It has no Developer ID, notarization or public installer. Keep it on the build Mac. Redistribution requires separate review including runtime licenses.

```sh
npm run test:mac
npm run build:mac
```

The test opens two successive real AppKit windows using a disposable directory. The test target intercepts browser launches, checks rejected destinations, cancels an actual local sign-in attempt, starts a fictional objective and uses loopback SMTP. It checks persistence after quit, temporary reply removal and zero inference. It does not test a live provider, paid access, physical mobile access, human participation or model quality.

In Finder, copy `macos/dist/Planetary.app` to your home Applications folder. Quit before updating the app. The bundle contains the built interface, service code, Node executable and runtime dependencies. It runs without a terminal or development server. To reuse previously prepared model files, create a link once from the repository root before launching, if the destination does not already exist.

```sh
umask 077
root="$HOME/Library/Application Support/Planetary/Mac Preview"
mkdir -p "$root"
test -d ../models && test ! -e "$root/models" && ln -s "$(cd ../models && pwd -P)" "$root/models"
```

The app checks the existing exp030 and exp041 layout and retains the engine's verification on use. A model file is never downloaded or packaged. The packaged app omits the Chromium companion simulation and workshop test launcher. For a contributor rehearsal only, an operator can launch the executable with the same trusted `RESONANCE_CHECKOUT` and `RESONANCE_DEPENDENCIES` paths as the [local rehearsal](alpha-8-dialogue.md). The temporary contributor launcher is under `workspace` in the Mac data directory. Normal Finder launch needs neither. Resonance remains a separate checkout.

## Local boundary

The AppKit window hosts the existing owner experience in a nonpersistent WebKit view. A private pipe delivers a fresh loopback URL to the window. The temporary HTML launcher is removed at startup. The child binds to 127.0.0.1 and shuts down when its input pipe closes. The app limits navigation to the owner page and sends only the sign-in destination with a loopback callback or the ChatGPT usage page to the default browser. Native confirmation and file dialogs support the existing review and export flows.

The owner store, recovery records and witness live in separate subdirectories of `~/Library/Application Support/Planetary/Mac Preview`. They share one machine and failure domain. Keep that folder private. Removing the app preserves those files. Deleting the directory can lose work and invalidate backups. This preview does not automate migration, a second recovery destination or protection against a compromised Mac. System browser sign-in, actual backup file selection and restore need separate manual validation on the installed build. Continue to use the [existing recovery rehearsal](alpha-7.md#back-up-or-restore) in its own workspace.
