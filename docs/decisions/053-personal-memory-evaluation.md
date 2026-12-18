# 053 · Evaluate personal memory before choosing a storage engine

18 December 2026 · Local evaluation tool · [First results](../experiments/EXP-065.md) · [Run instructions](../../benchmarks/README.md#personal-memory-evaluation-v1)

## Decision

**Personal memory evaluation v1** tests which evidence an assistant may use, which it should retrieve, and when it should ask its owner. It runs under the existing Memory and understanding group and reuses the component comparator. It cannot grant permissions, update anyone's memory, contact participants or deploy a store. A failed access check stops evaluation. Other indicators are paired gains and losses, stale evidence, missed clarifications, unnecessary questions, encoding cost and lookup time. Real owner effort and downstream answer quality remain unmeasured.

Keep the production notebook, lessons, consent checks and transport unchanged. Compare local strategies on the same invented evidence first. Separate retrieval quality from the ability to extract a fact, maintain an index, reason with a fact or give a helpful response. No storage product has been selected.

## Research and adaptation

This is a targeted review of primary papers and preprints. Studies differ in prompts, readers, budgets, datasets and scoring. Their published totals are not a common leaderboard. The pilot implements selected mechanisms and tests them on Planetary cases. It does not reproduce or rank the full systems.

| Question | Research finding or approach | Planetary adaptation |
|---|---|---|
| Where was knowledge lost? | LongMemEval separates memory construction, retrieval and use and includes revisions and abstention. [LongMemEval](https://arxiv.org/abs/2410.10813) | Give each strategy the same reviewed evidence. Grade source IDs and the decision to ask. Measure extraction and generation separately in later trials. |
| Is the extra structure useful? | A controlled comparison found that explicit memory did not consistently beat strong retrieval from original history. [Raw-history comparison](https://arxiv.org/abs/2610.24671) | Require simple lexical and vector controls. This first study starts from fact text. A future writing test must also preserve the original conversation as a control. |
| Do dates survive a late correction? | Graphiti represents evolving relationships. A separate bitemporal study distinguishes effective and recorded time and reports losses when filtering ranked results. [Zep](https://arxiv.org/abs/2501.13956) · [Bitemporal store](https://arxiv.org/abs/2607.26520) | Ask the same question about the same day at several knowledge dates. Compare two-clock filtering before and after the evidence cutoff. |
| Which representation helps? | Hindsight combines multiple retrieval paths and distinguishes evidence from opinion. Mem0 evaluates a graph variant alongside a simpler memory pipeline. [Hindsight](https://aclanthology.org/2026.acl-demo.27/) · [Mem0](https://arxiv.org/abs/2504.19413) | Compare BM25, local dense vectors, rank fusion and one-hop links separately. Treat graph links as a supplied input whose creation cost still needs measurement. Keep evidence and derived claims identifiable. |
| Can a correct answer still use bad evidence? | Memora measures reliance on invalidated information across changing histories. [Memora](https://arxiv.org/abs/2604.20006) | Count any stale item in the returned set, even if the first result is right. Report this separately from evidence coverage. |
| Who may see a result today? | GateMem evaluates utility, authorization and forgetting across participants. MemCut distinguishes search suppression from residual recoverability. MemJoin tests what jointly visible clues can reveal. [GateMem](https://arxiv.org/abs/2606.18829) · [MemCut](https://arxiv.org/abs/2610.21405) · [MemJoin](https://arxiv.org/abs/2610.24359) | Require current permission even for historical queries. Reject cross-owner or cross-peer records and derivatives with missing sources. Physical erasure, hidden associations, index leakage and inference across authorized fragments need separate tests. |
| Does more history help? | BEAM studies degradation as conversations grow. [BEAM](https://arxiv.org/abs/2510.27246) | Keep queries fixed and add distractions. Measure the SQL access path separately. Row counts do not measure conversational reasoning capacity. |

## Storage implications

For the next prototype, consider a private evidence log with stable source identifiers. Keep claims with effective and recorded intervals, links between assertions, and a rebuildable semantic index referencing those identifiers. This permits different storage strategies without treating duplicate representations as independent observations. Direct permission checks must also cover derived data. Profile indexes as sensitive data in their own right.

A useful test for an assistant supporting independent living is a changed lift arrangement. A relative reports on Thursday that a Tuesday pickup changed on Monday. Reconstruct the Tuesday plan as understood on Tuesday, the corrected account for Tuesday, and what the assistant may disclose on Friday after a family sharing grant expires. These are three separate judgments. This example motivates the design and was not a field trial.

## Alternatives and review criteria

A graph server, vector database or outsourced reasoning service would add deployment and privacy obligations before we know which operations benefit. Use the existing local runtime while validating retrieval. Keep the explicit correction workflow from [Decision 052](052-lesson-review.md). Semantic similarity alone cannot establish that two assertions are mutually exclusive.

Revisit the decision after an independent longitudinal trial with natural conversation, ambiguous identities, repeated events, missing evidence, separately annotated changes and owner-controlled forgetting. Compare source recall with and without the correct evidence supplied to the same reader. Test authorization again before release. Block deployment for unauthorized disclosure, revived records, or inability to abstain reliably. No percentage threshold for field use has been established.
