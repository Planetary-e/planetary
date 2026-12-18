// Compare only current results for the same approved wording.
// The gap is a review cue, never permission to contact another owner.
export function outsideLead(score:number,best:number){
  return best-score>0.05
}
