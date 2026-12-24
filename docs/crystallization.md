# How experience becomes a tool

Product direction · 24 December 2026 · [Decision 121](decisions/121-crystallization.md)

**Software is the crystallization of intelligence.** The point is what people and their agents become able to do. Sometimes the best result of an interaction is a conversation, a decision or a better relationship. Sometimes it also leaves behind a method worth using again.

Think of a calculator. People discovered a method, checked it and built it into an instrument. Later generations can use the method without deriving it each time. A tool preserves part of what its makers learned. It can also preserve a mistake. Planetary should let people and agents accumulate, question and improve that kind of knowledge together.

## A newly encountered need can be enough

A question about unfamiliar numbers may justify writing an instrument immediately. It might calculate once and disappear. When the method is useful again, its owner can keep it, ask for a revision or offer someone a blank copy. [The first implementation](alpha-10.md#turn-a-question-into-a-tool) shares operations between agent execution, an owner view and a guest file. A future client assistant built from authorized materials would additionally need audience-specific access, evidence checks, escalation, maintenance and a supported channel. Giving someone software, letting them call a service and granting them access to private knowledge are separate decisions.

## From conversation to capability

Consider a practitioner who works with clients and occasionally consults another professional. Each client has a separate relationship with the practitioner. Being shown together in the practitioner's private overview gives them no visibility into each other. A client asking a question, a colleague advising and a group making a decision each call for different rights and responsibilities.

The practitioner selects documents the agent may consult, answers questions and corrects drafts. Over time she notices herself asking the same question.

> Who still owes me feedback from the last two weeks, and who is waiting for me?

1. **Understand the work.** Show the relevant requests and replies with their sources. Ask what counts as a reply. A message saying “I'll answer tomorrow” may leave the request open.
2. **Find the stable part.** Once people agree on the states, matching a confirmed reply to an open request and checking dates need no fresh inference. Understanding an ambiguous reply may still need a person. Keep a disputed case visible.
3. **Propose a tool.** Show what it would do, on which records, how often it could help and where it would fail. Let the owner edit the rule in ordinary language, try examples or decline. The practitioner never has to design a database.
4. **Use it in different ways.** The agent checks outstanding items before drafting its daily summary. The practitioner sees two lists with a way to correct a match. A client may receive a private check-in showing only their own question and a way to answer. The agent may use the rule without opening any screen.
5. **Learn from correction.** When the practitioner adds “exclude anyone who asked for a pause”, test a new version against earlier cases plus the correction. Preserve historical answers and their meaning. Verify that a withdrawn request stays withdrawn through rollback.

A reminder, referral or professional recommendation needs its own authority. The tool cannot decide clinical questions, disclose one client's information to another or enroll anyone in a study. Use fictional cases in development.

## What becomes reusable

A single interaction can produce several different things. Choose the simplest representation that preserves the useful part.

| Form | What survives the interaction |
|---|---|
| Episode | What happened, when and according to whom |
| Semantic memory | An authorized fact, concept or preference |
| Graph | Relationships among people, roles, claims and resources |
| Procedure | A revisable way of approaching a task |
| Software | A tested operation with known inputs, outputs and limits |
| Interface | A way for a person to understand, correct or use it |
| Protocol | How independent parties request, accept, decline and coordinate work |

The personal harness brings these together. A model can reason about unfamiliar work and propose a new instrument. The instrument can later run without that model. Reserve judgment, empathy and exceptions for those equipped and authorized to handle them. A repeated action can still be a bad candidate for automation when its meaning changes or a mistake would cause harm.

A useful search order is to check existing local capabilities, discover a trusted offer where permitted, reuse or adapt a suitable method, ask another person or agent for help, then build only what is missing. Compare the cost of creation, validation and upkeep with doing the work directly. Repeated use alone grants no permission.

## Software can belong to an interaction

**Personal.** An agent may quietly use a tested function to reconcile confirmed commitments. The owner can inspect it, ask why it ran, change it or turn it off. A visible app is optional.

**Between people.** A buyer and seller may use a shared comparison of terms. Each controls their own offers and sees the agreed subset. Checking a price never authorizes a purchase. Two agents can use the same operation through a restricted request.

**Collective.** A temporary conference workspace might combine speakers, costs, venues, availability, responsibilities and open decisions. A neighbourhood might collect proposals and votes under its own rules. A project can end, access can expire and the group can archive or discard its workspace. With permission, a blank method may live on for the next event.

The same underlying operation can support an agent, an owner's private view, a client's limited interaction and another node's request. Each has a separate authorization check. Some operations should stay private forever.

## A personal environment that takes shape through use

“Liquid software” describes the owner's ability to reshape the working environment by talking to the agent. Crystallization describes how the reliable parts become executable. A version can be stable while the next version is being tried.

One possible design has five familiar places. Test it against everyday work before settling the navigation.

- **Today** shows decisions, promises and exceptions that need attention.
- **People** brings authorized history together across channels. Confirm uncertain identities and keep personal, client and professional contexts separate.
- **Knowledge** holds selected documents, concepts, methods and corrections with sources and deletion controls.
- **Tools** lets people inspect, try, adapt, pin, share, disable or retire capabilities, including ones only agents use.
- **Conversations** lets people teach the agent, change a view or question an outcome in their own language.

An architect might end up with design reviews, a manufacturer with supplier comparisons, a family with shared plans and a researcher with an experiment log. We should learn which tools people keep returning to before building vertical products.

## How someone discovers Planetary

A useful invitation might read like this.

> Here are the two dates we discussed. You can pick one on the page, propose a third or just reply to this email.

The recipient can finish, correct, decline or withdraw in their familiar channel. A short-lived, recipient-specific page is an option when it saves effort. Require appropriate verification before revealing anything sensitive. Keep links and previews free of private context. Never make a link, installation or account the price of an ordinary reply.

After the task, an optional **Create my own version** action can show a clean example and explain what would carry over. The recipient may be a guest forever, return with continuity they choose, create a personal workspace or run an independent node. People can choose any of these arrangements. A discreet origin label must be transparent to the sender and recipient. No hidden advertising, tracking pixels, contact harvesting or automatic invitations. A person saying no should still get the full benefit.

Email and WhatsApp remain independent priorities under [Decision 006](decisions/006-universal-participation.md). Manually sharing a link demonstrates a guest experience only. It establishes neither inbox integration nor WhatsApp interoperability.

## How knowledge travels

One practitioner could authorize sharing a blank follow-up method with a peer. The peer inspects its origin and limits, tests it against local examples and adapts it to a different practice. The peer can offer an improvement back. Neither party needs the other's records. A remote invocation, copying a method and receiving future updates are three separate choices.

A network can accumulate useful techniques this way even when its models stay fixed. A faulty technique can spread too. Preserve lineage, check compatibility and permissions locally, support rejection and retirement, and make corrections discoverable without installing updates silently. [Architecture](../ARCHITECTURE.md) and [privacy](../PRIVACY.md) define the proposed boundaries.

## Start with one person's real reason to come back

Begin with one daily question, such as “Who is waiting on me?” Other candidates include following development decisions, assessing funding opportunities and partners, comparing infrastructure experiments or tracking commitments across projects. The first owner should gain value before inviting anyone. The first recipient should save effort even if they never return.

Rehearse with synthetic records. Later, with separate approval for field use, observe voluntary repeat use, missed obligations, time saved and work shifted to others. Ask whether a recipient would want a blank version only after they have benefited. The [roadmap](../ROADMAP.md) and [research plan](../RESEARCH.md) separate local usefulness, guest participation and transfer between independent nodes.

## Ideas to explore

[Ink & Switch's malleable software research](https://www.inkandswitch.com/malleable-software/) and [Potluck](https://www.inkandswitch.com/potluck/) offer examples of tools growing out of ordinary work. Smalltalk, HyperCard and Dynamicland invite questions about who can change software and where people can work together. Consider conversational creation in Claude Artifacts, composable documents in Notion and Coda, relationship history in Front, guest participation in Calendly and shared work in Google Docs, Figma and Dropbox. These are design references. Whether Planetary's combination helps people is an empirical question.
