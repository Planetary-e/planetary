# 054 · Test memory from owner utterances to cited answers

18 December 2026 · Local evaluation tool · [Experiment](../experiments/EXP-066.md) · [Run instructions](../../benchmarks/README.md#conversation-memory-evaluation-v1)

## Context

[Decision 053](053-personal-memory-evaluation.md) isolates retrieval given reviewed facts, correct dates and manually prepared links. The owner experience also depends on whether the assistant can form those claims, tell a correction from a disagreement, recognize missing information and ask a useful question. A retrieval score alone cannot resolve those uncertainties.

## Decision

**Conversation memory evaluation v1** is an extension of Personal memory evaluation v1. The process tests a complete synthetic sequence using four views of the same evidence. It scores extraction and the reader separately and tracks exact answers with supporting source identifiers, omitted sources, needless questions, unsupported or miscited answers, retention and cost. It has no authority to alter production knowledge, grant permission, share evidence or trigger an action. Helpfulness of the generated clarification to a real owner remains unmeasured.

1. Save each fictional owner utterance in the encrypted Planetary notebook under a fresh workspace key. The study treats consent to store these specific utterances as scripted input. Reopen the notebook, read only earlier messages and the new turn, and ask local Qwen for the proposed operation, value span, effective date and references to other records.
2. Reject invalid dates and missing value spans. Only two specifically authorized predecessor links in each script may be replaced. The model does not see those approvals. An incorrect predecessor is rejected, never repaired using the answer key. Skipping and making a new assertion remain model decisions. No claim is written to a real participant's knowledge.
3. Build a temporary timeline keyed by source. A confirmed change ends the earlier recorded version. Preserve the earlier effective interval as a separate version when appropriate. Keep disputed values alongside each other. The event source is distinct from the version used to index it.
4. Ask the same local reader with original utterances, extracted claims, independently specified reference claims, and necessary reference sources supplied directly. Keep each view in a separate call with no prompt cache. Score short answers, cited sources and clarification separately.
5. On explicit deletion, close the model worker, remove the specified sources and corresponding claims, clear the vector map and rebuild from the remaining sources. Repeat a historical query and check an unrelated remaining fact. Keep the final expiry test separate.

## Alternatives and consequences

Using only a hand-authored graph would hide writing errors. Using only unstructured messages would hide the effect of normalizing a correction. Running only the full system would conflate failed extraction with failed retrieval or reading. The deliberately supplied evidence control uses privileged labels and is unavailable in normal use.

The study's synthetic clock advances one hour of notebook time per scenario day. Dates in the claim graph remain integer scenario days. The source notebook is encrypted. Temporary claims and embeddings exist in memory during the experiment. The study has no persistent vector service or shared account. The assistant does not infer a right to retain a conversation from its content.

The primary reader receives the source, report day, effective day and claim text. It does not receive the relation identifying a dispute or the retrieval adapter's suggested action. A separate diagnostic tests the loss of that relation without changing the primary protocol. It uses known relation labels and cannot measure whether the writer inferred them correctly.

## Grounds for review

Revisit before product adoption with independently collected scenarios, variable numbers of events, owner-controlled consent decisions, corrections of corrections, competing sources, and sensitive information recoverable through surviving material. Minimize the number of questions people must answer. Require useful recall as well as successful forgetting. An owner-approved replacement, expiry or deletion is a control operation. No model result can override it.
