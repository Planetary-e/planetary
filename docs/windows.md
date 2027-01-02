# Windows development trial

Planetary runs its personal node on the PC and opens the interface in your browser. This source trial is for developers using fictional or public content. There is no Windows installer yet.

## Start from a trusted checkout

Use Windows x64, Node.js 24.19.0 and Windows PowerShell with the desktop .NET Framework. Run these commands in PowerShell at the repository root as the Windows user who will own the workspace.

```powershell
npm.cmd ci --ignore-scripts
npm.cmd run build
npm.cmd run windows
```

Keep the console open. Start a project, press Enter in the console to stop the node, then run the last command again to reopen it. Closing the browser alone leaves the node running. Keep the private browser link out of screenshots and messages.

## Choose AI

You can start without AI. In **Choose AI**, select **ChatGPT** to see the sign-in flow for eligible personal plans. Provider access depends on the account. Automated checks use a synthetic provider and never sign in to a real account.

For an existing, trusted OpenAI-compatible server, set the following in the same PowerShell window before launch. Substitute the server's port.

```powershell
$env:PLANETARY_PERSONAL_SERVER = 'http://127.0.0.1:8080'
npm.cmd run windows
```

Use Custom settings to review the available models. The adapter expects /v1/models and /v1/chat/completions. A forwarded port can send data off the PC. Never assume a model is private just because it has a loopback address.

## Limits

The workspace lives under `%LOCALAPPDATA%\Planetary\Personal Node`. Windows DPAPI protects separate project and sign-in keys for the current Windows user. It does not isolate programs running as that same user. Copying these files to another computer is not a recovery procedure.

Before distribution, verify native model setup, voice, authorized outreach, peer enrollment, recovery and integrations on Windows. Test a real eligible account, then installation, upgrade and removal on clean Windows PCs. Follow [the release policy](releases.md). Keep this trial out of public downloads until those checks pass.

For a disposable smoke test on a machine with Edge, run `npm.cmd run windows -- --smoke --browser`. It uses a temporary workspace.
