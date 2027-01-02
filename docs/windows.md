# Planetary for Windows

The Windows x64 desktop candidate uses the personal node, conversations, project storage, permissions, tool execution, background jobs and review screens from Planetary for Mac. This is a source candidate. Use fictional or public content until the release checks and a clean PC trial are complete.

## First use

On a supported 64-bit Windows 11 PC, install the [WebView2 Evergreen Runtime](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/distribution) if absent. For a verified release, download the Windows setup EXE and **all** its matching BIN files to one directory. Verify them against windows-sha256.txt. Do not mix versions. Run the EXE as your ordinary Windows user. No system Node, Python or .NET SDK is required for the packaged app. Keep the prior installer for rollback. Quit from the tray before updating.

- Open Planetary from Start. Closing the window keeps the node running. Click the tray icon twice to reopen it. Choose **Quit Planetary** to stop background work. Start it again after restarting Windows.
- Start a project in your own words. Use Ctrl+K for search, Ctrl+N for a new conversation, Ctrl+T for Today, Ctrl+Shift+S for the sidebar and Ctrl+, for settings.
- Use **Add context** for selected files. Short text and Markdown save directly. Check extracted text from CSV, TSV, DOCX, simple single-sheet XLSX or searchable PDF. Keep at most 32 KB per document. Scans, protected PDFs, formulas and multiple sheets are unsupported. Saving a document does not send its text to a model.
- The microphone starts a draft. Hands-free mode sends finalized text through the chosen AI route. Review uncertain wording. Interrupt playback or end the session at any time. Switching away stops voice. English and Spanish are the release targets. The system voice depends on installed Windows languages. Image text extraction uses the packaged English and Spanish Tesseract files offline.
- Review work in the conversation, **Tools & apps**, and **Actions**. Cancel work from its project. AI access never grants permission to contact another person or change a repository.

## Choose AI

Start without AI. In **Choose AI**, choose **ChatGPT** for a supported account. Complete sign-in in your browser and return to Planetary. Windows uses a separate connection. Do not copy Mac credentials. Confirm plan and credit settings independently before submitting any work.

For local inference, right-click the Planetary tray icon and choose **Set up local AI**. Allow 12 GiB of RAM and 5 GB of disk per model. Review the [Gemma terms](https://ai.google.dev/gemma/terms) or [Qwen model card](https://huggingface.co/Qwen/Qwen3.5-4B) first. Downloading contacts GitHub and Hugging Face. Quit and reopen after verification. Select **Local AI** for Gemma or **Custom** for Qwen. The x64 CPU worker uses the pinned llama.cpp build and checksums, runs offline and accepts requests over authenticated loopback. Before sending a request the node checks the process owning the server end of that exact connection. There is no automatic cloud fallback. The Windows worker does not have the Mac sandbox profile.

An independently configured server uses the existing OpenAI-compatible adapter. Set PLANETARY_PERSONAL_SERVER to an authorized address before desktop launch. The adapter expects /v1/models and /v1/chat/completions. A forwarded port can disclose data outside your PC.

## Storage and control

The current Windows account owns %LOCALAPPDATA%\Planetary\Personal Node. The public preview is separate. Windows DPAPI protects the workspace and ChatGPT keys separately. Other applications running under the same Windows account are within the trust boundary. Do not use shared accounts. Uninstalling the app leaves the profile in place.

Use **Export & recovery**. Keep the archive and code separately. The personal profile requires both local recovery records and rejects shared or redirected recovery locations, revoked archives and reuse. Restore into an empty compatible workspace. This workflow does not recover from loss of the complete Windows device. Copying the profile or installer is insufficient.

GitHub review uses the optional GitHub CLI in Program Files and your own authenticated GitHub session. No command strings supplied by a model are run. Outgoing mail is off by default. The tray’s **Outgoing email** command binds the relay password to its configuration and recipient list under DPAPI. Disconnect there to remove the relay. Each project must still authorize delivery. The optional synthetic loopback Resonance adapter needs Git for Windows with OpenSSL in Program Files, a trusted pinned checkout and its dependencies. The peer identities are temporary software identities. Windows device enrollment and Mac public-profile coding handoff are outside this build.

## Verify from source

Use a trusted checkout on Windows x64 with Node 24.19.0, Edge, WebView2, Windows PowerShell, PowerShell 7 and .NET 10 SDK. Run in PowerShell 7.

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run build
npm.cmd run windows -- --smoke --browser
node --experimental-transform-types --test tests/windows-recovery.local.ts tests/windows-loopback.local.ts
./packaging/windows/check.ps1
```

These checks use temporary profiles, synthetic data and no model downloads. The last command prints the staging path. A development build can run from that directory, without packaged speech assets. The fallback source launcher is `npm.cmd run windows`. Keep its private browser link out of screenshots and messages. Press Enter in its console to quit.

Follow [the release checks](releases.md) before distribution. The native bridge follows the [WebView2 security guidance](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/security) for origin checks, restricted navigation and a small set of typed operations. Verify sign-in, model execution, OCR, audio hardware, guest access, peer exchange and mail separately on a clean Windows PC. A synthetic browser or provider check cannot establish these.
