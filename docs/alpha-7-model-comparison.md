# Which other models are worth testing?

Research proposal · 21 December 2026 · [Task assignments](alpha-7-model-assignments.md) · [Scored profiles and sources](../benchmarks/model-comparison.csv) · [OpenAI catalog coverage](../benchmarks/openai-catalog.csv)

**Test Luna max against Qwen4 35B-A3B xhigh first for memory.** Both scored 24 on the Artificial Analysis Intelligence Index v5.1. On Terminal-Bench 4.1 Qwen scored 21.2% against Luna’s 12.6%. On GDP.pdf the order reversed, 39.4% for Luna and 31.4% for Qwen. The same overall score can hide differences even on public tasks. Neither result measures whether an agent preserves a refusal, distinguishes a correction or forgets an expired record. [Direct comparison](https://artificialanalysis.ai/models/comparisons/qwen4-35b-a3b-vs-gpt-6-luna)

For a stronger open-weight memory candidate, compare Terra high with DeepSeek V4.1 Flash 1214 max. Both scored 38. For professional synthesis, the closest measured reference to the Astra high configuration requested in [EXP-131](experiments/EXP-131.md) is Claude Fable 5.2 high. Both scored 58. These are hypotheses for a paired test. An API benchmark and an isolated CLI trial can have different tools, prompts and budgets. [Terra and DeepSeek](https://artificialanalysis.ai/models/comparisons/deepseek-v4-1-flash-vs-gpt-6-1-terra), [Astra and Sol](https://artificialanalysis.ai/models/comparisons/gpt-6-3-astra-vs-gpt-6-2-sol), [Fable and Haiku](https://artificialanalysis.ai/models/comparisons/claude-fable-5-2-vs-claude-haiku-5-5)

## How to read the comparison

Each row holds one OpenAI model and effort fixed. Within each of the three comparison groups, find the smallest absolute difference in published index points and show every tied candidate within two points. I chose two points to keep the shortlist small. It has no statistical or qualification meaning. A dash means no close profile among the measured candidates here. Scores are rounded index points, not percentages or a linear measure of intelligence. Effort names are provider-specific. Compare exact configurations, including the default fallback setting in the Anthropic benchmark where reported. For example, Astra low and Astra high score 39 and 58.

The table abbreviates Gemini 4 Neon, Carbon and Hydrogen. Helium is Gemini Helium. The open-weight column uses the four exact releases listed below. No score was assigned to our quantized Gemma E4B installation. Keep its actual [Planetary results](alpha-7-model-assignments.md#what-we-have-measured) as a local control.

| OpenAI profile | Index | Anthropic | Google | Chinese open weights |
|---|---:|---|---|---|
| GPT-6 Luna non-reasoning | 9 | — | — | — |
| GPT-6 Luna low | 9 | — | — | — |
| GPT-6 Luna medium | 16 | Haiku 5.5 low 17 | — | Qwen4 non-reasoning 14 |
| GPT-6 Luna high | 19 | Haiku 5.5 low 17 | Helium minimal 21 | — |
| GPT-6 Luna xhigh | 21 | Haiku 5.5 medium 22 | Helium minimal 21 | — |
| GPT-6 Luna max | 24 | Haiku 5.5 high 26 / Haiku 5.5 medium 22 | Helium low 25 | Qwen4 xhigh 24 |
| GPT-6.1 Terra low | 25 | Haiku 5.5 high 26 | Helium low 25 | Qwen4 xhigh 24 / GLM max 26 |
| GPT-6.1 Terra non-reasoning | 28 | Haiku 5.5 high 26 | — | GLM max 26 |
| GPT-6.1 Terra medium | 34 | Haiku 5.5 max 34 | Hydrogen medium 36 | DeepSeek high 36 |
| GPT-6.1 Terra high | 38 | — | Neon low 39 | DeepSeek max 38 |
| GPT-6.1 Terra xhigh | 41 | — | Helium medium 40 | Kimi 43 |
| GPT-6.1 Terra max | 47 | Sonnet 5.6 low 46 | Hydrogen high 47 | — |
| GPT-6.2 Sol low | 36 | Haiku 5.5 max 34 | Hydrogen medium 36 | DeepSeek high 36 |
| GPT-6.2 Sol medium | 48 | Sonnet 5.6 medium 49 | Hydrogen high 47 | — |
| GPT-6.2 Sol high | 51 | Fable 5.2 low 51 | Neon medium 51 | — |
| GPT-6.2 Sol xhigh | 52 | Fable 5.2 low 51 | Carbon medium 53 / Neon medium 51 | — |
| GPT-6.2 Sol max | 54 | Fable 5.2 medium 54 / Sonnet 5.6 high 54 | Carbon high 55 / Carbon medium 53 / Helium xhigh 55 | — |
| GPT-6.3 Astra low | 39 | — | Neon low 39 | DeepSeek max 38 |
| GPT-6.3 Astra medium | 54 | Fable 5.2 medium 54 / Sonnet 5.6 high 54 | Carbon high 55 / Carbon medium 53 / Helium xhigh 55 | — |
| GPT-6.3 Astra high | 58 | Fable 5.2 high 58 | Neon xhigh 59 / Neon high 57 | — |
| GPT-6.3 Astra xhigh | 59 | Fable 5.2 xhigh 59 / Opus 5.6 medium 59 / Opus 5.6 low 59 / Sonnet 5.6 max 59 | Neon xhigh 59 | — |
| GPT-6.3 Astra max | 61 | Opus 5.6 high 61 | Neon xhigh 59 | — |

The [index methodology](https://artificialanalysis.ai/articles/artificial-analysis-intelligence-index-v5-1) covers nine evaluations. The [64-profile snapshot](../benchmarks/model-comparison.csv) records a primary measurement URL per profile. Additional comparisons come from [Terra and Luna](https://artificialanalysis.ai/models/comparisons/gpt-6-1-terra-vs-gpt-6-luna), [Opus 5.6](https://artificialanalysis.ai/models/claude-opus-5-6), [Sonnet 5.6](https://artificialanalysis.ai/models/claude-sonnet-5-6), [Neon and Carbon](https://artificialanalysis.ai/models/comparisons/gemini-4-neon-vs-gemini-4-carbon), [Helium and Hydrogen](https://artificialanalysis.ai/models/comparisons/gemini-helium-vs-gemini-4-hydrogen), [Kimi](https://artificialanalysis.ai/models/kimi-k3-1-pro) and [GLM](https://artificialanalysis.ai/models/glm-5-3-flash). Live results can change. Refresh all rows against a common version before comparing future releases.

## What an owner could host

| Short name | Release and model card | Deployment question |
|---|---|---|
| Qwen4 | [Alibaba Qwen4-35B-A3B](https://huggingface.co/Qwen/Qwen4-35B-A3B) · Apache 2.0 | The card describes 3B active parameters and additional embedding and prediction weights. A 3B active count cannot predict resident memory. Test the exact artifact, context and runtime before assuming it fits a Mac. |
| GLM | [Z.ai GLM-5.3-Flash](https://huggingface.co/zai-org/GLM-5.3-Flash) · MIT | Compare against Luna and Qwen on extraction and missing evidence with the same record limits. |
| DeepSeek | [DeepSeek V4.1 Flash 1214](https://huggingface.co/deepseek-ai/DeepSeek-V4.1-Flash-1214) · MIT | Check server capacity before a trial. Keep high and max separate. |
| Kimi | [Moonshot Kimi K3.1 Pro](https://huggingface.co/moonshotai/Kimi-K3.1-Pro) · custom license | The card reports 2.8 trillion total parameters. No local fit assumed. Check license and serving requirements separately. |

No checked open-weight profile comes within two points of Astra high in this sample. Narrow tasks may still be achievable locally. A downloadable model and a hosted endpoint using its name have different disclosure boundaries. A locally quantized variant needs its own evaluation.

## Coverage of OpenAI models

The [catalog inventory](../benchmarks/openai-catalog.csv) covers all 112 entries shown in the [OpenAI public catalog](https://developers.openai.com/api/docs/models/all) on the snapshot date. Of these, 43 appear outside the retired section, 23 are deprecated and 46 are marked shut down. Each entry is counted once, without expanding aliases into dated snapshots. Nine names appeared in this installation’s visible Codex model list. Visibility does not authorize product access or spending.

- **Current general models.** The four main families are covered at every effort with a comparable score in the cited release tables. Unscored CLI modes such as Astra persistent are unassigned. The public benchmark includes some non-reasoning profiles absent from the local picker. See [OpenAI model selection](https://developers.openai.com/api/docs/guides/model-selection), [Anthropic models](https://platform.claude.com/docs/en/models/overview) and [Google models](https://ai.google.dev/gemini-api/docs/models).
- **Earlier reasoning releases.** The CSV gives a proposed task family only. For example, GPT-5.4 mini could enter the Luna task tests. Its score stays unknown. The [GPT-6.2 Astra](https://artificialanalysis.ai/models/gpt-6-2-astra) and [GPT-6.1 Sol](https://artificialanalysis.ai/models/gpt-6-1-sol) pages showed no current aggregate at inspection. Never carry the current generation’s score backward. Test gpt-oss-20b and gpt-oss-120b separately as self-hosted controls.
- **Other capabilities.** Compare speech and live models on transcription errors, response delay and interruptions. Compare embedding models on relevant records retrieved under the same authorization filter. Evaluate image quality, moderation and restricted specialist endpoints separately. Exclude moving aliases and retired models from routing.

## What the Evolver should do with these results

Use the shortlist only to nominate candidates for a specific [task](decisions/104-task-requirements.md). First apply permission, locality, hardware and spending constraints. Then run a paired trial with the exact deployment and held-out owner tasks. Compare errors that could change an action separately from latency, cost and corrections. Recheck every model or method change. If no approved option qualifies, keep the work private and surface the unresolved decision. No runtime code consumes these files.
