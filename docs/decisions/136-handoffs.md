# 136 · Keep the missing decision with a paused request

26 December 2026 · Mac preview · Extends [135](135-quick-replies.md)

## Why

In [EXP-166](../experiments/EXP-166.md) two dispatchers asked for a channel while overlooking the destination. Routing the request to the owner rather than permission also removed the only indication that no message had gone out. Saving the response as a project draft dropped the question itself.

## Decision

For a personal Mac request that stops at the Judge for its owner, another person or permission, report the status from the dispatcher. It knows execution has not started. The label describes this request alone. The inference provider may have processed the conversation, and other scheduled or earlier work has its own status. The label cannot establish the state of any external system.

Keep the question with the status in the transcript. A new paused turn carries a local marker so it cannot be selected as a completed plan, including after reload. The marker is absent from model history. Keep older turns unchanged. Allow the owner to keep and edit both parts together as an unverified project draft. Forgetting the draft and clearing the conversation remain separate choices.

No automatic approval or resumption. A reply is another message, subject to normal checks. No extra inference call, new capability or provider permission is needed to show the status. The fallback message is English. A question with inverted question punctuation selects Spanish. This is limited localization.

## Alternative and evidence

Having the model report execution would couple a factual status to an uncertain classification. The host can report the pause even when the question is incomplete. A more useful model question and shorter answers are separate decisions with independent requirements in [EXP-167](../experiments/EXP-167.md). Do not extend this receipt to work already submitted to a tool or to uncertain delivery without checking its actual result. A simple direct draft remains appropriate when the owner needs no execution or retained project.

## Review

[EXP-167](../experiments/EXP-167.md) reached every required review but missed one content check. Retain the standard Judge in ordinary projects. Keep the proposed multi-part clarification and quick reply policy in the injected rehearsal. The receipt and editable draft are independent of these decisions.
