# 117 · Background personal node on macOS

22 December 2026 · Local synthetic validation · Extends [116](116-owner-assistance.md)

## Context and alternatives

The previous Mac interface could search the fictional owner's records, calculate, run an approved provider job or start a contributor session. Its ordinary message path never called the local agent dispatcher. Closing the window terminated the service. Keeping a hidden web page as the worker would make work vulnerable to WebKit suspension. An always-on login service would extend the lifetime of the unlocked node.

## Decision

**Mac node v1** uses the existing first-owner service in a private child process. The node owns one bounded request even while the window is hidden. Dock and menu bar reopen the window. Quit closes the control pipe, cancels work and closes the service. The app does not install a login item. The personal workspace starts empty with its own encrypted store, inference settings and recovery records. The old fictional workspace has its own process and paths. Only the model files can be reused automatically.

On a new, compatible Mac the composer presents **Ask Gemma on this Mac**. Sending explicitly requests a local turn. Opening a project, reopening the window and receiving a contribution never launch inference. The owner can turn local replies off, including before the first send. This is a separate dispatcher from per-role assistance. It does not grant any qualification, promote Gemma to a provider role or send any data to another provider. The earlier failed planning probes remain relevant reasons to review the output.

Talker, Judge, Doer and Reviewer use the same pinned local model. Exact arithmetic can bypass the model. The node controls context, time, cancellation and writes. The model can produce a suggestion or request a decision. A peer recommendation cannot initiate a connection. Local turns pause during contributor sessions. Partner messages, unconfirmed observations, other projects and provider credentials are excluded. A new revision, expiry, cancellation or quit invalidates the temporary result.

## Consequences and review

Inspect per-turn counts, background completion time, reuse after restart, stale answer releases and cross-project disclosures. The [Mac test](../mac-app.md) measures the lifecycle. It cannot establish general model quality, power consumption during long sessions or security for sensitive information. Review before unattended startup, remote access, new permission scopes or durable chat capture. Keeping the window closed leaves the account session active on this Mac.
