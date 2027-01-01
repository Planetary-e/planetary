# 148 · One primary agent for continuing conversations

1 January 2027 · Personal Mac candidate · [Project work](147-project-work.md)

## Context

[EXP-185](../experiments/EXP-185.md) found that requiring separate routing and intake calls added latency on two corrected follow-ups. A simple answer also needs the same project context as the worker.

## Decision

Enter the existing Pi work loop with one primary agent for continuing personal ChatGPT project text, including finalized voice transcripts. Use the existing Doer inference binding on the same approved route. Keep the Talker available for foreground questions during work. The project thread supplies continuity across turns. Pi execution state lasts for one task.

The host accepts an ordinary inert reply without a second opinion when its scope checks permit. An explicit decision can pause the loop. Drafts, action proposals, specialist advice, tool results and detected risks still go through review. A request for a bare integer can use the existing exact calculator. Check both operand occurrences against owner turns and submit the result for contextual review. That review uses a separate request to the same model and can still miss a mistaken interpretation. No proposal confers authority.

## Alternatives and consequences

A forced role chain remains available for comparison. A single unconstrained final response would lose independent checks. This route can still make several requests and consume more than the shortest experimental arm. One-off, public-only, Custom, local, image and scheduled routes retain their own contracts. No change to project storage or credential format.

## Grounds for review

Revisit on missed corrections, unsafe claims, failure to propose useful tools, unnecessary consultations or increased latency on unfamiliar tasks. The two reused probes establish integration only. Test concurrent updates, side questions, permission pauses and restart separately.
