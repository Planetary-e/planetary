# 078 · Ask only about a requirement that can affect the decision

19 December 2026 · Alpha 3 local preview

## Context

[EXP-096](../experiments/EXP-096.md) showed that price and capacity checks could leave a staffing error. A note can confirm equipment while merely suggesting a volunteer. One verified price or one outside answer cannot resolve both requirements.

## Decision

**Evidence review v1** is an optional owner process in the first-owner workspace. The same code applies to every option. The owner selects the offer and supplies fictional requirements. A short English grammar proposes editable facts and statuses in the browser. Unrecognized clauses need manual wording. A draft grants no authority. Save means that the owner reviewed the wording and classification of *each* fact. No runtime model call is required.

- Save up to six required positive statements per option. Mark each confirmed, ruled out, uncertain or conflicting. Store the source of the classification (owner review, answer or correction), timestamp and validity limit. These are owner assertions. The tool has no independent way to check a real-world fact.
- Apply the existing hard limits and stable order by reach and total cost. A negative or pause excludes an option. Every requirement must hold before selection. Look only at contenders ahead of the best verified fallback. Ask about the first open private requirement on the highest ranked such contender before considering a simulated contact. Multiple unknowns may require successive questions. This is potential relevance given that the remaining requirements could hold. It does not minimize expected questions when failure probabilities differ.
- The owner can confirm, deny or pause. Bind the answer to the current revision, project, slot, item and wording. Recalculate before applying it. Never send new free text to a contact, infer permission from a name or let the optional model approve evidence. The existing fictional contact path retains its own fixed questions, permission checks and exclusions.
- Limit ordinary checks to 24 hours or the project deadline, whichever comes first. This conservative preview default is unvalidated. Earlier clock readings cannot validate future checks. A pause persists until an owner changes it. Changing purpose or deadline expires previous evidence. Changing a check reopens the decision and removes a retained group choice for that project. Forgetting or replacing a checked option removes its checks and leaves a hold until fresh review.
- Use authenticated portfolio format v4 when checks or holds exist. Retain reads of earlier formats and reject access from builds unable to enforce the checks. The plaintext owner export version changes to 2 for these portfolios. Expiration restricts use, without deleting evidence. No recovery of historical exports is implied.
- The connected workflow freezes the reviewed shortlist. Refuse setup if supporting checks could expire mid-session. Limit retained outcomes to their evidence and permission deadlines. A participant must still approve any exchange and can withdraw through the existing channel. An owner must end active sharing before editing the project.

## Alternatives and review

A sorted checklist can reach the same result. Use one for a short decision when persistence and shared enforcement add little. [EXP-097](../experiments/EXP-097.md) compares exact supported outcomes, burden and cost. It also documents poor language coverage. Keep the editor and strict review until broader paraphrases, correction effort, relevance and the 24-hour default have been tested. There is no autonomous correspondence ingestion, external clarification service or new permission type.
