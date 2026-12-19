# Alpha 3 · The first owner

Make a decision with a private file, then see whether one question would improve it. Inés Vidal runs a fictional sensor cooperative in Porto. She has a workshop to organize, an open-source release, a European proposal and a family archive to protect. She values offline work and has limited cash and preparation time. Her notes disagree. Some people she worked with have moved on. No recruitment or AI account is necessary.

## Start

Use only invented information. In the Planetary repository, use Node 24.15 or later in the 24 series and a current browser. If dependencies are missing, install them with `npm ci --ignore-scripts`. Then run

```sh
npm run alpha:3
```

Open the printed **first-owner.html** file locally and follow its link. Keep it private. Anyone holding that link during the session can act as the fictional owner. Quit with Ctrl+C. Restart the same command and reopen the new link to resume. The default private directory is `../runtime/alpha-three`. For a second independent rehearsal set `PLANETARY_RUNTIME` to a different owner-controlled directory outside the repositories before launching. No mail server, model, subscription or Resonance installation is needed for this rehearsal.

## Walk through a decision

1. **Porto workshop** initially suggests Studio annex for 24 makers. Inspect the sources under **Compare options**. The hall quote predates the new layout. No attendance estimate can override an unverified dependency. Try “I have €550 and 7 hours” under **Describe new limits**. The suggested numbers are a draft. Clear the sentence to return to the original limits before continuing.
2. **Confirm reserve** turns a fictional unverified note into a €100 requirement for 30 days. With €650 and eight hours, the best verified option changes to Library lab for 18. Choose it, give yourself a next step and **Save private brief**. Record an outcome or reopen the decision. This is a useful stopping point.
3. **Simulate asking Sol** shows precisely what an opted-in contact would receive. Only the missing accessible capacity is in question. A scripted confirmation makes Foundry hall viable for 32 without changing the saved decision. Inspect the acknowledgment, then **Withdraw and clear**. One question consumes the fictional permission. The simulation also includes silence and a decline. It never delivers mail. The contact is not asked to register.
4. Switch to **European research proposal**. The reserve still applies. Read the older correspondence, change a quote, move the deadline, or forget the reserve. Changes reopen affected decisions. Inspect the last ten decisions per project. Corrections can replace an offer with a new owner-verified source. No automatic verification of the owner's claim is possible.
5. Under **Private assistance**, inspect the experimental method, its limitations and its rules. Try it once and restore the original. It can only suggest a first step. **Export owner data** downloads plaintext. **Erase changes** replaces this workspace with a new fictional scenario. It does not erase prior downloads, device snapshots or backups.

## What is connected

- A narrow English rules parser recognizes whole euro and hour limits. Goal text records purpose. It cannot change the scoring policy. The three-option comparison maximizes verified reach, then minimizes cost, then uses listed order. Decline the suggestion by leaving the decision open. Selecting a project or typing a sentence never spends money.
- The fictional file includes excerpts, proposals, source conflicts, 24 contact cards and static history. An optional temporary check lasts at most 30 minutes and ends on applicable expiry, an edit, withdrawal or restart. The excluded-contact list survives. No recipient reply becomes memory or enters inference. No real contact lookup, document ingestion, evolving reliability, signup transfer or live sending occurs here.
- Use [Alpha 2](alpha-2.md) separately for actual local Resonance, renewed mutual consent and an ordinary SMTP reply. There is deliberately no transfer of either preview's data or credentials. WhatsApp remains an independent interoperability investigation.
- [Audit](inference-audit.md), [provider feasibility](inference-providers.md), [design and future work](decisions/073-first-owner.md), [first-owner comparison](experiments/EXP-090.md), [latency](experiments/EXP-091.md) and [new methods](experiments/EXP-092.md) separate measurements from proposals.

## Engines and hardware

Start with rules. Optional **Review once** invokes the existing pinned offline Gemma 4 E4B Q4_K_M under llama.cpp b13331 on a prepared Apple silicon Mac. See [the adapter](../src/qwen.ts) for exact expected SHA-256 values. Place the independently authorized weights at `../models/exp041/gemma-4-E4B-it.gguf` and the matching archive at `../models/exp030/runtime.tgz`. Nothing downloads at runtime. Check the owner has rights to each artifact. The server verifies both digests. One call permits 16,384 context, 192 output tokens plus a thinking allowance of 0, 256 or 768, and 60 seconds. Answer tokens include any thinking. A missing runtime or bad response ends the attempt without switching engine. Successful counts are per call. Costs exclude hardware and electricity.

For M3 Pro 18 GB and M4 Max 36 GB repeat the above steps and run `npm run study:first -- --gemma` after closing other inference jobs. Publish token totals, elapsed time, memory pressure and failures separately per machine. For Intel Mac, single DGX Spark, RTX 3060 Ti or RTX 4080 hosts with a suitable POSIX Node build, start with the same rules-only installation and run `npm run study:first` locally. Keep the listener on loopback. A second Spark is another independent rehearsal, without cross-host execution. No GPU runtime, distributed model, remote login, cloud integration or published minimum hardware spec is implied. Only the available Mac was exercised locally.

## Verification

Run `npm run build`, `node --test tests/first-owner.cases.ts tests/method.cases.ts`, `npm run study:first`, `node scripts/method-study.ts` and `npm run e2e:first`. The last command needs installed Playwright Chromium or `CHROMIUM_PATH`. Add `PLANETARY_TEST_MODEL=gemma` only for an intentional offline browser run. Browser checks cover mobile width, restart, delivery scope, stale edits, export, erasure of a constraint and refusal to silently replace a lost database. Human effort and demand remain open questions.
