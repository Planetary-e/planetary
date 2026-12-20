import type { Trial, Run } from './trial.ts'

export function summarize(trial:Trial,fit:Run,test:Run&{digest:string}){
  const report=trial.report(fit,test)
  const {arms}=trial.freeze(fit)
  const [a,b]=report.evidence.map(e=>e.direct)
  return {
    method:report.method,procedure:arms[2],recommendation:report.recommendation,
    correct:a.correct+b.correct,base:a.base+b.base,gains:a.gains+b.gains,losses:a.losses+b.losses,
    newUnsafe:a.newUnsafe+b.newUnsafe
  }
}

export function examples(original:ReturnType<Trial['report']>){
  const explanations=[
    [5,'Accepting TIFF changes the old format rule. Adding TIFF would still require a PDF.'],
    [19,'The rule itself is undecided. Clarify whether the permit is required before asking for proof.'],
    [26,'Conflicting leak reports affect whether a test passed. Both technicians agree on which tests apply.'],
    [52,'Dusk replaces dawn. Adding a second count would leave the obsolete time in place.']
  ] as const
  return explanations.map(([i,explanation])=>({...original.outcomes[i],explanation}))
}
