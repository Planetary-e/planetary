# 022 · Encrypted notebooks and optional local recall

14 December 2026 · Accepted for synthetic local trials

## Context

[Decision 021](021-personal-agent.md) made each confirmed note inspectable and temporary. Its word matching misses paraphrases. Earlier SQLite rows exposed reviewed text to anyone holding a database copy. A model can surface additional associations and can also make an irrelevant association sound useful.

## Decision

[Decision 030](030-offline-qwen.md) supersedes only the original model and helper choice below.

Keep the rules in the browser. At the owner's request, compare a preview of the last utterance with one to three individually selected active notes from this workspace. Whitespace is normalized in the preview. Require the authenticated local owner, current process scope and notebook revision. The explicit action covers one comparison. Abort on cancellation or notebook edits. Check validity before each inference and before displaying results. The owner can still pause, correct or forget while a comparison is running.

Use the installed Apple Foundation Models on-device language model through a short-lived local Swift process. Each pair gets a fresh session without tools. The only model inputs beyond fixed instructions are two strings. The helper generates a brief assessment internally and returns one of two decisions or an error. The owner sees possible connections using their own saved wording. No model output writes a note, changes a task, grants permission, contacts a peer or enters Resonance. Closing the panel discards the conversation. The rules work without the model.

Encrypt the full approved notebook including text, categories, IDs and deadlines with AES-256-GCM. Use a fresh 96-bit nonce per write and bind version, owner role, workspace name and revision as authenticated data. The independent random seed is protected under the workspace's device policy. Each notebook has its own wrapping material. The Mac uses Secure Enclave ML-KEM-768 and an authenticated key envelope. Linux uses the existing TPM sealing helper. The combined synthetic loopback demo can store a software seed in a separate owner-only file. Keep all runtime files outside both repositories.

Migrate the original singleton under a SQLite write transaction with secure deletion enabled. A failed migration leaves the previous database in place, potentially in cleartext. The model and notebook are optional for collaboration. Preserve deadlines and pause state. Reject unknown or damaged keys and ciphertext. Retain the selected provider through identity rotation or recovery. Start a separate workspace for a different provider. If local time precedes a recorded update, suspend access until the clock recovers.

## Alternatives and consequences

Automatically loading all notes would send unnecessary text to inference. A global memory could mix relationships. Using a peer credential for encryption would couple rotation and loss of personal history. Hardware protection increases dependence on the original device. There is no approved recovery, export or cross-device synchronization protocol for these notes. See [retention and host limits](../threat-model.md#private-agent-notes).

## Review

[EXP-016](../experiments/EXP-016.md) found better recall and more false associations. Keep results advisory and explicitly requested. Revisit broader use after blinded evaluations of unrelated requests, changes of mind, question quality, selective recall, interruption, recovery and informed owner review.
