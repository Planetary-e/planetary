# Alpha 8 · Choose how to get help

This is the existing personal workspace with a short setup and a separate fictional owner directory. Start with your own decisions or ask for help with a particular job. There is no subscription requirement. Use only fictional information. Keep the launcher private.

## First objective

On macOS, the [local app](mac-app.md) opens this workspace in a dedicated window with a separate store. Skip the browser launcher step if you use the app.

1. Use Node 24 and the dependencies in the [local setup](local-network.md). On a new checkout run `npm ci --ignore-scripts`. On an already prepared checkout run `npm run alpha:8`. Open the private HTML launcher printed in the terminal on **this computer**.
2. Choose **Continue without AI**. Try “Prepare an inventory plan for a neighbourhood library”. Give a criterion such as “Every shelf has a counting date”. Start the objective, add a task and mark it complete only when you have done the work. Record an outcome after checking the evidence. Stop with Ctrl-C. Repeat the command with the same runtime to resume.
3. **Assistance & privacy** opens setup again. The device check reads operating system, CPU, memory, disk, accelerator hints and the known Planetary model paths. It does not search for accounts, scan a network, start a model or install files. Pick an existing resource and a job. Leave sharing off to stay on the computer. Choose a disclosure limit and save preferences before a remote test.
4. **Preview a short test** shows exactly what will be submitted. Every attempt needs a new approval. Compare a second fictional example before relying on a choice. The two examples differ. Repeating one is practice. Accept a recommendation or choose a tested alternative. Each choice affects only that job.
5. On an open project, write a minimal brief or copy just the objective, remove sensitive details and check the preview and destination. Never include a guest's message, contact history or private documents. The reply is an unverified suggestion. Check it, edit the next step and choose **Add to my tasks**. You can instead flag a mistake, which pauses this choice until it passes a new check. Nothing contacts anyone automatically.
6. Review usage and results under **Device, tests & usage**. Compare two alternatives on the second example to see a suggested change where justified. **Undo choice** restores the prior selection if there was one. An unavailable or failed selection remains paused. **Continue without AI** clears assignments and turns off disclosure. Disconnect a provider separately to revoke its session.

A summary of cost and timing is available per attempt. A question mark means usage was unavailable. The spending ceiling starts at €0. Larger ceilings record intent only. There is no paid API path. External controls still matter.

## Optional connection after review

The [provider assessment](alpha-8-providers.md) covers eligibility, supported requests and limitations. ChatGPT is experimental. The browser test uses a fictional provider. For a live trial the owner must first authorize it separately, approve the privacy notice and use an eligible personal account on a supported Unix host.

1. Choose **I use ChatGPT**, then **Sign in with ChatGPT**. If the browser blocks the OpenAI tab, select **Continue with ChatGPT**. If the link expires, choose **Cancel sign-in** and start again. Review the account and permissions on OpenAI's page. Close the sign-in tab and return to the original Planetary tab. While sign-in is pending, the visible tab reads the local connection status on return and every 2.5 seconds. Use **Check sign-in** if the status does not update. Model discovery and sending a prompt remain separate choices. A login without inference permission cannot run a job.
2. Check **Manage usage** in ChatGPT, disable credit use and set the specific Planetary app limit below 100%. If the control is absent or uncertain, stop here. Planetary cannot inspect or lock this setting. Never paste passwords or tokens into Planetary.
3. **Check available options** requests the provider's current list. Choose the narrowest suitable sharing option, save and try one fictional example only after checking the selected plan. Usage may count even when the response is rejected. Confirm the limit for every attempt. After restart request the list again. After exhaustion wait for a provider-confirmed reset before reconnecting.
4. Disconnect in Planetary. If revocation could not be confirmed, revoke at the provider too. Erasing a workspace forgets its local registration. It cannot revoke a remote account offline.

**If OpenAI reports an organization restriction**, the authorization page can stop without calling back. Planetary can only see a pending request in that case. Use **Cancel sign-in** here. A global administrator can review **Global settings → External access** and the **Use ChatGPT plan** policy identified by the provider. A workspace can show **Allowed** while the [organization policy](https://help.openai.com/en/articles/12289294-managing-your-tenant-in-admin-console) still blocks the app. A setting for all open-source software may affect more than this app. Retrying or buying credits cannot grant permission. The [provider guide](https://help.openai.com/en/articles/20001542-using-your-chatgpt-plan-in-other-apps-and-sites) distinguishes organization and individual limits. Do not attest to a personal-plan limit on a managed account. Continue manually or use an independently permitted personal workspace for fictional data.

Other services are explained as unavailable. For a **trusted no-billing personal server**, an operator can set `PLANETARY_PERSONAL_SERVER=http://127.0.0.1:8080` before launch. The operator must secure the endpoint or existing tunnel and verify the actual operator, retention, transit and billing. Select **My personal server** and explicitly request discovery. Only a fixed numeric loopback address, port and the OpenAI-compatible models and chat completion paths are supported. A forwarded port can lead off-device. No automatic LAN discovery, credentials or redirects.

## Ask someone for clarification

[Try one extra exchange](alpha-8-dialogue.md) when a contributor needs more detail before answering. Each participant can refuse or withdraw. The grant remains short and cannot authorize inference. A guest can contribute through ordinary test mail without any account. No real mail or booking is involved.

## Scope and recovery

The `alpha-eight` runtime is separate so upgrading the preview cannot rewrite earlier model assignments or ongoing trials. The existing project store, manual workflows, test mail, contact sessions and [backup controls](alpha-7.md#back-up-or-restore) remain available. Use `npm run alpha:8:recovered` for the separate destination. Credentials, assignments and usage evidence stay outside the portable project archive. Use the same private recovery configuration as the source. Keep earlier launchers separate.

The browser route uses a developer setup. A local Mac build is available separately. Windows hardware detection is preliminary. The ChatGPT vault requires Unix ownership and file permissions. A mobile-sized local browser does not establish physical phone access. Existing WhatsApp feasibility work remains independent. See [the decision](decisions/116-owner-assistance.md) and [measured limits](experiments/EXP-139.md).
