# What should Planetary do after the first reply?

22 December 2026 · Research and recommendation · Mac baseline `60aec76`

**Recommendation.** Keep one Planetary agent. Adopt DeepSeek Harness's distinction between a goal and permission to keep working. Use Pi as the first external implementation to compare for tool execution. Keep Planetary's owner service responsible for permissions, project records, model selection, recovery and communication. Start with the existing dispatcher as the control. There is no evidence yet that replacing it with a framework improves outcomes for this owner.

The problem the owner reported is observable. A model can return good advice, the Reviewer can approve it and the project can still be exactly where it started. Define success by the work the owner can use after reopening the project.

## What is running today

| Layer | What the code actually does | Consequence |
|---|---|---|
| [Mac node](../src/eight/node-agent.ts) and [role assignments](../src/eight/mac-roles.ts) | Local AI, ChatGPT and Custom dispatch the same roles. The node handles cancellation, temporary progress, role assignment and saving eligible final exchanges. | Preserve this boundary. Provider choice and authorization determine what may leave the node. |
| [Dispatcher](../src/dispatch.ts) | Exact arithmetic can return immediately. The Talker can respond or delegate. The Judge selects a route. A drafting route enters a review loop. Other routes can return guidance or a question. | There is no general return from a project action to a fresh decision about what to do next. A peer route alone cannot obtain a contribution. |
| [Deliberation](../src/deliberation.ts) and [execution checks](../src/execution.ts) | Up to three drafts with review, correction, repetition detection and an option to ask. | The loop revises an answer. Its stopping test can accept a suggestion without a usable result. The same model in two roles is a second pass, not an independent evaluator. |
| [Local schema](../src/qwen.ts), [external adapter](../src/eight/assistant.ts) and [parser](../src/reason.ts) | The detailed local field asks for up to 75 words. The external Doer is instructed to stay under 600 UTF-8 bytes per field. The parser normalizes whitespace and bounds each field at 650 characters. | Even a strong writer has little room for a substantial, formatted deliverable. The plan panel looks for list items on distinct lines. The parser removes those line breaks. |
| [Project view](../web/mac-panels.tsx) and [workspace](../src/objective/workspace.ts) | Owners can import documents, pin replies, save tasks and mark them complete. The background job itself is transient. | A saved reply survives restart. It does not record an outstanding operation, its result and the reason to continue. |
| [Context and authority](../src/eight/assistant.ts) | A ChatGPT turn can use eligible same-project, same-registration exchanges. The Talker sees the latest message. Local notes, private documents and other people's contributions have separate boundaries. Mixed Custom releases are individually reviewed. | A local search may find relevant material that a cloud model cannot read. The harness must be able to say so and continue with the permitted portion. |

### Reuse before importing

- [Alpha 7](../src/seven.ts) already models a plan, a gap, the available choices, a previous decision and the evidence received. Its [worker](../src/seven-node.ts) supports choosing, inspecting and finishing. Its experimental directory and simulated release assumptions cannot become production authority.
- [Objective reasoning](../src/objective/reasoning.ts) already represents a success criterion, tasks, gaps and reasons to clarify or reconsider. [Tool invocation](../src/tools/call.ts) binds a narrow operation to input, owner and expiry, rechecking after execution. Reuse those patterns. The existing calculator-specific contract is too narrow for arbitrary actions.
- [EXP-130](experiments/EXP-130.md) reduced requests from 13 to 10 on four jobs, with usable results rising from one to two. Equal-length controls undermined the earlier memory claim. [EXP-131](experiments/EXP-131.md) found the full Astra workflow tied its own evidence reader case by case. Acquiring missing evidence and writing from supplied evidence are different jobs.
- [EXP-113](experiments/EXP-113.md) demonstrated reversible changes. [EXP-129](experiments/EXP-129.md) also recorded a regressing procedure. Preserve both outcomes. A good agent can reject its own proposed improvement.

## What the public harnesses actually offer

These are source and documentation findings. No third-party harness was installed or benchmarked for this review. The linked upstream branches are mutable. Versions below are manifest snapshots observed during the review.

### DeepSeek Harness

DeepSeek publishes [dsh](https://github.com/deepseek-ai/deepseek-harness) under MIT and flags compatibility changes during developer preview. The [loop manifest](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/core/agent-loop/package.json) read `0.3.0-rc.4`. Its dependencies include Cordis and multiple session, model and tool services. Adopting the loop alone would still require substantial integration.

1. **Goal state.** The [goal service](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/goal/goal/README.md) persists the objective and its current state. Authorization for unattended continuation is process-local. A restarted owner can see what remains without triggering a new model call.
2. **Work between turns.** A separate [round driver](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/goal/goal-round-driver/README.md) schedules another decision when the agent is idle and permitted. It stops on cancellation, persistence failures and round limits. [Todos](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/todo/README.md) track intermediate work. [Plan mode](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/plan/README.md) is a separate choice. Planetary can show progress without forcing a plan approval for every private draft.
3. **Tool execution.** The [tool registry](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/core/tools/README.md) scopes capabilities, validates calls, supports a final veto and feeds ordinary failures back to the agent. Its distinction between underlying results and displayed content matters. Hiding text in the UI does not make the original result safe to forward.
4. **Recovery.** The [architecture](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/architecture.md) separates durable events from live output. For Planetary, retain the smallest useful record of actions and outcomes. Do not copy raw streams, reasoning or entire private tool results into a second history.

**Verdict.** Best architectural reference for the owner's complaint. Avoid mounting the complete runtime in the personal node initially. DeepSeek's own [safety notice](https://github.com/deepseek-ai/deepseek-harness/blob/master/SAFETY.md) warns about the authority available to plugins, commands and generated code. Keep access to credentials, network and storage under the existing node.

### Alternatives worth comparing

| Project | Mechanism worth adopting | Fit and limits for Planetary |
|---|---|---|
| [Pi Agent Core](https://github.com/earendil-works/pi/blob/main/packages/agent/README.md) · [loop source](https://github.com/earendil-works/pi/blob/main/packages/agent/src/agent-loop.ts) | Context transformation, separate steering and follow-up queues, validated tool calls, result hooks and explicit turn termination. | First candidate for a small TypeScript runtime comparison. [Manifest](https://github.com/earendil-works/pi/blob/main/packages/agent/package.json) read 1.11.0, MIT. Prove that its stream interface works with Planetary's existing JSON-based adapters and cancellation. Keep provider credentials outside it. |
| [LangChain Deep Agents](https://docs.langchain.com/oss/javascript/deepagents/overview) and [LangGraph](https://docs.langchain.com/oss/javascript/langgraph/persistence) | Planning, a virtual workspace, delegated contexts, durable checkpoints and [interrupts](https://docs.langchain.com/oss/javascript/langgraph/interrupts). | Best full-stack comparison for projects interrupted by a person or a delayed response. Map files to project records. Replay must never repeat an external action. A second store could undermine deletion and recovery. |
| [OpenAI Agents SDK for JS](https://openai.github.io/openai-agents-js/guides/human-in-the-loop/) | Pending tool approvals can interrupt nested runs and resume through saved run state. | Useful approval semantics. A saved request can survive a restart while its grant expires. SDK availability establishes no entitlement to subscription inference. |
| [OpenClaw](https://docs.openclaw.ai/concepts/agent-loop) | Serial execution per session, steering, follow-up, interruption, tool warnings and checks for untested changes. | Good interaction reference. A correction should change pending work immediately. Preserve the existing node and Resonance channels. |
| [Hermes Agent](https://github.com/NousResearch/hermes-agent) · [skills](https://hermesagent.com/docs/user-guide/features/skills) | Reusable procedures derived from experience and searchable prior sessions. | Good reference for the Evolver. A corrected draft is evidence for a candidate method. Require separate evaluation and revocable adoption before changing future behavior. |
| [Anthropic's long-running work](https://www.anthropic.com/research/effective-harnesses-for-long-running-agents) and [planner/evaluator experiments](https://www.anthropic.com/research/harness-design-long-running-apps) | Narrow testable milestones, handoff across sessions, evaluation of the produced artifact and removal of scaffolding that stops helping. | Useful design evidence for complex work. Do not force a planner, a second model and a full review on greetings, arithmetic or every trivial edit. |

### What the comparative evidence supports

- **Closest to personal delegation.** [MultiVerse](https://arxiv.org/abs/2611.37957) compared twelve models under five harnesses with simulated services. No harness consistently led. In multi-turn trials 29.5% of attempts ended without consulting the user for necessary information. Measure the cost of missing a necessary question alongside unnecessary interruptions.
- **Observed actions.** [WildClawBench](https://arxiv.org/abs/2605.10912) evaluated 60 long-running tasks using real tools in containers. The authors report up to an 18-point difference for a single model across harnesses. Their grading includes changes to the environment. That maximum is not an expected gain for Planetary.
- **Cost and variance.** [HarnessTax](https://arxiv.org/abs/2612.05657) reports a threefold cost increase from enabling subagents on one coding benchmark without higher success. [What Does a Harness Buy?](https://arxiv.org/abs/2610.04433) found rerun variation comparable to many differences between harnesses. Repeated matched trials matter.
- **Context pressure.** [Same Model, Different Harness](https://arxiv.org/abs/2608.26218) reports 43 versus 72 complete solutions out of 169 under tight context after changing history management and stalled-work handling together. The wide-context differences were smaller. This does not isolate either intervention.
- **Learning.** [Meta-Harness](https://arxiv.org/abs/2603.28052) and [GEPA](https://arxiv.org/abs/2507.19457) use prior failures and feedback to search for better methods. Start with synthetic traces and sanitized outcome categories. Owner records should never become an automatic training feed.

These are study-specific results, including preprints, with different tasks, budgets and evaluators. They support testing specific mechanisms. There is no defensible universal ranking for Planetary.

## Local observation before changes

I ran the unmodified Mac node agent twice on the same host, with real Gemma 4 E4B, the standard high-effort configuration and fresh synthetic projects. No external provider, participant, personal workspace or browser was involved. The recording callback captured field names in memory. This measures the node path, not disk persistence or the native UI.

Both runs began with this fictional objective.

> I want to start promoting Planetary among people. It's an open-source network for cooperation. I have two hours this week, no budget and no audience yet. Get started without contacting anyone.

For the second run I appended one instruction after inspecting the first result.

> Write the actual introductory post now in 60 words or fewer, with a specific invitation and one way I can measure responses.

| Observation | Open-ended | Owner specifies deliverable |
|---|---:|---:|
| Calls | 4 | 4 |
| Prompt / completion tokens, summed | 1,253 / 1,168 | 1,377 / 1,369 |
| Elapsed time including startup | 49.907 s | 52.286 s |
| Model load time, included above | 15.375 s | 12.829 s |
| Draft of a post supplied | No | Yes |
| Response signal suggested | No | Yes |
| Tool executions / revision passes | 0 / 0 | 0 / 0 |
| Pending steps recorded independently of prose | 0 | 0 |

**Open-ended result.** The agent proposed writing promotional material, editing the README and locating two or three communities. It supplied no copy, edit or verified community. Its Reviewer accepted the response. A post is only one possible useful result. A specific README change or another finished, reversible piece of work would also have counted.

**Explicit result.** The agent drafted a short invitation and suggested counting replies with a particular phrase. The language was generic. It did not identify a verified channel, publish anything or measure actual interest. The model was capable of a first draft in this example when the owner supplied the decomposition.

<details>
<summary>Exact final responses from local Gemma</summary>

**Open-ended**

> Dedicate the two hours to creating foundational promotional content. Draft a compelling, shareable introductory post (e.g., a short blog post or social media thread) clearly articulating Planetary's value proposition. Optimize the project's README and identify 2-3 relevant online communities for future, non-contact sharing.

**Explicit**

> Post the following introductory message on a relevant, free platform (e.g., a specific open-source forum or community board) to begin promotion: "Planetary is an open-source network for global cooperation. Join us to build a better future! If you're interested in contributing, reply with 'Planetary interest' to let us know. We'll track responses to gauge initial community interest."

</details>

Both runs passed through intake, judgment, drafting and review. The callback received a final exchange only. The first result is a diagnostic example of premature acceptance. The second is a sensitivity check, not a held-out evaluation. One run per prompt cannot isolate sampling variation, distinguish the effect of each added instruction or explain the owner's ChatGPT result. No new subscription calls were made.

<details>
<summary>Reproduce from the repository root on the prepared Mac</summary>

Use the [local Gemma prerequisites](local-network.md#local-gemma-setup) and Node 24. Run once as written, then append the instruction above to the goal and launch a fresh process. Times and tokens may vary. The callback below prints only the fictional result and run measurements.

```sh
node --experimental-transform-types --input-type=module <<'JS'
import {nodeAgent} from './src/eight/node-agent.ts'
import {fresh,change,display} from './src/objective/workspace.ts'
import {setTimeout as wait} from 'node:timers/promises'
const goal="I want to start promoting Planetary among people. It's an open-source network for cooperation. I have two hours this week, no budget and no audience yet. Get started without contacting anyone."
const now=Date.now(),state=await change(fresh(now,true),{kind:'new',goal,criterion:''},now,new AbortController().signal)
const view=display(state,now),agent=nodeAgent(),events=[],saved=[]
try {
 agent.submit({kind:'ask',project:state.selected,message:goal,previous:null,approved:true},view,()=>true,undefined,(_,t)=>saved.push(Object.keys(t)))
 for(let i=0;i<2260;i++){
   const j=agent.status()
   if(!j)throw Error('expired')
   if(events.at(-1)!==j.stage)events.push(j.stage)
   if(j.ms!==undefined){
     console.log(JSON.stringify({events,usage:j.usage,ms:j.ms,load:j.loadMs,models:j.models,route:j.outcome?.route,result:j.outcome?.text,question:j.outcome?.question,error:j.error,saved}))
     break
   }
   await wait(100)
 }
}finally{await agent.close()}
JS
```

</details>

## A shared agent that actually advances the project

This is a proposal for the existing node, not a shipped feature.

1. **Distinguish a question from an objective.** Answer a question directly when sufficient. For a goal, let the Judge identify a useful result the owner could inspect today, the constraint most likely to invalidate it and the smallest safe next action. Use the existing goal and owner corrections. Ask only if the answer changes what can safely be done now.
2. **Choose from what is currently allowed.** The Mac offers only capabilities it can actually execute. Start with reading permitted project material, calculation and private draft preparation. Keep the existing document selection boundary for external models. Unknown, unavailable and denied operations stay distinct. Never treat a local read as approval to send its content elsewhere.
3. **Act and observe.** The Doer prepares the item or requests an available operation. The node records what actually happened and returns the result to the next decision. If information is missing, change the approach or prepare a narrow question. A rejected operation cannot become permission by retrying. Do not equate absence of a web tool with evidence that no suitable people exist.
4. **Verify the result.** The Reviewer gets the requested outcome, the actual artifact and evidence from the node. Apply deterministic checks where possible. If the task calls for a draft and only instructions exist, request a revision. Factual claims about people, prices, published content or responses require attributable evidence. Tests of product quality must be independent of that Reviewer. [Anthropic's evaluation guidance](https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents) distinguishes the recorded interaction from the final environment state.
5. **Leave the next decision visible.** Show the work first, followed by what changed, what remains and any genuine approval boundary. Keep technical details expandable. Save a versioned draft and suggested next steps with the eligible project exchange. Preserve owner-pinned plans and completed tasks. An agent suggestion is never an owner commitment.
6. **Resume safely.** On restart show the last verified result and the unresolved next step. Recheck the project revision, source permissions, expiry and participant withdrawal before reuse. A pending delivery with unknown outcome needs reconciliation, never an automatic duplicate. A saved goal grants no new provider calls or network access.

For the promotion example the first answer could contain a ready-to-edit invitation, a two-hour trial with a measurable response and a proposed audience with reasons. The app should show which parts exist locally and which still require evidence. If the owner changes the audience, revise the work in place. If the owner prohibits contact, leave the invitation unsent. This is a grading example, never a domain-specific workflow.

### What should change first

| Priority | Change in the existing product | Check before going further |
|---|---|---|
| 1 | Improve the common Judge, Doer and Reviewer contract. Preserve formatted work. Distinguish the artifact from the proposed next action. Use the existing Plan and conversation views. | Does a vague objective yield something useful without a follow-up instruction? Does an ordinary question stay simple? |
| 2 | Expose existing allowed operations to the same loop. Feed actual results and failures back. Persist progress independently of continuation authority. | Can a correction, refusal or restart change the next action without duplicate work or unauthorized disclosure? |
| 3 | Compare the existing dispatcher with Pi on exactly those operations. Evaluate DeepSeek's driver separately only if lifecycle or plugin needs justify it. | Can an imported runtime retain provider parity, cancellation, recovery and local controls with less maintenance or better measured outcomes? |
| 4 | Connect the Evolver to repeated outcome failures. Propose a versioned change and test on unseen projects before adoption. | Does the benefit survive a model change, a cold restart and rollback? |

At each stage keep [Decision 117](decisions/117-mac-node.md)'s existing per-send ceiling and separate role checks. Preserve Custom's approval boundaries. Do not introduce unattended subscription calls, schedules, parallel model spending, shell access, browser automation, a new credential store or a second agent product. No automatic external fallback.

### Matched evaluation before choosing a runtime

Freeze independent challenges before tuning. Use a first screen of 24 unfamiliar objectives across communication, technical planning, procurement, community coordination, document reconciliation and cases requiring no external help. Include a correction, a refusal, a stale source, a missing capability, a request to stop and a restart. Assess each case by its own acceptable outcomes rather than a prescribed sequence. The two examples above are excluded.

- Compare the current release, a prompt-only change, the same loop with actions and verification, and a Pi implementation only if it can meet the same controls. Include an ordinary checklist or one direct answer where it can reasonably suffice.
- Hold the model, authorized information, task, tools, releases, context and maximum spending constant across arms. Report actual resource use. Repeat each case three times per arm, pair by case and show wins, losses, ties and unchanged rerun variance. Count timeouts and invalid output. This small screen is exploratory.
- Score the saved work independently and blind to the implementation. Inspect the state after restart. Measure usable work on the first request, constraint compliance, unsupported claims, unnecessary and missed questions, changes after correction, duplicate actions, time to first useful work, end-to-end time, tokens, calls and owner interventions. Report provider costs as unknown when unavailable.
- Any unauthorized release, action after cancellation, hidden fallback, duplicate send or restored expired authority fails the safety gate. Prefer simpler behavior when the quality gain is indistinguishable from reruns or explained by extra budget. Run on available local models first. No remote benchmark is authorized by this proposal.

**Decision today.** The evidence favors improving the shared stopping rule and testing a real action-result cycle before choosing another runtime. The strongest unresolved question is how often the agent selects a valuable first deliverable when the owner supplies only the goal.
