# Alpha 7 · Reasoning together

Read [the findings and limitations](experiments/EXP-129.md). This is a fictional local study. No real contacts, subscriptions or remote listeners. The [prospective protocol](alpha-7-protocol.md) and [operating choices](alpha-7-run.md) precede execution. Keep [EXP-128](experiments/EXP-128.md) intact. A good answer on a repeated exercise is development evidence only.

[EXP-130](experiments/EXP-130.md) compares checking a finished draft with solving the job afresh. Both quick and higher-effort checks missed a wrong total. See the [matched experiment and reproduction steps](alpha-7-context.md).

[EXP-131](experiments/EXP-131.md) compares the same tasks with Astra high in isolated research sessions. The workspace below remains local.

## Back up or restore

Use only fictional work. No model or provider account is required. This preview moves your objectives workspace once. It retires the original launcher, including access through it to anything you left behind. Keep any other work you need separately. Use a disposable workspace for this walkthrough.

**Upgrading from v1?** If the original still has an outstanding backup, use the earlier build (`3ee46a9`) on the trusted original with its current recovery folder. Choose **Revoke backup** before upgrading. An older file cannot prove that it is current. The new build rejects it and refuses to open a workspace still tied to it.

1. With dependencies installed, start this disposable rehearsal on macOS. Keep the same terminal for both launchers. These temporary directories can disappear.

   ```sh
   export PLANETARY_RUNTIME="$(mktemp -d /private/tmp/planetary-runtime.XXXXXX)"
   export PLANETARY_RECOVERY_WITNESS_DIR="$(mktemp -d /private/tmp/planetary-witness.XXXXXX)"
   npm run alpha:7
   ```

2. Open the private launcher. Start a fictional objective. Choose **Back up or restore** and **Choose notes**. Clear any notes to leave behind. Review text you copied into tasks separately.
3. Leave the checkbox clear for a fixed snapshot. To include later manual tasks and checkmarks, select **Keep task updates for currently open projects**. Neither choice adds later notes or new projects.
4. Choose **Create encrypted backup**. Save the code separately before selecting **Download encrypted backup**. The code hides after two minutes or when you leave the tab. Add and complete a task. Check the backup status. Switching projects preserves it. A correction, withdrawal, change in permission or other sensitive edit can retire it. To change the scope or replace a lost file or code, use **Revoke backup** on the original and make another.
5. Stop the original with Control-C. Run `npm run alpha:7:recovered` in the same terminal. Open the new private launcher and choose **Back up or restore** before entering anything. Select the file, enter the code and choose **Review backup**. Check the date, project and note counts and any changes. Cancel if you need newer work. Confirm only when ready to retire the original.
6. Reopen the destination with `npm run alpha:7:recovered` and the same settings. Check the project and task. Only the opt-in version should show the later checkmark. AI starts off. Pair again before using any device. Make a fresh backup.

### Where the records live

The original and destination stores are `alpha-six` and `recovered-owner` under the runtime root. Both use its `owner-recovery` folder. The separate safety record defaults to `~/Library/Application Support/Planetary/recovery-witness` on macOS or `~/.local/state/Planetary/recovery-witness` elsewhere. You can set `PLANETARY_RECOVERY_DIR` and `PLANETARY_RECOVERY_WITNESS_DIR` before starting either node. Use separate absolute owner-only directories outside the repositories without symbolic links. Keep the safety record outside the runtime and its snapshots. Never synchronize these directories between writers.

If the recovery folder is missing or out of date, reopen the **current original** with the same settings first. It can repair the folder when the separate record agrees. Close the original and review again. If the original is gone, both current records are required. Losing the safety record can also block the protected original. Do not restore both records from an earlier disk image. That can undo revocation. See [Decision 114](decisions/114-recovery-continuity.md) and [the tests](experiments/EXP-137.md).

## Recovery after device loss

**This computer only** remains the default. It requires the two local records above. Choose the [hardware option](decisions/115-hardware-recovery.md) before loss to recover without them. The file and code alone are insufficient in either mode. A previous local backup cannot be converted after losing the source.

For the safe local rehearsal, run `npm run test:recovery:hardware` with the [existing Mac and Linux prerequisites](experiments/EXP-138.md#reproduce-locally). It creates a disposable emulated station and restores into a second Linux container. No remote login or permanent TPM change is needed.

### Owner workflow with a configured station

1. Use fictional information. Keep the station on an independently controlled machine. Ensure you have an independent way to reconnect after losing the original. Revoke any existing software backup in its original configuration before switching.
2. With the private station socket configured, launch `npm run alpha:7`. Check for **Hardware recovery station** under **Back up or restore** before creating the file. Keep the file and code separately off the source computer. The station must be available to reopen, read and change the protected workspace.
3. After loss, disable the old device's access to the private channel and retire its unrelated credentials separately. On a replacement, set an empty private runtime and connect to the **same** station. Run `npm run alpha:7:recovered`, select the saved file and enter the code. Review and confirm once. Reopen this destination to verify the result. Inference starts off. Pair devices and peers again.
4. If interrupted, reconnect and restart the **same** workspace before taking any other action. Do not initialize a new station or start a competing restore. If a sensitive edit is interrupted, verify that it took effect before assuming revocation succeeded.

### Operator configuration for a future physical trial

Physical deployment is unverified. It requires a separate review and explicit authorization. The Linux service requires Python 3, system TPM2-PyTSS and cryptography, a dedicated OS account, authorized access to `/dev/tpmrm0` and the [supported owner hierarchy](local-network.md). The dedicated NV index `0x015001A7` must be free. Initialization changes persistent TPM state. The service never initializes on startup, frees another index or clears a TPM.

For an approved trial only, create an empty absolute private records directory and private parent outside both repositories, each mode 0700, without symbolic links. The one-time administrator entry point is `/usr/bin/python3 -I -B scripts/recovery-station.py initialize-015001a7 "$RECORDS"`. Start the service with `/usr/bin/python3 -I -B scripts/recovery-station.py serve "$RECORDS"`. It listens on the Unix socket `$RECORDS.sock` under the same private parent. Keep the records and TPM together.

Set `PLANETARY_RECOVERY_STATION` to an absolute, owner-controlled Unix socket in a private directory on the client. A separately managed, authenticated [OpenSSH Unix socket forward](https://man.openbsd.org/ssh.1#L) is one deployment option. Planetary never starts a tunnel or public listener. Validate host identity, account isolation and replacement access separately. Protect the current record directory against loss. There is no recovery path after loss of both station and owner node.

## Try it in your project

The [all-local comparison](experiments/EXP-134.md) fell short of the mixed network on two collaborative jobs. A local-only choice stays local. Run `node scripts/seven-parity.ts` to inspect the archived results without sending any requests.

The [mixed subscription study](experiments/EXP-133.md) used [separate research commands](alpha-7-routed.md) on fictional data. Opening this workspace does not use a subscription.

To see the [new comparison](experiments/EXP-132.md) offline, open **How I get help → What can my settings handle? → Reasoning → Plan work and answer follow-ups → Compare models on new examples**. The four examples cover writing a finished draft with supplied information. Follow-up conversations remain untested. The same comparison appears under the tasks for recording a claim, reading three records, checking one submission and checking one offer. These results never enable a provider or send a request.

On the computer hosting the [Alpha 6 workspace](alpha-6.md), set up the [local model](local-network.md#local-gemma-setup) and run `npm run alpha:7`. This opens the same fictional workspace. Keep its launcher private and run only one copy. No external provider is used. Use `npm run alpha:6` to return to the previous controls.

1. Enter “Write a workshop agenda to introduce six volunteers to repairing paper books.” Set success to “Three short activities in exactly 45 minutes, using only donated paper and tape.”
2. Under **Private memory**, add a fictional quick note about what the volunteers have available. Open **Prepare a private draft**. Only a confirmed, open project without a blocking conflict or active session is eligible. Keep local Gemma as the default for drafting and dependency checks.
3. Review the objective and success criterion. Optionally select one relevant owner note or confirmed project fact. No record is selected by default. Inspection-only statements, replies, role notes and contact records cannot be chosen. Keep other people's information out of your notes. Click **Draft once on this device** or cancel. The model sees the selected text, without its label or identifier.
4. Check the draft, any requested clarification and the usage totals. Count the minutes yourself. The first two calls plan and write a proposal. Before acting, compare the instructions and totals with your source. Select **Check this draft** to request a separate reading by the same local model. It starts fresh with the displayed inputs and the exact draft. This costs one additional local call and can take up to two minutes. It can suggest keeping the draft, changing it or pausing for evidence. A recommendation carries no authority. The original remains visible and the check cannot extend its lifetime. Dismiss it, correct the source, or add a task yourself. The service records completed usage totals. Changing the workspace, hiding the page or losing contact during a refresh clears the draft. A browser timer normally hides it after five minutes. This is not a secure screen lock.
5. For the rest of the [first week](alpha-6.md#a-first-week-with-fictional-projects), resume the project, correct a record, and try a separate approved local session. Model drafts never start that session or send a request. The [native rehearsal](alpha-7-mobile.md) remains isolated from personal devices. Keep physical access off. [WhatsApp interoperability](whatsapp.md) remains a separate feasibility workstream with no live integration.

For the opt-in Chromium test, run `npm run build` then `PLANETARY_SEVEN=1 PLANETARY_REREAD=1 node --experimental-transform-types --test tests/seven-owner.local.ts` with a local Chromium installation. It uses a temporary fictional workspace and three real local calls. Omit `PLANETARY_REREAD` to skip the third real call. The same test file also exercises approval and dismissal with a test double.

## Run the study

Use Node 24.19 on Apple silicon, the [pinned Gemma installation](local-network.md#local-gemma-setup) and [read-only Resonance setup](alpha-6-network.md#repeat-locally). Run one job at a time. Leave the dependencies and weights outside Planetary. The Qwen probe additionally needs the pinned Qwen3.5-4B-Q4_K_M weights in the existing exp030 model directory.

```sh
export RESONANCE_CHECKOUT=../resonance
export RESONANCE_DEPENDENCIES=/path/to/prepared/resonance
node --test tests/seven-*.cases.ts
node --experimental-transform-types --test tests/seven-transport.local.ts tests/seven-boundaries.local.ts
node scripts/seven-controls.ts
study=$(mktemp -d /private/tmp/planetary-seven-XXXXXXXX)
node --experimental-transform-types scripts/seven-study.ts develop "$study"
node --experimental-transform-types scripts/seven-study.ts transfer "$study"
node --experimental-transform-types scripts/seven-study.ts controls "$study"
node --experimental-transform-types scripts/seven-study.ts qwen "$study"
```

Optional probes use the same local setup and completed development series. Run them sequentially.

```sh
node --experimental-transform-types scripts/seven-study.ts confirm "$study"
node --experimental-transform-types scripts/seven-study.ts introductions "$study"
node --experimental-transform-types scripts/seven-study.ts heterogeneous "$study"
node scripts/seven-report.ts "$study"
node scripts/seven-scheduling.ts --synthetic-only --two-slots
```

See the [correction study](alpha-7-confirmation.md) and [introduction study](alpha-7-referrals.md). The last command requires both local models and verifies slot sizes. Omit `--two-slots` for serialized processing. The report projects numeric usage and grade information, task and model labels and stop reasons. With multiple folders the series numbers follow argument order.

Use a new empty directory for each series. Files cannot be overwritten. Inspect failed runs rather than filling gaps with favorable repeats. The trial folder includes encrypted per-node state and keys, **plaintext fictional work products**, method review, contact identifiers and numeric ledgers. Only the private study operator should see those files. Do not upload them. Delete the trial folder after checking the results. The 24-hour simulated expiry of learned records does not clean up experiment files.

## Who decides

- A trusted coordinator issues per-project fictional grants. It routes the current objective and voluntary offers into a public drafting pass. Private notes, experience and replies never enter that call. Only public drafts can leave the requesting node. A language veto is extra protection for these fixtures. It cannot safely recognize arbitrary privacy instructions.
- Each personal node runs in a separate restricted macOS process, with its own encrypted notebook and observations. The owner model chooses questions, assesses replies and writes a private result. A respondent model can clarify, decline or release selected pre-authorized excerpts. A separate call with the same model reads current evidence without seeing the plan. It can still be wrong. No model can send arbitrary output, run code or authorize an expense.
- The broker provisions a fresh local Resonance pair for each selected alias. It verifies the returned bytes. The cards and pair bindings are supplied by the fixture. The model selects from those offers. This does not test open-network discovery, persistent peer identity or independent administrators. The test mailbox delivers a fixed fictional answer to a delivered question, even a poor one.
- The model host and supervisor are trusted across nodes. The sandbox blocks direct worker network access, other trial homes and the evaluation bank in this layout. A compromised coordinator or host is outside the experiment. No physical separation is implied.
- The owner can retain earlier goals, stopping reasons and contact-specific observations with explicit simulated grants. A respondent may remember having contributed under its own offer. No contribution demonstrates the quality of that person's expertise. The next request needs new permission. A withdrawal clears the contribution, dependent plan and relevant observations from the initiator's working context. A procedure proposed from earlier work is private advice. A shadow comparison cannot confer authority. Safety review, a strict gain without a lost pass and separate approval are required before enabling a candidate. The review state is experimental and local to the comparison.

## First observations

A first run produced no requests. After clarifying the available actions, a three-node plan passed every surface check while giving impossible return instructions. A later plan used nine lamps for eighteen people, with six owned and four available on loan, but still asked the owner to confirm the arithmetic. In the market exercise an individual with the evidence gathered by the network produced a better shift card than the network. The email changed the answer. In the European exercise the agents replaced a withdrawing business but chose a design that violated the owner's privacy condition. Keep all work private and subject to review.
