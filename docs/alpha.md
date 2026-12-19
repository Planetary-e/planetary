# Planetary Alpha 1

**Local, synthetic product trial.** Start with a goal, involve only the people you choose, and assess the result against your own criterion. The operator can open all five roles. Use invented details only. This trial makes no claim of anonymity or readiness for personal data.

## Open the alpha

Use the existing [offline collaboration prerequisites](local-network.md#coordinate-a-local-team), a verified Resonance checkout and a private runtime outside either repository. The command reuses the team launcher. It does not import anyone’s earlier pair history. Stop an existing team process before using its ports or runtime again.

```sh
RESONANCE_MODELS=/path/to/offline/models npm run alpha -- ../resonance /path/to/prepared/resonance
```

Open the printed private launcher, then **Alex**. Each link grants access to one role. Keep the launcher local. By default Alex uses port 4830, Sam’s mailbox uses 4832 and 4833, and Lee, Mina and Noa use 4834–4836. The three enrolled relationships use separate loopback Resonance relays. Close the processes with Ctrl+C in the launching terminal. A restart rotates the launcher links. Closing the browser alone does not close the work.

## Try one objective

1. **Start privately.** Choose a workspace and open **Your private agent**. Type “Find a print stock that takes our ink and is in stock.” Copy that message to the empty private objective. Enter “Name one stock that passes both checks” as the criterion. The copy leaves your notes, suggestions and earlier turns behind. Each workspace has its own private notebook. A workspace name is a local relationship label. It does not identify a recipient of your private notes.
2. **Choose how to proceed.** Save privately to plan locally or send a separately written test email. For a human-only route, invite Sam in that view. In Sam’s tab accept or decline. After acceptance Alex must still choose **Send reviewed email**. Check replies manually. Return to the team to search other workspaces. While a thread is open it occupies that workspace. Close the thread and clear the workspace before reusing that route. Sam’s replies never enter the agent or group draft.
3. **Find contributors.** In Lee’s tab offer ink testing. In Mina’s tab offer stock counts. Both can use **My capabilities** to prepare a confirmed offer. Each must separately publish a discovery fingerprint. Alex enters a narrow description per selected route. Search only publishes fingerprints and deadlines. These can reveal topics. A search saves the private objective and criterion locally for the chosen routes. The roster is fixed for this trial.
4. **Ask for evidence.** Request channels one at a time. Contributors can decline the channel or collaboration. Inspect the released offer and invite each person. After acceptance, ask Lee which paper passed the test and Mina which is available. Give each person only the context they need. Each can answer manually or with their agent if authorized. Use “Cobalt and Maple” and “Tulip and Maple” respectively, with a specific source. Each contributor controls permission for local model use and the separate permission for synthesis.
5. **Review and decide.** Compare manually or select authorized replies for a private draft. Check that the common stock is Maple. Use **Review with my agent** for a single conversation, including private inputs, a possible follow-up, review and scoped lessons. Asking a follow-up removes that reply from group synthesis. Returning to the team discards unsent edits in the detail view. Reviewing a contribution ends its draft eligibility. A prior connection never grants future permission.
6. **Assess the whole objective.** Record whether the criterion was met and whether someone previously unidentified helped. This is a private, temporary self-report in the current view. It authorizes nothing. The report clears on navigation or a change to the underlying work. A contributor can withdraw before expiry. Confirm that a draft using their reply disappears. Earlier recipients may retain copies.

## Correct a search

When only one workspace is active and a match is uncertain, the assistant may ask what specific result you need. You can proceed or withdraw the search and describe the action and desired outcome more clearly. Leave out personal details.

When multiple searches use different descriptions, [Search review v1](experiments/EXP-070.md) points out routes without a clear candidate. If all skills are essential, wait for a plausible result for each before requesting any channels. Different descriptions can also be alternatives. You decide.

Before requesting a channel, select **Withdraw this search** to remove just that discovery listing. Publication stops locally first. If relay withdrawal is pending, wait for confirmation. Enter the new description and choose **Search this route** to approve another fingerprint. The original objective and deadline stay in place. Each search can reveal its topic. A decline gives no permission to contact another person or copy the previous question.

## Manage availability

Before publishing, check whether you can still provide the help described. If you have one invitation left, you may prefer to wait. Select **Hold draft privately** to keep editing in this tab without publishing. This clears both approval checkboxes. **Review draft again** restores the choices. Reloading discards the draft. There is no timer, calendar access or automatic publication. See [EXP-074](experiments/EXP-074.md).

In a contributor workspace choose **Daily invitation limit** and **Save private limit**. Off is the default. Choose one to three requests per UTC day. Each request shown for review counts once, including a pass. Clearing the conversation keeps that count. Turning the limit off clears it. The limit applies only in this workspace. Other participants cannot see the count.

Choose **Pause availability** on a published offer before an invitation arrives. Your assistant stops locally and asks the relay to withdraw the listing. Someone may already have seen a match. When withdrawal finishes, **Publish again until original expiry** sends a new fingerprint with the same deadline. Nothing automatically republishes tomorrow. For an existing invitation or collaboration use its separate decision or withdrawal controls.

After a decline, the coordinator may see a suggestion to refine the same request before contacting another person. This uses simultaneous searches in the current tab. The coordinator decides whether to proceed. See [EXP-073](experiments/EXP-073.md).

## Replace one missing contributor

The optional backup trial uses a separate synthetic profile, four pre-enrolled contributors and the same test mailbox. Run on a free base port with the existing Alpha environment. The original three-person launcher stays available.

```sh
PLANETARY_PORT=4860 RESONANCE_MODELS=/path/to/offline/models npm run alpha:backup -- ../resonance /path/to/prepared/resonance
```

In Alex's team, keep the two replies and the refused collaboration open. With all three workspaces live on the same objective, **Ravi · Backup** offers a separate choice. Approve looking for one replacement and select **Prepare backup privately**. This places your objective and criterion in a new local workspace. The earliest original expiry still applies. Write fresh discovery wording for the missing skill. Decide separately whether to request a channel and invite the backup. The backup can decline. No offer, earlier answer or permission carries over.

The approval is single-use for that refusal. You can withdraw and refine an uncontacted search. Closing and clearing the replacement does not undo the approval record. A timeout, pause or withdrawal cannot substitute for a refusal. Each contribution still requires its own permission for model use and joint synthesis. See [EXP-072](experiments/EXP-072.md).

## How the experiments inform this release

[Original evidence index](research-evidence.md) · [Decision 056](decisions/056-alpha.md) · [Browser checks](experiments/EXP-068.md)

The table assigns each of the 67 earlier studies one primary disposition. A study can inform a workflow without its experimental implementation running in that workflow. Research controls stay reproducible separately. No historical benchmark was replaced.

| Experiments | Product decision | Scope and remaining limit |
|---|---|---|
| [001](experiments/EXP-001.md) | Research design | Separate personal methods from relationship history in evaluation. |
| [002](experiments/EXP-002.md) | Regression only | Keep the deterministic visit workflow in the original demo. General goals start in free text. |
| [003](experiments/EXP-003.md), [004](experiments/EXP-004.md), [005](experiments/EXP-005.md) | Discovery | Natural-language capability descriptions and local matching. Require review after a similarity hit. |
| [006](experiments/EXP-006.md), [007](experiments/EXP-007.md), [008](experiments/EXP-008.md), [009](experiments/EXP-009.md) | Advisory | Offer clarification and local ranking. Keep the older selectors for comparison. No mandatory form or automatic contact. |
| [010](experiments/EXP-010.md), [011](experiments/EXP-011.md), [012](experiments/EXP-012.md), [013](experiments/EXP-013.md), [017](experiments/EXP-017.md) | Separate hardware and failure rehearsals | Keep independent nodes, key recovery, clock and partition tests. The local alpha uses software keys and does not inherit hardware or physical network claims. |
| [014](experiments/EXP-014.md), [020](experiments/EXP-020.md), [021](experiments/EXP-021.md), [022](experiments/EXP-022.md) | Communication | Real local Resonance discovery, invitation, signed offers, asynchronous delivery and withdrawal. Retain the independent transport tests separately. |
| [015](experiments/EXP-015.md), [016](experiments/EXP-016.md), [018](experiments/EXP-018.md), [019](experiments/EXP-019.md) | Personal assistant | Scope encrypted notes, corrections and clarifications to one owner workspace. No automatic transfer to another notebook. |
| [023](experiments/EXP-023.md), [024](experiments/EXP-024.md), [025](experiments/EXP-025.md) | Reviewed learning | Keep explicit private methods and voluntary coordination lessons. Preserve separate grading controls. |
| [026](experiments/EXP-026.md), [027](experiments/EXP-027.md) | Advisory synthesis | Compare alternatives and evidence. Keep human decisions. No claim that an evolving pair consistently wins. |
| [028](experiments/EXP-028.md), [029](experiments/EXP-029.md) | Scoped aid | Retain optional questions and deterministic calculations only where their input assumptions hold. |
| [030](experiments/EXP-030.md), [031](experiments/EXP-031.md), [034](experiments/EXP-034.md) | Local inference | Use [offline Gemma 4 E4B](local-network.md#local-gemma-setup) with bounded reasoning. The linked scores are historical Qwen results. Effort and loops are available on supported tasks. |
| [032](experiments/EXP-032.md), [033](experiments/EXP-033.md) | Private review | Expose assumption checks, challenges and constraint review inside individual work. Owners check each source. |
| [035](experiments/EXP-035.md), [036](experiments/EXP-036.md), [038](experiments/EXP-038.md), [046](experiments/EXP-046.md) | Owner input | Keep explicit requests for a missing fact or priority. A skipped question cannot establish consent. |
| [037](experiments/EXP-037.md), [039](experiments/EXP-039.md), [040](experiments/EXP-040.md), [041](experiments/EXP-041.md), [042](experiments/EXP-042.md), [043](experiments/EXP-043.md), [044](experiments/EXP-044.md), [045](experiments/EXP-045.md) | Research controls | Preserve frontier, alternative model, owner-effort and stopping comparisons. No automatic provider or effort escalation. |
| [047](experiments/EXP-047.md) | Delegation | Use the existing Talker, Judge, Doer and Reviewer through the private assistant. The owner approves every outbound step. |
| [048](experiments/EXP-048.md) | Capabilities | Offer onboarding, reviewed experiences and consolidation within the private catalogue. Publishing is a separate choice. |
| [049](experiments/EXP-049.md), [050](experiments/EXP-050.md), [051](experiments/EXP-051.md) | Team discovery | Keep concurrent routes, weak-match warnings, optional wording checks and offer assessment. No automatic invitations. |
| [052](experiments/EXP-052.md), [053](experiments/EXP-053.md), [054](experiments/EXP-054.md), [055](experiments/EXP-055.md) | Evaluation only | Keep the platform and component comparators and independent graders. Never let a model grade authorize a real decision. |
| [056](experiments/EXP-056.md) | Draft quality | Retain executable draft and restatement checks in supported synthesis. Require manual inspection. |
| [057](experiments/EXP-057.md) | Advisory history | Keep topic-specific source history and explicit range comparisons. Confirm availability again. No global reputation score. |
| [058](experiments/EXP-058.md) | Research controls | Preserve resource and prompt tests. No indiscriminate context, budget or cache increase. |
| [059](experiments/EXP-059.md), [060](experiments/EXP-060.md) | Isolated research only | Keep the approved synthetic reasoning comparison separate. The alpha has no cloud inference path. |
| [061](experiments/EXP-061.md), [062](experiments/EXP-062.md), [063](experiments/EXP-063.md), [064](experiments/EXP-064.md) | Private learning | Keep explicit selection, correction, replacement and withdrawal in individual review. Reconfirm current terms. |
| [065](experiments/EXP-065.md), [066](experiments/EXP-066.md), [067](experiments/EXP-067.md) | Research only | Keep two-clock retrieval, experimental memory writing and attribution checks outside live answers. Retain manual correction and approved note selection. |

## Next decision

A simulated interaction can verify that the controls work. It cannot measure the value of the network to real people. Before a separately authorized trial, compare a direct individual attempt, a manual introduction and the network on matched goals. Count abandoned searches, declines and failures. Measure time, owner interventions, new contributors and verified outcomes on both sides. No automatic telemetry or invitation to real people is enabled.
