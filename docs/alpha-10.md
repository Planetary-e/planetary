# Alpha 10 · Instruments for people and agents

## Tools & apps

Open **Tools & apps** in the personal workspace sidebar. Search by tool or project. **For your review** holds proposals. **Ready to use** opens a saved program or analysis table with its original project selected. You can run tools locally, inspect their data and remove them. Use **New tool** to describe a new program in conversation. It keeps a separate draft from the home composer.

You can also just work. Try three fictional requests in one fresh project with an authorized assistant. Ask each time for the box count alone. First pack 37 journals at 8 per box, then 71 at 12 and finally 91 at 15. The assistant can notice the repeat, test its own program against the first two answers and propose a reusable calculator. Check the preview and choose **Keep this tool** or **Dismiss tool**. Try 97 at 12 to check for 9 boxes.

Suggestions are optional. A different answer format or an existing tool can prevent discovery. A project can keep one general program and one table, each with a previous version. The library collects them across projects. The [source and expiry rules](decisions/130-tool-library.md) still apply. Use only fictional examples. The [trial](experiments/EXP-157.md) used scripted prior answers and real model reasoning for the latest request.

## Check a shared calculation

For a fictional rehearsal with two projects, start with a locally created and approved table tool. The [Guardian checks](decisions/128-guardian.md) run without inference.

1. In **Actions → Share a blank copy**, select **Download signed table**. Send only the JSON file to the intended recipient. Give them the full signing code through a separate trusted channel. The file reveals the formulas, width, signing key, edition and time window. Anyone with a copy can forward it.
2. In the receiving project, open **Actions → Tools for your numbers → Check a signed tool**. Choose the JSON file and paste the independently obtained code. Avoid unsolicited executables, HTML attachments or instructions to install a package.
3. Enter a fictional CSV with different rows and independently calculated answers. For a tool that multiplies units by price and then totals the products, enter the following sample.

```csv
units,price
2,3
5,7
```

The expected results have one line per output.

```text
6,35
41
```

4. Choose **Check before adding**. Inspect the formula and results before choosing **Use this tool**. A key match only identifies a publisher key. A passing example can miss important errors. Choose **Dismiss tool** if unsure.
5. Under **Block this formula** you can remove it and refuse the same formula here for seven days. If a distinct previous version remains, inspect it and explicitly restore it. Forgetting removes the tool and results. Limited replay and block records remain for up to seven days. A block cannot remove other people's copies.

Only signed arithmetic definitions use this workflow. The separate [Resonance rehearsal](alpha-10-transfer.md) simulates two owners. The Mac app uses local file exchange.

## Reuse a small program

In a personal Mac project with an authorized ChatGPT connection, try a fictional request such as “Make a reusable tool to record which bin each costume belongs in. I want to add, move and look up a costume by name.” The agent can propose a tool. Open **Actions** to inspect the example and source. **Keep this tool** starts with no records. Enter your own fictional values and choose **Run and save locally**. Later runs use no inference. Ask for a replacement in conversation by describing the behavior you want.

To try [Python](decisions/129-python-tools.md), ask “Build a reusable Python tool that compares the mean of a comma-separated batch of readings with the last batch. Skip blank entries and flag invalid numbers. Save only the previous mean.” Inspect the preview. After approval, paste `7,,9` or choose **Load CSV or text** for that field. Run it, then try `8,11`. Check for a rise of 1.5. This is a suggested test, and generated behavior can vary. File selection only fills the field. Check the text before running. The app reads small UTF-8 CSV and TXT files. Ask for the format you need, including how to handle headers or missing values.

JavaScript remains the default. Python uses a subset without package installation. Use a spreadsheet for simple arithmetic. [EXP-156](experiments/EXP-156.md) includes four generated Python examples for offline replay and one failed request.

Under **Saved data and code**, inspect the state, restore the previous version if present, or remove the tool. A replacement starts empty. Restoring it also restores the old data snapshot. The current version and its edits are discarded on rollback. Clearing data also deletes the rollback copy. Tools last at most seven days and depend on the originating project turn. The conversation remains if you delete the tool.

This [experimental runtime](decisions/127-portable-tools.md) supports up to five scalar fields, 8 KiB of input JSON, 16 KiB of private state and 4 KiB of result text. No guest sharing, accounts, remote actions or package downloads. Use [offline replay](experiments/EXP-154.md#reproduce-offline) to try the five archived examples without an account.

## Turn a question into a tool

### Try the real generated program without an account

Run `node --experimental-transform-types scripts/ten-kit.ts` from the repository root with Node 24. Open **Calculation.html** in the printed temporary directory. Select **Open numeric CSV** (the file picker) and **Example-1.csv**. Select **Calculate**. The first series ends at −4,705 and the second result is 58,745. Open **Example-2.csv** for the same fictional company with a thirteenth month. Its latest result is 8,780. The sum of 67,525 now spans thirteen months. Examples 3 and 4 belong to different fictional companies. No model or network is needed.

This is the actual program from [EXP-153](experiments/EXP-153.md). Its columns are month number, revenue, payroll, advertising and rent in that order. Amounts are fictional whole euros. The definition omits those names, the rows and all original labels. The guest can review calculations, supply their own numbers and keep the file. Only share a file you trust. There is no remote recall.

### Create a new tool in the Mac app

In a personal project with an authorized assistant, paste the question and table together. This uses the selected inference service. Use fictional material only. The table counts toward the 1,200-character composer limit in an existing project.

```text
Help me understand how my company is performing, identify what is going wrong and determine what I should do next. Fictional monthly figures in euros.
period,revenue,payroll,advertising,rent
1,43120,24800,4080,4820
2,44790,24800,4360,4820
3,42865,25150,3850,4820
4,46575,25150,6510,4820
5,45690,25150,8250,4820
6,45840,25800,9710,4820
7,49210,25800,11730,5090
8,48160,25800,13850,5090
9,50135,26550,15625,5090
10,52490,26550,19420,5090
11,50820,26550,22390,5090
12,51895,26550,24960,5090
```

The agent can choose to calculate, answer directly or ask a question. If the Reviewer accepts an analysis, open **Actions · New tool**. Review the formulas, units and period. Choose **Use this tool** or **Dismiss tool**. To change it, ask for the revised calculation with the table again. A new approved version retains one previous version.

- To calculate privately, paste just a matching numeric CSV with its header into the project composer and check for **Run table on this Mac**. Alternatively use **Actions → Try new numbers** for up to 120 rows. The last saved results are replaced. Reuse does not generate advice.
- **Manage tool** restores or disables the active version. **Forget tool and results** removes all versions. The existing conversation and downloaded copies remain. The ledger expires within seven days.
- **Share a blank copy** downloads an offline HTML page. Only use offline HTML from a source you have independently verified. Prefer signed JSON for new exchanges. The recipient may choose **Keep a blank copy** to copy the definition. In their own project they can use **Actions → Tools for your numbers → Enter unsigned formulas** for independently understood expressions in projects without a signed restriction, provide their own sample CSV and check the preview. The kit includes **Definition.json** for the same purpose. Reject any incorrect mapping. The optional Resonance exercise is separate from Mac file exchange.

### Verify with synthetic inputs

Run `npm run test:alpha:10` with local Chromium, then `node --experimental-transform-types --test --test-name-pattern='personal composer' tests/eight-mac.cases.ts`. Unset model test flags. For independent processes on macOS, follow the [transfer setup](alpha-10-transfer.md) and run `npm run test:alpha:10:transfer`. The table case uses the same pinned Resonance channel, disposable processes and synthetic approvals. No live subscription is involved.

## Who is waiting?

A separate [local two-node trial](alpha-10-transfer.md) exercises the same definition across Resonance. It uses synthetic owners, process isolation and real loopback transport.

Use fictional material in a personal project on the [Mac](mac-app.md). Leave inference and mail off for this first exercise. The result is a project view over entries you saved. You can check one selected project source locally without an account or inbox access.

## Try it in one project

1. Start a project such as “Organize a community print workshop”. In its composer type “I owe Ada the draft”. Review and save. Repeat with “Ben owes me a budget”. For multi-word names or a different phrasing, use **Actions → Follow-ups → Add follow-up**. Use distinct aliases for different people. Check the name and direction before saving.
2. Ask “Who is waiting on me, and who am I waiting on?” Review the two directions and sources. The composer labels recognized requests as private before submission. Other prompts use your usual settings. Keep other people's private information out of chat.
3. For each of these fictional people choose **Update → Progress update · Keep open**. Under **How I sort follow-ups**, enable learning if you want to reuse those decisions. Review the proposed rule and choose **Use in this project** or discard it.
4. Save “Cy owes me a drawing” with **Progress update** as the latest information. The approved rule puts Cy under **I’m waiting on**. An unfamiliar signal goes to review. Try “Review progress updates”, test the change and approve it. Cy moves to review. Your decisions on Ada and Ben stay in place. Restore the earlier version or disable it and check again after a restart.
5. Link a separate item to a fictional document, confirmed project note or authorized email through **Source**. Only use information you can retain here. Linked items stay out of learning. Removing or expiring a source removes the linked item. A source label shows where to look. It does not verify the statement.

To correct the person or description, forget the entry and enter the corrected one. Editing teaching evidence can invalidate prior methods. Retiring removes versions and stops learning while keeping row decisions. Explicitly enabling learning again can derive a new version from retained decisions. **Clear follow-ups and rules** clears this project’s book. Original sources have separate controls. The device-local book expires together within seven days from its creation. Editing and restoring never renew it. It is outside portable project backups.

## Find and teach a phrase

Ask “Who is waiting on me?” in a personal project. Review suggestions from your last seven days of eligible project messages. You can also check a selected document or confirmed project note in Follow-ups. Check the source against later corrections. A scan stops at 120 sentences, 24 suggestions or an excerpt over 480 bytes. It can miss obligations even on short text. An authorized persistent ChatGPT Doer turn may suggest fields from the same message. Asking for the list never initiates a model request.

To try learning, enable it under **How I sort follow-ups** in a new fictional project. Enter “Follow-up: I earmarked the leaflet for Erin.” Review the suggestion. Choose **I owe**, enter “Erin” and “leaflet”, select a promise, then **Keep open and learn from my own wording in this project** and save. Repeat with “Follow-up: I earmarked the display for Lina.” Review the proposed expression and choose **Use in this project**. Try “I earmarked the portfolio for Inga.” Check the suggested fields, then disable the method. Test the same phrase with the explicit “Follow-up:” prefix to keep it local even when unrecognized. Only explicitly taught unlinked wording can create a pattern. [See the measured limits](experiments/EXP-150.md).

## Discover a shortcut from chat

In a personal project, choose **Actions → Follow-ups → Find shortcuts in my messages → Look for shortcuts here**. This optional permission covers recent project messages for up to seven days. No separate teaching or examples to fill in. In ordinary conversations with your already authorized ChatGPT Doer, try fictional sentences such as the following in separate turns.

- “Jan took on the job of getting me the desk. Help me check delivery.”
- “Eva took on the job of getting me the reel. Help me check delivery.”
- “Ted took on the job of getting me the radio. Help me check delivery.”

Actual ChatGPT turns use your subscription. The offline browser test uses a fictional provider. The Doer may omit a suggestion. The app only proposes a shortcut when it has three consistent interpretations with distinct names and items. Nothing is adopted just because the model suggested it.

When **Actions · New shortcut** appears, open **Review shortcut → How I checked it**. Read the examples. Choose **Use shortcut** or **Dismiss**. With the example above, try “Olga took on the job of getting me the safety vest.” Check for **Review follow-ups on this Mac** before sending. If it says **Send to ChatGPT**, the shortcut did not match. You can use the private “Follow-up:” prefix instead. A tested shortcut should show Olga and the safety vest under **Their turn**. Check before saving.

Try adding “if available” at the end. The tested shortcut should step aside. If you see **Use ChatGPT instead**, choosing it just returns the draft to ordinary chat. Check the destination before pressing Send. The private preview for other approved wording such as “I earmarked” remains available even when [comparison evidence](experiments/EXP-152.md) is insufficient. Only tested shortcuts can supply a new interpretation during saved-source review. No automatic messages to other people.

Choose **Remove shortcut** to return to the ordinary reader. Editing and saving a mistaken shortcut suggestion removes that shortcut too. **Stop looking and forget shortcuts** ends observation and leaves the original conversation alone. This is separate from the manual sorting rules. For a reproducible no-inference check see [EXP-151](experiments/EXP-151.md).

## Someone else can correct the record

Use the [ordinary email route](alpha-9-mail.md) with a loopback test mailbox only. For example, “Can I mark the workshop cable returned? You can correct me or decline. May I keep the reply privately for this project for up to seven days? Reply here to withdraw.” The recipient can correct the record or stop requests without joining. Send one reviewed message to an authorized address. Link the accepted message when saving the follow-up. Import only an authorized direct plain-text reply. Check its author and meaning yourself. A recorded correction returns that entry to review, even after delivery. A recorded decline or withdrawal removes linked items and blocks renewed outreach under the existing contact policy. No automatic reply, tracking or invitation. Until you record the change the app cannot know it happened.

## Give someone a blank method only on request

In the enabled rule details, **Save blank copy** writes an unencrypted JSON file. Its few choices can reveal preferences. Inspect them before sharing. Private records, identifiers, examples, history, credentials and permissions are excluded. Exported files and independently adopted copies cannot be recalled. No web service is exposed.

In a separate project, enable learning, make at least two decisions and resolve any pending suggestion. Choose **Create my own version**. Every imported signal needs a matching local decision and no conflict. The app tests the file and stages a proposal. Inspect and activate it separately or discard it. A file does not authenticate its sender. Manual file delivery does not constitute a WhatsApp integration.

## What was measured

[Decision 122](decisions/122-follow-through.md) defines the bounded case language. The host resolves current evidence and checks authority. A worker sees only typed signals and rules. The agent can call the same operation headlessly. No model is involved in this version. Rules are induced from corrections or revised by an explicit instruction. The supported instructions are shown beside the rule. Neither arbitrary programs nor messages can run in the interpreter.

[EXP-149](experiments/EXP-149.md) found a tie with last-label lookup on two unfamiliar projects and worse practice results. Prefer a checklist for occasional coordination. The main reasons to try a versioned rule are inspection, abstention when decisions conflict, and reversible reuse. Economic advantage and unaided language understanding are unproven.

With the [local setup](local-network.md), Node 24 and Playwright Chromium, run the following. The mail test uses actual SMTP on loopback and imports the raw reply. The UI test uses the personal service with a simulated Mac bridge. The native test needs macOS and Swift. Leave model-test variables unset.

```sh
npm run build
npm run test:alpha:10
node --experimental-transform-types scripts/ten-evaluate.ts
npm run test:mac
```
