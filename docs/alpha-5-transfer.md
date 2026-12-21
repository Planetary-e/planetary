# Alpha 5 · From guest to independent owner

20 December 2026 · Synthetic evidence, single Mac

**Finding.** A guest could reply before enrollment and later start an independent empty objective history. An independently learned reminder order agreed with a public copy. Comparing the copy produced no measurable improvement over learning the order locally. The two tests below concern different boundaries. Neither a real adoption nor a new enrollment screen was tested.

## What ran

1. **Network transport.** The existing [sharing exercise](../scripts/objective-share.ts) delivered one order through two real temporary Resonance stores and a loopback relay. The receiving peer went offline before the send. After reconnection, exact inspection, independent local confirmation, owner approval and rollback succeeded. The measured exercise took 1,042 ms after adapter loading. Resonance remained at `bfa248da85b1784ba3713c9a0b7d2c5bbe7143be` with a clean checkout. See the [original protocol and limitations](alpha-4-sharing.md). The application payload was 49 bytes before transport overhead.
2. **Voluntary transition and local comparison.** The [adoption test](../tests/alpha-five-adoption.cases.ts) exercised the [temporary SMTP route](../src/objective/letters.ts) with a fictional business contact. Mira offered a conversation about a public pilot without promising a contract. Her negative enrollment decision created no workspace. For the separate affirmative branch a test helper created an independent [owner vault](../src/first-store.ts) with its own local software key. It explicitly cleared the sample portfolio and initialized the workspace with no notes. The reopened vault contained no inherited goals, contacts, private notes, model settings, approvals or learning history. A second enrollment attempt could not replace it.
3. **Scope and re-verification.** The adoption test replayed the same public permutation as a fixture. It did not receive a live packet from step 1. The recipient opted into the product's delivery-based learner, reordered checks for a translator rota and shared repairs, then validated the frozen order on an archive audit. A blank learner and either of the first two projects alone were insufficient. The comparison rejected revoked, mismatched, expired and denied permissions, incomplete orders, extra data and an inconsistent order. Inspection alone left local state unchanged. Separate version approval activated the recipient's own candidate.
4. **Restart and rollback.** After reopening, a joint garden delivery project showed the fallback first. Changing the need for help to solo or stopping learning restored the source check first. The sender's private note stayed with its author, and the recipient had no copy of the earlier email. The successful adoption test took 283 ms including temporary SMTP, scripted actions and vault operations. No model was invoked.

## Interpretation

The recipient with the copy and the control approving the local version directly ended with identical learning state. Both needed two local corrections, a third qualifying outcome, learning permission and activation. Sharing added transport and review. Prefer local learning for this method. No adaptation effort was needed because both fictional owners wanted the same public order by construction. The exercise says nothing about a method that works differently across models or helps an owner without matching history. No inference fees were incurred. Device cost and human time are unknown.

The only application data in the network exercise was `["fallback","source","limits","consent","review"]`. Even a permutation can reveal a preference. Transport metadata, physical device independence, malicious supervisors, secure deletion and safety under account compromise were outside the test. The tests do not transfer the guest's identity, grants, custody of any shared record or a means of contacting the inviter. The new vault uses the existing fictional app, which still has built-in sample identities and public offers. An ordinary reset can restore demonstration notes. Before a personal deployment, separate guest initialization from demo defaults and independently review enrollment, recovery and authorization for each retained item.

## Reproduce

Run from Planetary with Node 24 and installed project dependencies. The first command needs only synthetic loopback SMTP and local temporary storage. The second requires the [prepared read-only Resonance checkout and dependencies](alpha-4.md#ask-a-second-person-on-this-computer). No personal profile or external account is needed.

```sh
node --test tests/alpha-five-letters.cases.ts tests/alpha-five-adoption.cases.ts
node --experimental-transform-types scripts/objective-share.ts --synthetic-only ../resonance "$DEPS"
```

The [letter tests](../tests/alpha-five-letters.cases.ts) cover free-form replies, incomplete and misunderstood questions, corrections, natural refusals, explicit refusal and withdrawal, invalid input and cancellation. Only exact whole-message test controls `DECLINE` and `WITHDRAW` change the return status and suppress the body. Any other text stays untrusted. A guest's reply never constitutes a grant to store, forward, learn, infer or follow up. No real email, external enrollment or personal data were used.
