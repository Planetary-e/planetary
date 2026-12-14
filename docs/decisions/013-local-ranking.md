# 013 · Local ranking of unverified suggestions

Accepted for synthetic local evaluation · 14 December 2026

## Context

Finding a relevant peer in a signed index does not establish that the peer offers what was requested. In [EXP-008](../experiments/EXP-008.md) many searches returned a suitable offer that the final reviewer rejected. A local language model introduced additional latency and sometimes rejected good offers. Requiring participants to fill out a capability schema would add a separate task.

## Decision

Offer a reversible, opt-in change to Planetary's [private follow-up](010-local-clarification.md) and [reviewed preview](012-reviewed-search.md). Use the offline embedding model and transient evidence extracted from ordinary English sentences. Penalize weak task agreement, reject recognized contradictions and abstain on a close decision. Use the existing approval and revocation boundaries. Keep the original ranking available for paired tests. No hosted inference, model downloads or new fields in the discovery protocol.

A human statement, an inferred constraint and permission to act are distinct. A suggestion carries only its unverified status and publication reference. Discovery gives neither party permission to retrieve an original, contact the other participant, train on the description or send a task. The [Resonance adapter](../resonance-integration.md) handles discovery. A separately authorized connection and communication channel are needed for peer collaboration.

## Consequences

The [comparison](../experiments/EXP-009.md) changes local filtering, scoring and abstention together. Single-language rules miss some exclusions and can overrule useful evidence. The owner and requester still need to confirm any proposed agreement. Keep the [shared local evaluator](../threat-model.md#local-ranking) restricted to synthetic inputs. Revisit after independent judgments of real ambiguities, measurement across languages and a privacy design for separately controlled machines. Keep the browser's contact policy independent.
