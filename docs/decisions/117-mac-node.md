# 117 · Background personal node on macOS

22 December 2026 · Local synthetic validation · Extends [116](116-owner-assistance.md)

## Context and alternatives

The previous Mac interface could search the fictional owner's records, calculate, run an approved provider job or start a contributor session. Its ordinary message path never called the local agent dispatcher. Closing the window terminated the service. Keeping a hidden web page as the worker would make work vulnerable to WebKit suspension. An always-on login service would extend the lifetime of the unlocked node.

## Decision

**Mac node v1** uses the existing first-owner service in a private child process. The node owns one bounded request even while the window is hidden. Dock and menu bar reopen the window. Quit closes the control pipe, cancels work and closes the service. The app does not install a login item. The personal workspace starts empty with its own encrypted store, inference settings and recovery records. The old fictional workspace has its own process and paths. Only the model files can be reused automatically.

On a new, compatible Mac the composer presents **Ask Gemma on this Mac**. Sending explicitly requests a local turn. Opening a project, reopening the window and receiving a contribution never launch inference. The owner can turn local replies off, including before the first send. This is a separate dispatcher from per-role assistance. It does not grant any qualification, promote Gemma to a provider role or send any data to another provider. The earlier failed planning probes remain relevant reasons to review the output.

Talker, Judge, Doer and Reviewer use the same pinned local model. Exact arithmetic can bypass the model. The node controls context, time, cancellation and writes. The model can produce a suggestion or request a decision. A peer recommendation cannot initiate a connection. Local turns pause during contributor sessions. Partner messages, unconfirmed observations, other projects and provider credentials are excluded. A new revision, expiry, cancellation or quit invalidates the temporary result.

## Consequences and review

Inspect per-turn counts, background completion time, reuse after restart, stale answer releases and cross-project disclosures. The [Mac test](../mac-app.md) measures the lifecycle. It cannot establish general model quality, power consumption during long sessions or security for sensitive information. Review before unattended startup, remote access, new permission scopes or durable chat capture. Keeping the window closed leaves the account session active on this Mac.

## Follow-up · Talker and reviewed Mac plan use

The node can verify and load Gemma when local replies are enabled at launch or when the composer gains focus. Preparation has no inference input. Two local slots share the same model with a full context per slot. The Talker's acknowledgments and short concurrent answers are display-only. The Doer cannot use those answers as evidence. The node retires the worker after 90 idle seconds. An edit that invalidates a turn, cancellation or quitting discards the associated worker. Reusing the worker within the same conversation reduces startup wait at the cost of resident memory.

The owner may explicitly link the original Mac installation’s Planetary sign-in for reviewed requests under [Decision 116](116-owner-assistance.md). A local exclusive lock protects the original registration during use. The personal node pins the selected profile, with no transfer of project records or registration secrets. A missing, busy or different profile cannot silently replace it. The provider switch uses current discovery and scoped test results. A specific model, reviewed text and one-time approval are still required. No cloud worker runs on its own.

The adapter asks for server-sent events and bounds the raw stream before decoding. HTTP status and content type alone cannot prove completion. Require an actual completed event with the selected model, assistant text and measured usage. Keep bounded diagnostic fields in memory for inspection without returning raw upstream errors. See the [request contract](https://developers.openai.com/siwc/token-sharing-open-source/models-and-inference) and [failure guidance](https://developers.openai.com/siwc/token-sharing-open-source/errors-and-recovery).

## Follow-up · Remember the owner’s provider

The personal composer stores a single active choice in the encrypted node settings. Local Gemma and ChatGPT subscription are mutually exclusive. Manual work remains available. A subscription choice applies only to the reviewed planning route. It does not change general sharing preferences. Category exclusions and the public-only declaration still apply.

On explicit selection, prefer the existing eligible planning model for this account. Otherwise rank passing subscription models by the existing evidence score and then by screening latency. If none qualifies, offer one fictional check for review. A user must approve it separately. The node never substitutes a historical score or automatically tries a second provider. On restart, defer catalog discovery until the owner asks for another review. Require the exact saved account and model for that preview. A missing model pauses the request. Switching providers invalidates any outstanding ticket.

## Follow-up · Custom assignments v1 (superseded by v2)

Keep Local AI (all Gemma) and ChatGPT (direct planning) as presets. Custom uses the existing dispatcher with separate engines per role. The personal node stores the assignments. A turn cannot supply its own model identifiers. The Talker and Judge remain local to avoid disclosing messages before deciding if help is needed. The Doer and Reviewer can also use independently checked external models. Assignment grants no authority to transmit, contact a participant or write a record.

A hybrid turn omits project context, saved drafts, notes and earlier messages from the entire pipeline so local output cannot silently relay those inputs. Only the current request and the current turn's candidate or feedback enter structured prompts. Check the payload size, role qualification, resource identity and project lifetime. Bind a one-use preview to the live turn. Require separate approval of each external request, including a revision. The node reuses the existing subscription and server adapters and their usage log. No automatic retry with another provider. A changed project or permission invalidates pending work.

Use one local worker at a time on memory-constrained Macs. A switch between models retires the previous worker, temporarily interrupting concurrent quick replies. Keeping separate resident models would require a separate resource assessment. Stage times include waits for model loading and owner approval. Role assignment and approval are distinct from the existing advanced single-task controls.


## Custom assignments v2 · All four roles

The owner may choose a qualified external resource for any combination of roles, including all four. This replaces the v1 limitation on the Talker and Judge. Local AI and direct ChatGPT remain separate presets. The Mac still owns the dispatcher, policy checks, model selection, credentials and network. A model suggests a next step from a fixed vocabulary. It cannot grant permissions, open connections, choose endpoints or order another provider call. The owner can still work without inference.

Any external assignment activates the reduced context described above. Bind the Talker to the understanding check and the Judge to classification. Give each only the current message as task data. A Talker acknowledgment is display-only. The Judge cannot see it. Even an approved Judge request cannot preapprove drafting. The optional concurrent quick reply remains a local-only feature because it uses the active task and a second message outside the normal sequence of reviews.

Reproduce with `npm run test:alpha:8` on a prepared checkout. The Custom tests exercise the four distinct resources in order, verify the number of reviewed calls and compare their text with the releases. A forged approval or revoked permission must lead to zero further requests. Service doubles establish dispatch and denial behavior. Live response quality and latency remain unmeasured.

## Follow-up · Direct ChatGPT messages (superseded)

Use the personal composer as the review surface for owner-authored direct planning messages. Show the destination beside Send and expose the exact outgoing text on demand. A foreground Send approves that message only. The first send can remember the owner's plan settings confirmation in memory for up to 15 minutes within one project. This is a fixed upper bound, subject to earlier workspace expiry. The server consumes and rotates a random receipt, checks both elapsed and wall time, compares the full outgoing text and repeats the normal single-use authorization checks. An invalid attempt consumes the receipt. No model or background task receives it.

Keep explicit one-off checks for public-only sharing, model qualification, Custom agent steps and the fictional workspace. Keep previous exchanges, notes and files out of direct messages. This limits the model’s ability to interpret references to earlier replies. A future option to share context would need a separate disclosure choice.

## Follow-up · Project conversations

The composer represents a single owner and a separate conversation for each project. Save completed direct ChatGPT exchanges and fully local results in the encrypted personal workspace. The 15-minute limit was an implementation choice. Keep the local worker’s temporary state separate from the durable conversation. The owner can pin an answer, use it for tasks, remove the conversation or continue after restart.

Let the owner opt in once to conversational ChatGPT use for the selected registration and model. Each Send still requires an active owner session, current revision, eligible model, current permissions and an exact server reconstruction of the outgoing request. The input includes up to twelve recent eligible turns within 24 KiB. No cross-project transfer, silent local-to-cloud transfer, background calls or access to participant messages. Store the choice separately from backups. Restoring a conversation strips provider associations. Public-only messages, model checks and mixed Custom releases retain their explicit boundaries.

Expose planning and collaboration controls when the owner needs them. Keep experimental assessments and manual overrides under project settings. Pinning selects a reply as the plan. It does not mark any work complete. Provider answers remain unverified.

## Follow-up · One agent across inference choices

The personal ChatGPT composer previously bypassed the dispatcher. Retire that path. All three presets submit to the same node worker and use the same Talker, Judge, Doer, Reviewer, calculator and stop conditions. ChatGPT assigns the selected registration and model to every role via the existing external adapter. Custom retains separate per-step approvals. No provider receives authority to contact another person.

An old direct-reply preference cannot authorize multiple calls. The owner can approve one bounded turn or save the new choice on this Mac. A send permits up to eight role calls and up to four missing fictional checks. Reuse valid check results. Apply existing checks for each role and stop on failure without fallback. The owner may cancel, and closing the window alone does not cancel. A one-off turn excludes history in both directions. The conversation preview displays the eligible data, since future drafts and corrections are unknown at send time.

Private local context and provider-authorized history remain distinct. Test matching role inputs using equal authorized data. Identical routing code does not imply identical model decisions, output quality or latency.

## Follow-up · One bounded work loop

Use Pi for iteration and DeepSeek Harness for per-turn goal state and tool dispatch in the Mac node. [EXP-141](../experiments/EXP-141.md) established compatibility. It did not establish a general quality advantage. Keep the existing dispatcher, model connections, owner policy, encrypted workspace and network authority in Planetary. Early answers, exact arithmetic and owner decisions can terminate before the work loop.

The child runs with Node permissions, a minimal environment and a read allowance for its module and dependencies. Its goal is an opaque task for this turn. It gets operation names and receipts. The parent keeps the actual objective, model calls, inputs, arguments, results and approvals. The child cannot select an additional tool or redirect an argument. Planetary checks each requested step against the pending model decision and the current job. This isolates the integration from routine access to project content. Node permissions are defense in depth and do not establish isolation against malicious native code.

The Doer can request an exact calculation, search confirmed current project notes on a fully local route or submit work to the Reviewer. The next decision receives actual results. Keep the three-draft and eight-agent-call limits including tool decisions. A failed or duplicate operation closes further tool requests. A repeated draft, stale project, cancellation or exhausted budget cannot commit an unchecked draft. The local transcript and edited copies inherit note dependencies. Existing ChatGPT history rules and Custom review steps still apply. No DeepSeek inference service, shell, background continuation, messaging or web access is enabled by these packages.

The Mac role check makes the citation requirement explicit for verification. The claim itself must be cited along with the necessary observations. The grade and archived comparison prompts are unchanged.

## Follow-up · Progress and project actions

The following replaces the earlier Mac call, revision and quick-question ceilings. EXP-141 keeps its original comparison budget. The owner selects assistance. The shared harness decides when to stop. There is no per-turn call budget, maximum choice or renewal dialog for the ChatGPT preset. Stop on completion, a missing owner decision, stalled work, repeated drafts or review points, invalid tools, lost permission, provider failure or cancellation. Keep context, inactivity, disclosure and included-allowance checks independent. A novel but unproductive sequence may still consume considerable allowance. Custom keeps its per-disclosure review.

| Component | Responsibility and authority | Check |
| --- | --- | --- |
| Project work v2 | Pi sequences decisions. DeepSeek maintains the session, goal and tool registry. The node validates each operation. Only checked drafts can become results. | Same local and subscription projections through 108 scripted calls, plus cancellation and repeat tests |
| Specialist v1 | One independent inference request on the parent role model per brief. Return a finding. No tools, delegation, other context or authority. | All four roles exercise consultation. Duplicate briefs and recursive results fail closed. |
| Project actions v1 | The desktop owner can authorize a specific query, one message or local work. No access from participant sessions. Encrypted local checkpoints and receipts remain separate from portable state. | Five reviewed steps across restart, no duplicate send after ambiguous handoff, no dispatch after expiry or revocation |

The process records running state before I/O. After interruption, pause a local step, fail a search or mark mail delivery uncertain. Review and remove uncertain mail only after checking the relay. The application cannot guarantee exactly-once delivery across loss or rollback of the entire device. The owner must open Planetary to run due work. No system scheduler, external account setup or operating system privilege is installed.
