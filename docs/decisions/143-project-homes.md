# 143 · One owner, multiple nodes and a home for each project

27 December 2026 · Accepted direction · Public and synthetic trials only

## Context

An owner may have a phone alone or a phone and a workstation. Directing development requires the workstation's checkout, tests and ongoing jobs. Preparing a contribution while the workstation is offline should still be possible. [Project sessions](110-project-sessions.md) already separate an owner's controls from contributor access. [Owner sovereignty](112-sovereign-core.md) applies to each node.

## Decision

Each project has one authoritative home node. Keep three decisions independent.

1. **Home.** The owner chooses where the project lives. The home owns the revision, conversation, knowledge, relationships, methods, activity history, running work and recovery policy. An identifier is meaningful only within its home.
2. **Execution.** The home chooses a permitted executor per operation, including deterministic software or an approved inference service. Delegating work conveys only the selected inputs and authority. The viewing device cannot silently change the provider, spend or export data.
3. **Interaction.** A device can own local projects and control individual projects at other nodes of the same owner. Show one list with location, availability and a common project experience. Keep the owner inside Planetary to start, inspect, steer, stop and review work. Explain unavailable operations where needed.

Phone-only ownership must work without a desktop, registration, continuous connectivity or paid inference. Offer a home choice at creation where the target explicitly grants creation. Opening one existing project never grants creation, relocation or access to the rest of the host. Moving a project requires a future explicit verified transfer.

Bind remote access to authenticated devices, project, operation, expiry and revision. Check every action at the home. Display only the authorized projection in memory. Drop it on lock, expiry, revocation or disconnect. A lost acknowledgement requires a fresh read. Never queue offline writes, fork automatically or copy the vault. Authorized jobs can continue at home when the viewer closes within their own limits. Stopping a job and disconnecting are distinct. Phone background availability must be measured independently.

## Alternatives and consequences

A remote-only client excludes people without a workstation. Automatic replication introduces conflicts, extra copies and harder revocation. Desktop mirroring exposes unrelated work. Keep the original encrypted Mac store and bounded companion commands. Share interaction semantics across platforms. Platform-specific storage, inference and execution require separate tests. Preserve participant grants, email access and Resonance interoperability independently of owner control.

## Review

Require phone-only restart, isolated identical titles, host-only writes, stale decision rejection, reconnect without replay and host work continuing through client interruption. Before physical access require independent security review, explicit enrollment and owner authorization, including lost-device revocation, protected keys, verified transport and lock behavior. Test real device recovery before private use. Revisit single-home authority only with a demonstrated offline collaboration need and a conflict and revocation model. See [implementation evidence](../project-homes.md).
