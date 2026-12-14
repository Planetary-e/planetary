# 016 · Independent relationships on one node

Accepted for the local rehearsal · 14 December 2026

## Context

[Decision 015](015-node-authentication.md) authenticates a single pair. To work with several independent people, one owner needs to distinguish their offers, approvals, tasks and results. A match, a certificate trusted elsewhere or a coincidentally equal revision cannot identify the intended recipient.

## Alternatives

Sharing a node certificate across contacts would make it easy to correlate relationships. One listener with a shared set of trusted clients would require another routing boundary between mutually untrusted clients. Running one complete node with a new owner login for each pairing would fragment control and complicate revocation.

## Decision

Run one owner service per independent node. Generate distinct keys at both ends of each pairing. The operator assigns a local name and verifies the other certificate independently. The [server](../../src/server.ts) validates the routes before opening stores. Each adviser listener accepts a single pinned client on a dedicated loopback port. Each organizer sends only to the selected pinned server. The port provides routing. Both endpoints still authenticate the certificate on every operation. A remote request cannot specify a local workspace.

Keep separate [workspaces](../../src/workspace.ts) for each pair, with independent queues, SQLite profiles, enrollment records, invitation histories, active tasks, checklist changes, reply previews and optional discovery indexes. One slow network call does not hold a different workspace's queue. Switching the owner view discards unsent form input. Owner writes to named or multiple workspaces require the selected peer, a random workspace value valid for this process and a current revision. The original default-only API and storage paths remain available.

A change of trust retires grants in the affected workspace. A new organizer enrollment retires the previous caller ID on the adviser. Malformed initial requests roll back the transition. A delayed retired caller cannot displace a newer one. Keep up to 256 retired IDs per adviser binding, then require explicit re-pairing. The IDs are local replay protection and grant no authority.

The [consent protocol](014-mutual-connection.md) still applies independently to each offer. Publishing in one workspace never publishes to other peers. The organizer's test mailbox remains a separate service with a separate decision for each thread. Resonance supplies signed discovery and matching only.

## Consequences and review

The [four-node test](../../tests/peers.integration.ts) exercises two organizers and two advisers with four independently pinned relationships. It covers concurrent invitations, refusal, replay, key replacement, outages and isolation across restarts. The [browser journeys](../../tests/visit.e2e.ts) check workspace switching and the original visit.

Each relationship uses a port and a store. Owners must manage certificates, restart to add peers and keep their address book private. One trusted account can read all of its local workspaces. This is a local organizer–adviser topology. [Decision 017](017-private-routes.md) prepares explicit private routes and key recovery for local testing. Revisit port allocation, key protection, traffic correlation and role changes before wider deployment. See [security limits](../threat-model.md#multiple-peers).
