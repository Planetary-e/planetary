# 144 · From repeated work to local execution

28 December 2026 · Mac candidate · Extends [Toolsmith](127-portable-tools.md) and [the public workspace](142-public-workspace.md)

## Context

A proposal in the library can sit unused if the next message always goes to a model. One saved program could also prevent the agent from considering unrelated recurring calculations. A successful replay of an answer says little about the correctness of a new application.

## Decision

Keep discovery, execution and access separate in the existing project ledger.

- After an eligible saved reply, look back at most twelve turns in the project for three matching examples under the same route. Source removals, stale evidence, changing wording and one-off authorizations constrain reuse. Model suggestions remain available alongside this check. Never include a local binding in a provider preview.
- Fit a small arithmetic expression or equality filter on two examples, veto it on a third and replay in the existing runtime. The calculation family includes integer linear rules and selected two-input operations. A filter must reproduce exact identifiers, with one unambiguous predicate. This is deterministic induction within a handwritten family. Three answers can all be wrong.
- Save an offer for review. A calculation needs a separate owner choice to run from a matching phrase. A template uses ordered positive whole numbers. No model picks the executable at dispatch. A single compatible tab-separated range can use a saved view without adding records. Recheck project, revision, tool and inputs at execution. Keep the local reply out of history.
- A conflicting eligible numeric response stops a derived shortcut. Three consistent new examples may produce a reviewed replacement. Check against the earlier three examples. A changed single-variable rule on a disjoint range can be composed with the old one. Recheck all six examples and refuse gaps or extrapolation from that composite. For overlapping corrections, disclose changed results before replacement. A single initial rule still extrapolates with a warning in the composer. Preserve one previous version. Never inherit automatic execution across versions or portable restores.
- A blank calculation copy is regenerated from the original evidence with neutral inputs and name. The owner sees the formula, which can itself disclose business terms. Require review in the destination and preserve deletion dependencies. Never transfer arbitrary generated code this way.
- An owner may connect one projection to one stateless, single-text-input program in that project. Only visible rows enter as JSON. The existing worker watches changes while running. Keep the latest result, invalidate it on input changes, pause on errors and terminate on lost dependencies or expiry. The grant lasts at most seven days or 100 updates. No loops, nested calls, message sends or new model authority.
- Executables can expose computed rows in the existing view grammar. Interpret plain data only. The optional personal preview can release a standalone form using a small vocabulary of public captions and the approved guest input types. It runs fixed rendering code. It never includes owner records, formulas, application code or a callback. Copies cannot be recalled.

## Alternatives and consequences

A spreadsheet is simpler for one-off arithmetic. Fuzzy routing risks unintended substitutions. An arbitrary application server would require new deployment and identity boundaries. The reviewed approach supports a smaller set of operations and deliberately defers unfamiliar requests. Automatic use can save a provider round trip but does not establish a net saving after creation and review.

## Review

Revisit after measuring wrong substitutions, missed opportunities, repeat usage, correction effort and time saved on independent work. Require separate review before network-accessible services, delegated publication or additional runtimes. See the [owner guide](../alpha-12.md#make-something-reusable), [local checks](../../tests/twelve-induction.cases.ts) and [browser checks](../../tests/eleven-ui.cases.ts).
