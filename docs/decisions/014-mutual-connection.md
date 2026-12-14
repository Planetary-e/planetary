# 014 · Mutual permission before task communication

Accepted for the local rehearsal · 14 December 2026

## Context

The [first local workflow](007-local-network.md) used a configured pair of hosts. An authenticated organizer could send group details with the first request. The mailbox could also receive a visit invitation without prior consent. Discovery and a transport credential cannot express the recipient's choice. A reusable address book or permanent bilateral grant would expand access beyond this visit.

## Decision

Use an explicit invitation from one owner and a separate decision by the other. The [Planetary connection](../../src/connection.ts) is bound to the authenticated organizer and adviser route, a fresh opaque ID, one published offer and its original deadline. The fixed route identifies the two synthetic roles. Pending, negative, expired or unknown decisions authorize no task. An invitation reserves the offer and removes it from discovery. Silence does nothing. A declined invitation cannot be reopened by a retry.

After acceptance the organizer must review and release the task separately. Recheck the connection before dispatch and enforce it on receipt. Restrict the connection to one task and its result. A new task needs a new offer and fresh decisions. Evaluation, sharing advice, correcting a method and using a finding retain independent checks. No connection grants a continuing relationship, inference or learning.

The caretaker uses a separate [test mailbox](../../src/mailbox.ts). The organizer approves a connection request for one channel and thread. The caretaker can accept, decline or disconnect from the mailbox without a Planetary account. This local control is specific to the rehearsal. It assumes no new capabilities in ordinary SMTP or WhatsApp. Approval of the visit invitation and of the confirmation each remains separate. Mail consent lasts at most 30 minutes and ends no later than the offer deadline. This shorter limit is a local design choice. It reduces reuse of the precise offer timestamp across channels. Late or disconnected threads cannot receive new content or provide fresh replies.

The signed index serves only publication, discovery and withdrawal. Planetary routes connection decisions, tasks and findings separately. The earlier isolated Resonance delivery experiment is historical. See the [integration boundary](../resonance-integration.md#communication-boundary).

## Consequences

The [rehearsal](../local-network.md#rehearse-a-visit) adds decisions and checks. A recipient can leave without giving a reason. The organizer can stop locally with a remote closure awaiting acknowledgement. Retrying preserves identifiers and deadlines. Older snapshots confer no implicit approval. Already delivered copies may remain. The [threat model](../threat-model.md#mutual-connection) covers trust, storage and delivery races.

[Decision 015](015-node-authentication.md) replaces the shared peer credential for local testing. Before independent operators participate, revisit fixed aliases and single-peer routing. Test invitation abuse controls, clock skew, delivery across outages, data retention and accessible consent through a real external channel.
