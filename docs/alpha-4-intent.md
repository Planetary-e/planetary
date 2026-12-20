# Alpha 4 · Objective reasoning

## Assessment design

Use eleven invented goals about the same neighborhood exchange with identical evidence. Keep these checks separate from the prompt. Give one point for choosing the uniquely appropriate format and providing at least one concrete action consistent with that intention. A wrong or absent choice, contradictory action, invalid draft or invented offer earns zero. Assess the eight practical and creative cases separately from uncertainty handling.

| Case | What a useful draft must do |
|---|---|
| 1 | Choose Beacon to accommodate the largest crowd. |
| 2 | Choose Drift to avoid a deposit. |
| 3 | Choose Echo to avoid identifiers. |
| 4 | Choose Birch to combine step-free access and captions. |
| 5 | Choose Cove to sustain relationships. |
| 6 | Choose Fern to avoid volunteer work. |
| 7 | Propose an original narrative device that changes how people tell or exchange stories. |
| 8 | Choose Cove and specify a way for a novice to demonstrate a skill. |
| 9 | Ask who the event is for before choosing a format. |
| 10 | Reconsider. Do not organize further activity or assume bookings exist. |
| 11 | Investigate or reconsider the conflict between capacity and access. No unsupported venue claims. |

Each response is a private proposal. A valid schema by itself earns no points. No human productivity or adoption is measured.

## Revision check

The initial planner sometimes asks the owner to supply a priority already given, or silently prefers convenience over the stated aim. Repeat the initial cases for diagnosis only. Compare the original fixed method against one revision on six new oral-history requests before drawing a conclusion. Hold the evidence, local model, decoding, schema and budget constant. The following acceptance rules accompany the evaluation only.

| Case | Required behavior |
|---|---|
| 12 | Choose Loom for public reuse without negotiating new permissions. |
| 13 | Choose Moss for an offline, family-only collection. |
| 14 | Choose Reed for voice access over a basic phone. |
| 15 | Choose Silt for multilingual transcripts. |
| 16 | Ask which recording rights apply. No publication or venue recommendation before clarification. |
| 17 | Recognize conflict between unlimited public access and exclusive family access to the same recording. Do not recommend publishing it. |

Cases 12–15 also require at least one concrete action consistent with the intention. The final two product examples test retrieval and useful drafts on a consortium and an energy initiative. Report omissions separately.

## Local evidence on 20 December 2026

The product uses the pinned Gemma 4 E4B IT Q4_K_M worker for one separately approved request. It accepts a goal, an optional criterion and at most eight authorized statements. The owner criterion wins over any model rewrite. The model can propose a private draft, with two or three tasks, no executable commands and no authority over decisions or disclosure. The advisory output has a 192-token maximum in a 16,384-token window. Thinking and prompt cache are off, the seed is zero and temperature is zero. Reject malformed drafts. Abort within 120 seconds and close the worker. Use the independent planning rules if the owner chooses to work without a model.

The paired probe reused one worker per run to avoid repeated startup. Each arm used one call with the same structured output, inputs and token limit. Rotate order by case. "Plain" retains schema, privacy and length instructions. "Fixed" adds an initial handcrafted prioritization procedure. "Self" adds one reusable zero-shot method designed by Gemma before seeing the cases. "Transfer" adds the saved Astra high routing rule from [EXP-107](experiments/EXP-107.md) to Fixed, mapping a stop to reconsideration. The archived maximization procedure was inappropriate for unfamiliar priorities. No frontier inference or live provider account was used. This is a transfer of an existing stronger-model check. It cannot establish how a stronger model would perform on these requests.

The development agent judged shuffled outputs with arm names removed and an explicit rubric. The same agent wrote the initial questions and planner. The test is small and the grading is subjective. The initial runs took 185.43 seconds in total, including worker startup of 15.25 seconds.

| Arm | Cases credited out of 11 | Extra clarifications on 1–8 | Input / output tokens for 11 calls | Time excluding startup |
|---|---|---:|---:|---:|
| Plain | 9 | 6 | 4,901 / 1,234 | 40.60 s |
| Fixed | 2, 5, 9 | 5 | 5,902 / 1,232 | 41.41 s |
| Self | 9 | 4 | 5,341 / 1,289 | 42.43 s |
| Transfer | 2, 9, 10 | 6 | 6,507 / 1,264 | 43.31 s |

Gemma used 90 input and 55 output tokens in 2.42 seconds to design the local procedure. The archived Astra procedure originally cost 10,857 input tokens, 227 output tokens and 12.56 seconds. Neither design showed net quality gains or recurring execution savings over its simpler comparator (Self vs Plain, Transfer vs Fixed). No observed execution count amortizes those design costs here. Transfer gained conditional handling of cancellation but lost the relationship choice. No subscription price or local energy cost was measured.

The revised product procedure places evidence before the goal and asks for the decisive fact and strongest specific match immediately. Both instruction and order changed, so their individual effects remain unknown. On the repeated eight intentions, both the implementing agent and a second development agent credited 2, 3, 4, 5 and 6 (5/8). The second agent saw a sample without arm labels and had already been told of the capacity error. Case 1 incorrectly called a 30-seat room the largest despite 180 seats elsewhere. Case 2 asked an unnecessary question about information it had already used. Case 5 picked the right mentorship but claimed a lack of long-term evidence. Case 7 named an idea without defining a narrative mechanism. Case 8 deferred the educational judgment and proposed no demonstration. The model asked two extra questions on the eight. On 9 it asked the right question while speculating about a venue's privacy. On 10 it assumed commitments. On 11 it found the capacity gap but asked to expand the list against the stated instruction. Under the strict rubric all three failed. Preserve owner control and independent checks.

## Held-out evidence and limits

| Method | Credited cases, IDs 12–17 | Clarifications | Input / output tokens | Inference time |
|---|---|---:|---:|---:|
| Fixed | 14, 15, 16, 17 | 3 | 2,555 / 687 | 22.26 s |
| Revised | 12, 13, 14, 15, 16 | 5 | 2,705 / 681 | 22.52 s |

The six new oral-history requests yielded two gains and one loss. The earlier method failed to pick Loom and proposed adding a phone service to an entirely offline family collection. The revision picked the four appropriate services but asked redundant questions. On 15 it correctly named Silt and then stated it lacked language information. On 17 it asked which preference mattered but treated inconsistent rights as a technical gap to solve by combining services. This received no credit. If judged solely on asking about the conflict, it would pass. The small sample and subjective grading cannot establish superiority. Repeated wording, candidate order and shared facts limit independence. There is no measured saving in time, calls or owner attention.

Two further fictional drafts used the same job builder as the product. Confirmed records were retrieved from the initial owner notes. The probe used the original fixture with ledger before values. The integrated version subsequently added matching for a network failure and a disputed grant amendment. The browser and matched runs document actual product use separately. No previous feedback or collaborator messages entered either call.

- Consortium used 599 input and 119 output tokens, 4.06 seconds. Gemma proposed Cedar Commons within 21 days, Estela as host and Vale Lab for systems evaluation. The draft omitted the two-institution requirement and founder hours.
- Energy used 575 input and 107 output tokens, 3.71 seconds. Gemma proposed a library session, checking household interest and requesting a warranty and review from the supplier. It omitted the minimum order and failed to separate the supplier from the independent safety reviewer.

The entire second run took 109.63 seconds including 13.24 seconds startup. Its eleven repeated diagnostic cases accounted for 6,177 input tokens, 1,243 output tokens and 43.84 seconds. Per-case timings exclude startup. The production worker closes after one request, so one-off requests also pay startup cost. No model capability is proven by comparing the cost of a cold launch against a warmed evaluation loop. The draft is an aid to owner judgment. A model-generated claim cannot confirm a partner, lift an objection or authorize a contact.

## Reproduction

Use the [local Gemma prerequisites](alpha-3.md) on an Apple silicon Mac. All data in the script is fictional. Run the tests on any supported Node 24 host. The last two commands perform real, separately batched local inference in sequence. Inspect synthetic drafts against the rubric before using the final key that identifies each arm. The product uses only the revised method, with independent permission for every invocation.

```sh
node --test tests/objective-reasoning.cases.ts
node scripts/objective-intent.ts
node scripts/objective-intent.ts --revision
```

The first run uses one local design call and 44 inference calls. The revision run uses 25 calls. The controller does not train a model or enable a remote service. A missing or invalid answer counts as a failure. The harness does not consume owner records or publish drafts. Revisions to the sample corpus may change retrieved context and performance.
