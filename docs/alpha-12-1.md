# Alpha 12.1 · Personal skills

Architecture assessment against Alpha 12 build 1210 (`80ebca5`) · Public or fictional work only

An owner asks how much studio time is available. The project already has a working tracker. The useful next step is to recognize the question, check that the tracker still applies and read its current report. Recording another shift, reserving the studio and telling someone the balance each require a different decision.

## What survives the conversation

| Form | Studio example | Existing support and boundary |
|---|---|---|
| Knowledge | Three completed shifts earn an hour. A correction changes the count. | Keep the source, scope and lifetime with the evidence. A rule can be wrong even when three examples agree. [Local induction](../src/eight/induction.ts) |
| Skill | Know when to consult the tracker, what to report and when to ask for clarification. | The [owner library](../src/eight/execution.ts) indexes tools. The [phrase matcher](../src/tools/repeat.ts) binds exact wording to numeric inputs. Neither describes the range of questions a saved app can answer. |
| Tool | Apply the conversion, carry spare shifts and deduct hours used. | [Toolsmith](../src/tools/software.ts) checks typed inputs and bounded results. The [project ledger](../src/eight/software.ts) keeps the approved version, evidence, state and rollback copy. A tool can run without a screen. |
| Application | Enter or correct a shift and inspect the revised balance. | The [app interpreter](../src/tools/application.ts) validates actions against the current screen. Reading a saved report requires no simulated click. A new action could change state. |
| Cooperation protocol | A coordinator asks a volunteer to confirm a shift. The volunteer may correct it or decline. | The [guest rehearsal](experiments/EXP-160.md) demonstrated a separate form and owner review for a different task. Sharing one field, accepting a correction and sharing the method each need consent. [Public Mac restrictions](decisions/142-public-workspace.md) still exclude outreach. |

These forms can coexist. An owner can keep a procedure without generating software. A working program can support several questions. An independent [blank copy](decisions/145-interactive-applications.md) has its own state and cannot confirm the original owner's balance. For one exchange an ordinary reply may be simpler.

## What Alpha 12.1 adds

The [local profiles](../src/tools/qualified-app.ts) bind purpose, instructions, limits, example phrases and checks to the exact definitions of Studio time tracker and Boat Meet Standings. Astra generated the original apps in [EXP-176](experiments/EXP-176.md). Developers supplied the profiles, independent test cases and a Studio revision that calculates how many more shifts would clear an overdraft. Changing even a label changes the fingerprint. An unfamiliar definition cannot inherit these checks by choosing the same title.

Qualification runs on disposable entries. For example, disqualifying the fastest run must recover the boat's next valid time. Reinstatement must restore the lead. Passing those examples tells us nothing about whether a particular question should select that app or whether the owner permits a read.

## What to adopt

**Describe when a method applies.** The [Agent Skills specification](https://agentskills.io/specification) requires a directory with `SKILL.md`, YAML `name` and `description`, then Markdown instructions. Resources and scripts are optional. The `allowed-tools` field is experimental. [VS Code](https://code.visualstudio.com/docs/agent-customization/agent-skills) and [JetBrains Junie](https://junie.jetbrains.com/docs/agent-skills.html) use the short description for discovery and load instructions when relevant. The [client guide](https://agentskills.io/client-implementation/adding-skills-support) also addresses untrusted projects.

For Planetary, start with a local description of purpose, supported questions, required evidence and exclusions. Resolve details only for an eligible project and version. Keep even names and descriptions private by default. A future interchange test could use a reviewed, fictional, instruction-only `SKILL.md`. Exclude records, paths, credentials, scripts and grants. Do not scan owner directories or interpret imported instructions as policy.

**Separate discovery from invocation.** The [Model Context Protocol tool specification](https://modelcontextprotocol.io/specification/2025-11-25/server/tools) distinguishes `tools/list` from `tools/call`. It specifies `inputSchema` and optional `outputSchema` for structured results. Derive a narrow contract from the local operation. For a report with no arguments, [JSON Schema](https://json-schema.org/understanding-json-schema/reference/object) permits `{"type":"object","additionalProperties":false}`. Return only approved report fields. Keep caller identity, project selection, source validity and state outside the arguments. A valid schema cannot establish authority or verify a calculation. This design needs no MCP server or external tool connection.

**Limit what a selected skill can do.** [Capsicum](https://www.usenix.org/legacy/events/sec10/tech/full_papers/Watson.pdf) illustrates how a process can receive limited rights over specific objects. Planetary already passes a narrow operation to the [agent's follow-up reader](../src/eight/node-agent.ts). Apply the same principle to one current report. The [project home](decisions/143-project-homes.md) checks authorization and freshness before releasing a result. A name, model choice, tool annotation or statement inside the report grants nothing. Pause, source removal, expiry or a stale revision must prevent reuse. A failed local read should leave the owner in control of any provider disclosure.

## What the evidence supports

[EXP-175](experiments/EXP-175.md) found a list that counted orders but could not calculate commitments. [EXP-176](experiments/EXP-176.md) produced two working apps after explicit signs of friction. Both required manual entries. The revised run took three additional calls across nine messages. Neither study tested selection on fresh report requests. [EXP-172](experiments/EXP-172.md) also found that a simple filter handled an unknown reply better than the generated view.

The [frozen bilingual questions](../tests/alpha121-questions.json) contain four requests per app and eight cases where neither report should be selected. Score selection separately from report correctness. Count missed requests, wrong selections and correct refusals per language. Keep the scoring key outside the agent. Once inspected, reserve this set for regression.

Compare with opening the same app manually. Test changed records, ambiguous matches, denial, restart and rollback independently. Reject an unauthorized disclosure or state change regardless of accuracy. These checks cannot establish general language understanding, standards interoperability, human time saved or benefit to a second participant.

## Try it on a disposable public workspace

Use [build 1211](alpha-12.md) with fictional information. Download the raw [Studio example](../tests/fixtures/alpha12-studio.json) or [boat example](../tests/fixtures/alpha12-standings.json). Only the program field is imported.

1. Open a project. In **Project actions** choose **Open reviewed app file**, inspect the file, then **Check and keep blank app**. When the exact program already exists in your project you can choose **Keep as personal app** instead. This starts fresh. The original keeps its entries and expiration date.
2. Open the personal app. For Studio, enter 17 completed shifts and two hours used. The result should be three whole hours available and two spare shifts.
3. Open **Local reports in chat**. Approve the listed questions in this project. After reopening the project ask “What is my studio balance?” Check for **Run on this Mac** before sending. Other messages follow your normal chat settings. A custom question replaces your previous extra question and stops report access until approved again.
4. Open another project's actions to install a blank copy there. Each project keeps separate records. In **Manage personal app** run checks, inspect a change, pause or retire. **Undo repair** keeps newer entries. Use **Saved data and code** to save an unencrypted blank file or remove one project's entries. Deleting the personal app removes every personal installation.
5. Test [encrypted public recovery](alpha-12.md) before relying on a copy. Use an empty compatible installation. Check the restored data and choose **Check and resume**. Report access requires separate approval. An older reader cannot open a format 3 file. A file saved before a deletion can still contain that data. Keep its code separately. The personal preview uses a different backup system and does not back up this ledger.

No owner setup, report permission or account travels in a blank app file. Both installations must recognize the exact definition. A personal app can be kept indefinitely while every project grant expires. See [Decision 146](decisions/146-personal-skills.md).

## Use an existing project app

Open an accepted interactive app, then **Ask for a report in chat**. Enter a short question and optionally choose a second open project app. **Test and save question** checks that each report can be read without changing its records. Turn the question on separately. A combined report displays the two current answers in order. It cannot confirm either app's pending work. Editing the question stops access. Forgetting the skill keeps the entries.

Ask “What have you learned to do for me?” or “Which of my tools need maintenance?” in the Mac project. The local answer lists installed programs for this project. A related question may show a button to read an existing report. Use that button for a local answer. Sending a different question normally still follows your chosen chat settings.

A project skill follows its sources. Removing a dependency removes its combined procedure. Pausing an app stops its report grant. After public recovery test and approve each restored app before enabling the question. See [EXP-177](experiments/EXP-177.md) for the two false suggestions and the arithmetic comparison.

## Find a saved method

In **Tools & apps**, select **Skills** to find apps with a report or a learned calculation. **Most used** orders entries by recorded runs within each section. Paused and retired tools appear separately. A restored tool may need attention even though its entries are intact. The library lists project installations. To use a personal app with no current installation, open **Project actions** in the destination project.

After three runs of an eligible interactive project app, Planetary can suggest a short report question based on its name. Opening the app counts as a run. You can change the wording before testing it. This suggestion uses a fixed local rule. It has no evidence that you want the shortcut until you choose to save it. A saved question starts off. You can forget the question while keeping the app and its entries.

The [two-node test](experiments/EXP-178.md) is separate. This build has no public app directory or automatic sharing.
