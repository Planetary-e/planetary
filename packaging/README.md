# Public desktop previews

[Build 1225 downloads and checksums](https://github.com/Planetary-e/planetary/releases/tag/v0.12.1-preview.1225)

Use only public or fictional material. Do not share browser links. Leave existing private installations in place. If the OS blocks a download, stop. The Mac build has an ad hoc signature and no notarization. Windows setup is unsigned.

## Mac

For Apple silicon with macOS 14 or later, extract the archive to a separate folder. Open Planetary inside it. Use **Planetary → Install Public Workspace…**. See the [public workspace guide](../docs/alpha-12.md). The bundled guide may still name the prior archive. This is the public workspace, which omits private voice features.

## Windows

For Windows x64, run the per-user installer and open **Planetary Public Preview** from Start. Keep the console open while you use the workspace in your browser. Save work, press Enter in the console to quit, and close the tab. The browser may retain activity in history. Do not paste the local URL into another service.

Start with AI off. Create a fictional project, close the application, reopen it and check the project. This preview tests local persistence. Some interface text is shared with the Mac. Provider login, recovery, desktop handoff and model execution have no Windows qualification. No external outreach or device pairing is enabled. The workspace key uses Windows DPAPI for the current account. Losing that account can make the data unreadable. Uninstall through Installed apps. Uninstallation leaves the profile under `%LOCALAPPDATA%\Planetary Public Preview\Data`.

## Building

Use a clean checkout and Node 24.19.0. The [build jobs](../.github/workflows/platform-previews.yml) use the lockfile. On Windows the packaging script requires PowerShell 7, Windows PowerShell, and Inno Setup 6. Run it only on a disposable runner. It installs and uninstalls the preview and runs a temporary workspace through a save and restart. It does not test the Start shortcut or the interactive browser session. On macOS the workflow runs the native public smoke tests with temporary data and checks the archive.

The iPhone job compiles the local-only target using Xcode 26 without signing. It produces no end-user download. TestFlight requires a separate authorized Apple distribution process.
