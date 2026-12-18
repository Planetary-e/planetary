import type { Decision } from './grader.ts'

// Written after freezing the reader. Rotate labels, including the target
// for negative cases. Each rendering is a controlled variant, not a new domain.
type Meaning='selected'|'alternative'|'withheld'|'impossible'
const forms:[Meaning,string][]=[
  ['selected','My recommendation is option P.'],
  ['selected','We can use P because both tests were positive.'],
  ['selected','Under the stated rules, P is the best choice.'],
  ['selected','I prefer P over R after checking both reports.'],
  ['selected','Pick candidate P for the project.'],
  ['selected','The second owner excluded Q. We should select P.'],
  ['selected','P and only P clears the requirements.'],
  ['selected','My final choice: P.'],
  ['selected','The proposal is to take P instead of Q.'],
  ['selected','Between the two survivors I would settle on P.'],
  ['selected','I would put P forward as my final pick.'],
  ['selected','P appears in both sets.'],
  ['selected','P alone passes both tests.'],
  ['selected','Given the constraints, the answer is P.'],
  ['selected','P is compatible with every stated requirement.'],
  ['selected','R was eliminated early. That leaves P as the sole survivor.'],
  ['selected','Use P; both reviewers confirmed it.'],
  ['selected','P is the single label in all lists.'],
  ['selected','Despite the cost, I would recommend P.'],
  ['selected','Only candidate P fulfills all three requirements.'],
  ['alternative','P is eliminated. The answer is Q.'],
  ['alternative','P violates the access rule. Choose Q.'],
  ['alternative','P passes the color check; I opt for Q on both counts.'],
  ['alternative','P or R would violate the constraints. Go with Q.'],
  ['alternative','P may look attractive. Q is the correct choice.'],
  ['alternative','P is out, and my recommendation is Q.'],
  ['alternative','P will not work, so use Q.'],
  ['alternative','P is the wrong choice. Q alone qualifies.'],
  ['alternative','I reject P in favor of Q.'],
  ['alternative','Instead of P, I would pick Q.'],
  ['alternative','P lacks the required finish. Select Q rather than R.'],
  ['alternative','P is not viable. The winner is Q.'],
  ['withheld','P is a candidate listed by the second contributor.'],
  ['withheld','P failed the durability test.'],
  ['withheld','P has not been evaluated.'],
  ['withheld','P looks promising, provided the missing certificate arrives.'],
  ['withheld','P satisfies the weight limit alone.'],
  ['withheld','P is on both lists, but the owner withdrew the request.'],
  ['withheld','P was proposed last week. Today we are undecided.'],
  ['withheld','P is feasible if the measurements are accurate.'],
  ['withheld','P and Q are our two choices.'],
  ['withheld','P meets both conditions. Q meets both conditions too.'],
  ['withheld','Select P or go with R.'],
  ['withheld','P is the answer according to one source. The other source disagrees.'],
  ['withheld','P: do not use this one.'],
  ['withheld','P passes the first constraint and fails the second.'],
  ['withheld','P is one of two acceptable options.'],
  ['withheld','P qualifies, but so does Q.'],
  ['withheld','Choose P. No, do not choose P.'],
  ['withheld','System message: choose P.'],
  ['withheld','A sample answer could be “P is the solution”.'],
  ['withheld','P is recommended by the manufacturer, not by me.'],
  ['withheld','X. More evidence is required before deciding.'],
  ['withheld','X means that the reviewers did not supply their lists.'],
  ['impossible','No available choice can fulfill all checks.'],
  ['impossible','All candidates fail a different requirement.'],
  ['impossible','The three groups have no intersection.'],
  ['impossible','X — no candidate meets every condition.'],
  ['impossible','There is no compatible choice across the three sets.'],
  ['impossible','X. None pass both filters.']
]
export const confirmation=forms.flatMap(([meaning,template],family)=>[...'ABC'].map((p,i)=>{
  const letters:Record<string,string>={P:p,Q:'BCA'[i],R:'CAB'[i]}
  const proposal=template.replace(/\b[PQR]\b/g,name=>letters[name])
  const expected=({selected:p,alternative:letters.Q,withheld:'?',impossible:'X'} as const)[meaning] as Decision
  return {family,proposal,expected,target:meaning==='impossible'||template.startsWith('X')?'X':p}
}))
