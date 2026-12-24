# 128 · Guardian for shared tools

24 December 2026 · Synthetic preview · Extends [050](050-sovereign-reasoning.md), [112](112-sovereign-core.md), [126](126-table-tools.md) and [127](127-portable-tools.md)

## Context

**Intelligence can be shared. Authority cannot be inherited.** A collaborator, a trusted agent or a compromised publisher can distribute a harmful implementation. Even an authentic program can give a wrong answer or display misleading instructions. Assume that the recipient can mistakenly approve it. Keep local permissions and validation independent of the author, reviewer and inference provider.

## Decision

[Guardian](../../src/tools/guardian.ts) extends the existing host controls to one portable profile. Only a blank, bounded [table definition](../../src/tools/sheet.ts) may cross the signed exchange. The fixed profile defines purpose, grammar and runtime. It allows numeric inputs, arithmetic and reductions. There is no sender-supplied markup, JavaScript, dependency, grant, filesystem, network, messaging, inference or update callback. A locally installed worker evaluates the grammar. Importing executable source, arbitrary binaries or libraries remains disabled. No model is needed for these decisions.

1. An owner explicitly exports an active, locally created formula. The host signs the canonical profile, issuing key, increasing edition, issuance time, exclusive deadline, input width and formulas. Use the existing [ML-DSA-65 signer](../../src/signer.ts) with a separate software key for the project, a domain-specific digest and no transport credentials. Keep that key in the existing encrypted device ledger. Signing cannot accept an uploaded program or a peer's signing record.
2. Check size, canonical encoding, profile, grammar, signature, exact separately acquired signing code, edition, local blocks and time. Reject on uncertainty. The signing code identifies a key. The owner must independently establish whose key it is. No global identity or reputation is implied. A download is a copy. Anyone with a copy can redistribute it.
3. Before activation, run only the fixed numeric interpreter on a recipient-supplied fictional sample with distinct rows. Check every expected value, shape and output count. Integers must agree exactly. Fractional differences are bounded by the smaller of 1e-10 and four times machine epsilon times the magnitude. Failed checks cannot stage an offer. Passing is evidence about that sample only.
4. Approval is separate, scoped to the current session, project, revision and offer. A new edition starts as a new offer. Execution and explicit restoration verify the signed formula again. Stale or withdrawn requests cannot commit a worker result. Keep rollback under local control even when a newer edition has been accepted. Do not fetch updates.
5. The owner can block the exact formula fingerprint locally for seven days. Drop matching copies, preserve a distinct previous version for deliberate restoration, and refuse a re-signed identical definition. Keep at most 64 blocks and 64 accepted publisher records per project. Retain the highest adopted edition per publisher for up to seven days. Replay and block records survive forgetting the tool and a backward clock step within that project. Closing or deleting the project clears this device-scoped policy. These records are outside portable backups. Full device rollback and deliberate clock manipulation are outside the guarantee.

## Scope and alternatives

Manual unsigned formulas remain a clearly marked low-authority input. They cannot acquire signed status or replace a signed installation during its replay window. Never ask a recipient to open an untrusted HTML document. A genuine offline guest page still serves a recipient without Planetary, but the browser cannot authenticate an arbitrary copy. Older follow-up method imports have their own bounded grammar and local tests. They have no Guardian publisher signature.

Local generated JavaScript stays private to its project. New copies bind the exact approved definition to a local fingerprint. A changed or legacy unbound definition needs new review. Tool text is untrusted display data. Stored fields have no authorization meaning. The host remains responsible for containment. [Node permissions](https://nodejs.org/api/permissions.html) alone cannot establish malicious-code containment. [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/LLM_Prompt_Injection_Prevention_Cheat_Sheet.html) recommends independent permission checks and least privilege. Model commentary may help explain code in future but cannot authorize a tool.

## Consequences and grounds for review

Use ordinary calculations for occasional work. Signing, comparing keys and supplying independent expected values impose real effort. Retransmitting a method can reveal decisions and correlate its publisher. The signature does not establish semantic correctness. A different implementation can evade a formula-specific block. Signed releases cannot be recalled remotely. A compromised device or signing key requires separate recovery. No general source distribution, remote execution, automatic reconstruction or package installation until independent containment, dependency, update, abuse and recovery reviews support those paths. See [EXP-155](../experiments/EXP-155.md).
