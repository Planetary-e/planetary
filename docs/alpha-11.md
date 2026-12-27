# Alpha 11 · A working view from a conversation

Local synthetic preview. Start with the [Mac app setup](mac-app.md) using only a disposable fictional workspace. Keep the existing provider choice. Generating new software requires a capable approved route. Offline tests need no account.

## Try it

1. Ask in a fictional project, “Each week people tell me if a borrowed item is back. I need to see outstanding returns by item and let one person report a return. Keep other borrowers private.” A model may choose a different approach or fail to build. No tool is installed automatically.
2. If offered a records tool, open **Tools & apps**, inspect its example, views, fields and guest subset, then accept or dismiss. Check that the identifier stays private. Start with fictional entries. Search, correct and remove entries from **All entries**. A new named tool can coexist with the first.
3. **Change this view** prepares an unsent message with the definition and no saved rows. Inspect it, describe a change and send using your chosen route. Keep the same name and field types. Before keeping a revision, compare entries entering and leaving the first view on this Mac. Other tabs and presentation changes still need review. Resume paused tools first. An incompatible schema requires a correction or a separate tool. Verify corrected rows survive restoring the earlier view. Use **Pause tool** for a reversible stop. Deletion also removes dependent copies.
4. For compatible views, **Combine with another view** applies the second filter to the first result. The second program sees no source data outside that projection. Unlink at any time. **Use in another project** sends a blank description for separate approval. Inspect names, fields and literal rules. A copied tool inherits no entries or guest form.
5. For a tool with guest fields, **Ask for an update** prepares an unsent test message for a fictional address ending in `@example.test`. Keep the code separate. Open the link in a different browser on the same Mac. The optional blank example appears after submission only if allowed. It contains generic field names and types. Edits stay in the tab. No account is created.
6. Alternatively import a direct plain-text test reply as an .eml. Check the sender and context independently. The owner resolves ambiguity, declines or corrects and decides whether to add anything. Ignore unsafe text. The first accepted submission closes the other path. Revoke a request or discard the response at any time before saving. For a saved entry, remove the row separately.

For an existing record, choose **All entries** and **Review update** on the correct entry. Compare its old values with the proposed edit, then cancel or save. Use **Review and add** only for a new entry. See the [actual Astra kit example](experiments/EXP-160.md).

Keep the active project and local session open for this rehearsal. Invitations last at most 30 minutes and end on restart, lost scope or changes to the requested installation. Pending responses are volatile. The export contains an access link. Delete test downloads after the rehearsal. Nothing is sent to a real address. A desktop loopback link cannot reach a remote client. The Mac app checks the selected invitation with its local owner service before asking the default browser to open it. Native smoke tests cover URL screening. The browser test checks the service approval and guest exchange separately. Opening the physical browser from the installed app remains unverified. WhatsApp remains a separate workstream.

## From an answer to a reusable view

For ordinary conversation, try giving three fictional updates about items left at reception. Ask what remains to be collected after each change. The agent may suggest a blank view in **Project actions**. Check the fields and rule. It will not copy the conversation into the tool. A suggestion can be wrong or absent. **Dismiss tool** keeps the answer. **Keep this tool** lets you try new entries and pause or remove it later.

For a rule checked against earlier answers, use fictional data and the same approved ChatGPT route. Ask “Which parcels weigh below four? Just references.” followed by the first range below. Repeat with the second and then the third range in the same project. Send each question and range together. These messages go to the selected model.

```text
parcel,mass
PX1,1
PY1,7
```

```text
parcel,mass
PX2,2
PY2,8
```

```text
parcel,mass
PX3,3
PY3,9
```

Use simple column names and one word or number per cell, without spaces around the commas. The question comes first. The ordinary private numeric spreadsheet route remains separate. These example messages were tested with a scripted provider in the browser. The live study used structured JSON batches.

Read each answer in the conversation. If **Actions · Review suggestion** appears, open project actions and check the rule, especially whether four is included. Dismiss it if wrong. **Keep this tool** starts with no entries. Use **Check a spreadsheet** on an active records tool. Copy a range with its exact headers, for example the following tab-separated cells. With the intended rule only G should appear.

```text
parcel	mass
G	3
H	4
```

The check uses the chosen view on the pasted range alone. Closing clears the preview. It does not update saved entries, send messages, request inference or count as a saved run. Use plain cells, one row per line with no blanks, quoted cells or thousands separators. Pasting over 100 rows or 16 KB is refused. A saved tool can be paused or removed. If you already have this filter in a spreadsheet, keep using it.

## Update a tool while talking

In the same project and with the original provider, open a record tool whose first field is a text identifier. Choose **Suggest updates from chat**, inspect the fields and select **Enable suggestions**. Use fictional details only. If your fields are item and collected, try “Book arrived at reception and still needs collecting.” Then look for **Review update** in Actions. Compare the proposed entry with your message. Save it before sending the next message.

Try “Book was collected.” Check the old and new values. The saved row stays in **All entries**. A conflicting view may need a separate rule change. Inspect every entry entering or leaving the view. Restoring a rule keeps the latest rows. You can also edit them manually. **Stop suggestions** ends this session. Restarting clears unsaved suggestions. Removing an entry source removes that entry. Removing tool or rule sources can remove the tool and its data.

[EXP-164](experiments/EXP-164.md) tested pre-approved three-field views with explicit identifiers. It does not show that the agent can reliably discover an appropriate tool on its own.

## When a request pauses

If Planetary needs a decision before starting work, the Mac conversation shows the pause and the question together. Reply in the same project. To save them for later, choose **Keep in project…**, edit the text and choose **Save project draft**. **Forget draft** removes that draft. The conversation remains until you clear it or it expires. A paused request does not replace your plan. This status tracks outreach and execution for this request. Your selected model may already have processed the message.

## Short answers and handoffs

The ordinary Mac app retains standard replies. [Decision 135](decisions/135-quick-replies.md) limits quick replies to a synthetic browser rehearsal after a lost answer against direct Astra. The rehearsal opens Project actions, tries a short edit, defers an invalid answer, sees a correction restore review and switches back. Run `npm run test:alpha:11` with the existing browser setup. No plan, credentials or live messages are needed. Replay [EXP-165](experiments/EXP-165.md) and [EXP-166](experiments/EXP-166.md) separately with the commands below.

```sh
node tests/eleven-routing-score.ts
node tests/eleven-routing-score.ts --confirm
```

## Check the implementation

[EXP-163](experiments/EXP-163.md) found one partially useful suggestion across three ordinary professional conversations. A displayed rule can ignore a field that the form collects. Try a cancellation and a correction before relying on any view.

[EXP-161](experiments/EXP-161.md) preserved all sixteen direct answers on structured requests. Three unsolicited tools worked on new rows, with no evidence yet of a net time saving.

[Two isolated nodes](alpha-11-exchange.md) can rehearse sending only a result or exchanging a checked arithmetic definition. This test is separate from the record form and requires a prepared Mac.

[EXP-159](experiments/EXP-159.md) measures actual discovery and reuse with Astra. Direct answers were more reliable. The verified filters handled new entries without inference.

[EXP-158](experiments/EXP-158.md) gives the frozen professional contexts and offline comparison. A spreadsheet matched the record interpreter on all six exact sets with less processing.

Use Node 24, installed dependencies and a local Chromium browser. Set CHROMIUM_PATH when using an existing Playwright executable. Leave model flags unset.

```sh
npm run build
node tests/eleven-update-score.ts
npm run test:alpha:11
npm run test:alpha:10
npm run test:mac
python3 scripts/check.py
```

[Browser checks](../tests/eleven-ui.cases.ts) use a scripted author with the real workspace, Doer loop and review path. [Service checks](../tests/eleven-guest.cases.ts) exercise real loopback SMTP and a disposable form origin. These are engineering tests. The interpreter, composition and review use no inference. A matching example does not validate the owner's intended meaning.

## Before personal use

- Verify recovery of the encrypted device-only records on loss of this Mac. The portable owner backup currently excludes this ledger. Confirm data removal from temporary copies, downloads, logs and backups.
- Review origin isolation, authentication, browser history and email handling independently. Test concurrent invitations, durable withdrawal and recovery of pending responses. Keep public hosting off.
- Confirm the exact approved provider context, account settings and cost controls. Check that a view revision discloses only what the owner reviewed. Review names and literal values as carefully as entries.
- Test the owner workflow on a controlled device for a week. Measure missed obligations, duplicate tools, unwanted requests, correction effort and comparison with a simple list.
- Obtain separate authorization before using real information. The smallest candidate is one private list of public Planetary release milestones, without addresses, contributor histories, outreach or external inference. Avoid client and health data.

A guest can remain a guest. A returning participant needs a fresh grant. A blank example is a prototype for voluntary adoption. It does not create a workspace, transfer history or provision an independent node.

## How much work a reply needs

The ordinary Mac app keeps the existing dispatcher. In the [synthetic comparison](experiments/EXP-168.md), letting the Judge answer a simple edit or ask for missing details on the first call improved results over ordinary routing. A second call checked every private composition. The cost exceeded the target and calibration added no measured benefit. There is no setting to enable this experiment in the app.

[Selective review](experiments/EXP-169.md) saved two of thirteen reviews on new tasks. The combined review process lost a correct answer and fixed none. Direct inference was cheaper with the same overall score. Review rules remain experimental.

The [targeted review experiment](experiments/EXP-170.md) preserved all 24 clean answers but bypassed three of eight deliberately faulty drafts in a separate check. It remains disabled. The ordinary repetition check now allows a labeled extract to reuse the owner's wording. This helps keep requested headings and item names intact. It cannot certify which item belongs in which group.

[EXP-171](experiments/EXP-171.md) compared three ChatGPT profiles on the same twelve fictional messages. Direct answers and minimal dispatch each passed 32 of 36 across models, with different errors. Ordinary dispatch passed 24, calibrated review 31 and Astra-authored guidance 29. Review of the exact first draft fixed one answer and lost two. No practice exemption fired. This remains a research comparison. The app keeps the same permissions, provider choices and ordinary execution.

## Writing in a Mac project

With an authorized ChatGPT conversation, try “Write a title for a neighbourhood book swap.” Then try “Translate the title into French.” The first decision can supply the wording. A simple creative answer can finish immediately. A translation gets a separate check. Open the response details to see the path. If an incomplete review leaves a temporary **Inspect unverified draft** option, check the text yourself. Use **Edit request** to try again or **Hide details** to discard it. It cannot become a plan or enter the next prompt automatically.

The [writing decision](decisions/141-writing.md) describes the exclusions. Reproduce the synthetic Mac flow with `npm run test:alpha:11` using local Chromium and no model flags. The previous experimental routing policies remain disabled in ordinary use.
