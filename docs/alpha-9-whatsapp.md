# WhatsApp interoperability in Alpha 9

**WhatsApp remains simulated.** Ordinary email remains available independently. Planetary has no approved WhatsApp client, production credentials, live messages or authority to process a person's chats. No application was filed.

## What the public sources establish

An eligible provider offering or intending to offer a number-independent interpersonal communications service to EU users can request interoperability. The designated gatekeeper must publish an offer and provide the necessary interfaces free of charge. The three-month clock concerns implementing a reasonable request after receipt, subject to possible extension. Both sides' users choose whether to participate. Security, including end-to-end encryption, must be preserved and personal data limited to what interoperability requires. [DMA Article 7](https://eur-lex.europa.eu/eli/reg/2022/1925/oj/eng/pdf#page=37)

Meta describes opt-in chats with participating services on Android and iOS in Europe and a phased group rollout beginning with Balsio. Group invitations, blocking and reporting are user controls. These announcements establish availability for specific partners. Planetary's eligibility remains undetermined. [One-to-one rollout](https://about.fb.com/news/2025/11/messaging-interoperability-whatsapp-enables-third-party-chats-for-users-in-europe/) · [Group rollout](https://about.fb.com/news/2026/12/messaging-interoperability-whatsapp-brings-group-messaging-to-third-party-chats-in-europe/)

Meta's published architecture describes a provider agreement, signed identity proof, client enrollment, secured service connections, Signal or an accepted equivalent and separate media infrastructure. A proxy changes who can observe connection metadata. [Meta engineering overview](https://engineering.fb.com/2024/03/06/security/whatsapp-messenger-messaging-interoperability-eu/)

## What still blocks a client

The [official onboarding portal](https://developers.facebook.com/m/messaging-interoperability/) was unavailable during this recheck. The [earlier analysis](whatsapp.md) describes a nonbinding March 2026 draft. Reconfirm its terms before relying on them.

1. Establish which organization could operate the communications service and meet the current EU eligibility, location, identifier, client, integrity and support requirements. Estimate engineering, review and ongoing operating costs. Obtain authorization before applying or signing anything.
2. Verify confidentiality, permitted client distribution, licensing, data handling, security review and joint testing requirements against the current offer. Keep restricted specifications, code and keys outside the public repository.
3. Keep inference, autonomous replies, history import and personal learning disabled for this channel pending separate legal, provider and participant approval. Consumer interoperability, business messaging and third-party agent access are distinct routes. [WhatsApp EEA terms](https://www.whatsapp.com/legal/terms-of-service-eea) · [Third-party agent terms](https://www.whatsapp.com/legal/third-party-agents-terms)

## Local checks and next tests

Run `node --test tests/mail.test.ts` with loopback available. The [mail suite](../tests/mail.test.ts) checks authenticated synthetic peers, acceptance before sending, rejected channel substitutions, duplicate delivery, thread isolation and withdrawal. After disconnection the peer can no longer read replies. The simulator still holds delivered records. These checks cover Planetary's local consent logic only.

Before any live trial, add synthetic checks for queued messages after opt-out, stale group membership, blocking and removal, deletion of expired content and metadata, and zero ingestion into model prompts or memory. A supported client would also need independent tests of enrollment, encryption, key custody and attachments against approved partner infrastructure. Avoid browser automation, inbox scraping and implicit transfer of email permissions.
