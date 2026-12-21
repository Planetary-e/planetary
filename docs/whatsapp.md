# WhatsApp interoperability review

14 December 2026 · Engineering assessment for synthetic development. Production access remains unapproved.

## Three distinct routes

| Route | Product boundary |
|---|---|
| DMA third-party chats | Human communication between eligible services under [Article 7 of Regulation 2022/1925](https://eur-lex.europa.eu/eli/reg/2022/1925/oj/eng). Meta reports [one-to-one rollout](https://about.fb.com/news/2025/11/messaging-interoperability-whatsapp-enables-third-party-chats-for-users-in-europe/) and [initial group rollout with Balsio](https://about.fb.com/news/2026/12/messaging-interoperability-whatsapp-brings-group-messaging-to-third-party-chats-in-europe/). Availability depends on partners, region and user opt-in. |
| [WhatsApp Business Platform](https://business.whatsapp.com/products/business-platform) | Business messaging under its own access, pricing and policy terms. It cannot establish consumer interoperability eligibility or permission to read unrelated chats. |
| [Third-party agents](https://www.whatsapp.com/legal/third-party-agents-terms) | A separate platform for user-selected third-party services. Its terms apply to those interactions. No integration or permission to act in a personal conversation follows from its existence. |

## Requirements and decision

Reviewed the WhatsApp Reference Offer (non-binding agreement v3.0, March 2026), Developer Documentation Overview, Application Guidelines and FAQs from [Meta's official interoperability page](https://developers.facebook.com/m/messaging-interoperability/). Detailed specifications require qualification and an NDA. No application, agreement, external communication or paid service was initiated.

- **Eligibility.** Annex 1 sections 1–2 and 7 require a number-independent interpersonal communications provider serving or intending to serve EU end users, a consistent identifier type, operational infrastructure, security and integrity controls. Validate EEA presence including the rolling 60-day rule. The partner needs voluntary enrollment, native Android or iOS clients, verified identifiers, opt-out and abuse controls. A desktop web prototype does not establish eligibility.
- **Transport.** The overview and [Meta engineering description](https://engineering.fb.com/2024/03/06/security/whatsapp-messenger-messaging-interoperability-eu/) describe signed identity proof, enlistment, Noise sessions and messaging infrastructure. Annex 3 requires the designated Signal implementation or an approved equivalent. A proxy cannot decrypt messages and introduces IP and session exposure. Treat key custody, attachments, group member changes, blocking and consent as device-level review items.
- **Processing.** Annex 1 section 7.5 limits collection to necessary data. Thread capture, storage, scanning and derivation require relevant users’ express authorization and applicable legal permission. Sending content or revealing inferences off-device without user choice and control is restricted. Identifiable traffic metadata faces strict client-side limits and immediate deletion or anonymization obligations elsewhere. Meta's FAQ describes case-by-case client processing review. Keep local AI assistance, external inference, autonomous participation, retention for learning, model training and relationship indexing off for imported conversations. Consent to message alone cannot enable them. The demo's server-side mailbox design cannot be transferred directly to this channel.
- **Distribution.** The draft’s confidentiality provisions and Annex 3 place use, modification, redistribution and copyleft constraints on the sublicensed software. MIT licensing of Planetary does not resolve them. Keep restricted code, partner material and keys out of this project. Establish whether an independently distributable client and approved encryption approach can meet both sets of obligations before committing to an implementation.
- **Cost and gates.** Estimate native development, verification, key operations, integrity support, testing, legal review and ongoing compliance before applying. Pricing and activation effort for Planetary are unknown. The guidelines describe organizational screening, restricted documentation, signing, implementation checks and joint rollout. These require founder authorization at the appropriate steps.

**Current contract.** The explicit `whatsapp` channel on [Message](../src/mail.ts) carries a per-thread ID, message ID, two synthetic aliases and bounded plain text. The organizer and caretaker must [agree to a connection](decisions/014-mutual-connection.md) for this simulated channel and thread before either can exchange task messages. An email connection grants no WhatsApp access. The user previews each send. A [separate simulated handler](../src/mailbox.ts) accepts only the local test route, correlates replies and rejects stale confirmations. There is no WhatsApp traffic, end-to-end encryption claim, group support, phone enrollment or agent access. Keep email independent. Revisit after eligibility, client licensing, privacy and two-sided activation effort can be demonstrated.

## Alpha 6 checkpoint

The [EU text, Article 7](https://eur-lex.europa.eu/legal-content/EN/TXT/PDF/?from=en&qid=1673870123858&uri=CELEX%3A32022R1925#page=37)
and [Meta’s group rollout](https://about.fb.com/news/2026/12/messaging-interoperability-whatsapp-brings-group-messaging-to-third-party-chats-in-europe/)
remain consistent with investigating opt-in service interoperability.
The onboarding portal was unavailable on this recheck. Confirm the
current offer, eligibility, redistribution terms and any proposed agent
participation with the official program before applying. No application
was filed. No WhatsApp processing or messaging has been enabled.
Participation through ordinary email remains independent. A guest may
later choose a fresh personal node. Import no contact relationship,
conversation, consent or role observation by default.
