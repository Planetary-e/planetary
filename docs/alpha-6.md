# Alpha 6 · The People’s Network

**Local synthetic preview.** Start with Node 24.15 or later, the existing
dependencies (`npm ci --ignore-scripts` on a clean machine) and
`npm run alpha:6`. Open the printed launcher privately on the same computer.
Use invented details. The launcher defaults to a separate private
`alpha-six` directory under the runtime root. Keep the launcher and
keys outside Git. Quit with Ctrl+C. Restart with the same command.
[Alpha 5](alpha-5.md) and its instructions remain available. No account or
model is needed to organize a project or ask a simulated participant.

## A first week with fictional projects

1. **Start alone.** Describe an objective such as “Find partners for an open network benchmark.” Decide what would count as success, for example “Secure an independent replication partner.” Inspect the private plan. No message goes out.
2. **Bring evidence.** Under **Tell me what changed**, paste a short passage from a fictional project document, name its source and set when it stops being current. Keep the project scope checked. Correct the record to see the effect on the plan.
3. **Continue.** With a local model installed, ask a question in **Ask about this project**. On the next turn choose whether to include the previous question. Inspect the preview. Only that question goes back with the new request and approved evidence. Up to three turns stay visible until the original one-day deadline. **Forget reply** clears the thread. Manual alternative: add a private task and record your own finding.
4. **Review an offer.** Under **Who could help?**, compare advertised work with your actual need. Select **Ask Ivo for permission to remember delivery** and read the changed invitation. Then simulate asking him. In this example Ivo agrees. Other people can decline or omit permission. No outcome is recorded on acceptance.
5. **Observe and correct.** For the exercise assume you verified the delivered work. Record that observation under Ivo’s response within 30 minutes. Try a new research project. Ivo can now come before Alva for replication. In **Private memory**, correct the outcome or remove it and inspect the order again. Return to the original project and record withdrawal to stop future recommendations. This control represents a scripted participant decision.
6. **Return after an interruption.** Add a different community project. Restart and inspect **Other open work**. Check any time-limited evidence and unresolved disagreement. Review a proposed procedure and restore the earlier approach if it is less useful.
7. **Assess the week.** Compare completed tasks and missed decisions with a plain checklist. Check what is retained, clear unwanted material and erase the disposable workspace. The summary download contains notes and preferences, excludes role outcomes and conversation history, and cannot follow later deletion. Individual briefs include the latest follow-up.

## What this surface can establish

The [role evidence decision](decisions/109-role-evidence.md) distinguishes a listing, a personal preference, an attributed report and a first-hand observation. A keyword match can still be inappropriate. This surface uses fixed synthetic listings, a scripted local peer and local test mail. A reply is never proof of delivery. The guidance on whom to ask is advisory. Owners decide whether a message is appropriate. A participant needs no account and receives no recruitment request.

No remote access, production email, third-party inference or physical iPhone trial is enabled. First personal use requires a separate security review and explicit authorization.

## One running service

On a prepared Mac, set the two optional paths before launching. Follow
[local setup](alpha-6-network.md#repeat-locally) for the pinned read-only
checkout and verified dependencies. Use Playwright Chromium with a visible
window for the companion. Do not select a headless-only executable for
interactive use.

```sh
export RESONANCE_CHECKOUT=../resonance
export RESONANCE_DEPENDENCIES=/path/to/prepared/resonance
npm run alpha:6
```

Open the printed **first-owner.html** privately. Try “Plan a community
energy resilience workshop and collective purchasing of battery lamps
for households” with “A report with an independent count and a host”.
Open **Connect to this project**. You can try these in sequence without
restarting. Saving a desktop change, including selecting another project,
ends the current session. Finish any pending review first. A failed
change may also end the session. No attempt is repeated automatically.

1. **Review tasks on a companion.** Use a new project before adding generated plans or replies. Select **Open companion**, read the code in the local preview and enter it in the owner window within 90 seconds. Allow access and select **Open project** in the preview. Add a personal task. Check the owner window for the change. **Revoke companion** closes the preview. See [scope and limits](alpha-6-mobile.md).
2. **Ask a guest by test email.** Ask Mira about a public pilot. Only your exact question goes to her scripted local mailbox. Review her response before moving on. The workspace allows one attempt. Her private text never enters the next session.
3. **Ask a contributor on Resonance.** Prepare the contributor view. Open **contributor.html** beside the owner launcher in a separate profile on this computer. Keep both bearer links private. Both roles opt in before connection. Send only the approved question. Try the household question with nine interested households. Review the shortfall, then withdraw and end the session. Details disappear. The previously saved personal task remains.
4. **Plan a workshop with a team and an email guest.** On macOS, review the exact fictional goal before copying it to the organizer’s temporary private notebook. Open **workshop/organizer/open.html** and **workshop/contributor/open.html** beside your launcher in separate profiles. The guest uses the ordinary test mail client. With the default runtime, run the following command from the repository.

```sh
python3 scripts/trial-mail.py ../runtime/alpha-six/workshop/venue
```

Follow [the workshop steps](alpha-6-network.md#what-to-try) through the
receipt. Decide separately what to share. **End session** stops both
nodes and removes temporary mailboxes. The desktop receives no copy of
the result. Record your own next action if needed. A fresh workshop opens
with new identities. The two-round history and withdrawal exercise uses
the separate regression launcher.

Keep these roles on this Mac with invented details. Physical iPhone
access remains disabled. The standalone `alpha:6:mobile` and
`alpha:6:pair` commands remain available for focused tests.
[Decision 110](decisions/110-project-sessions.md) records the boundaries.

## Verify the service

Build once with `npm run build`. With the two paths above set, run the
following checks. Without `PLANETARY_PAIR_DEPS` the browser suite uses a
channel double and omits the macOS workshop. The separate network check
requires the actual prepared runtime. Allow several minutes for normal
relay quotas.

```sh
PLANETARY_PAIR_DEPS="$RESONANCE_DEPENDENCIES" node --experimental-transform-types --test tests/alpha-six-service.e2e.ts
node --test tests/live-companion.local.ts tests/live-workshop.local.ts
node --experimental-transform-types --test --test-name-pattern=Unified tests/alpha-six-network.local.ts
```
