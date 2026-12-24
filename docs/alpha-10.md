# Alpha 10 · Who is waiting?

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
