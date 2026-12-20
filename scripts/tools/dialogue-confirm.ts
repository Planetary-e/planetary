import { requireThat } from '../../src/policy.ts'
import { designer } from '../../src/evolution-policy.ts'
import { digest } from '../../src/tools/runner.ts'
import { score } from './dialogue-study.ts'
import { revisionJob,confirmationJob,fresh } from './dialogue-revision.ts'
import proposal from '../../benchmarks/dialogue-procedure-v2.json' with {type:'json'}
import bank from '../../benchmarks/dialogue-bank-v2.json' with {type:'json'}
import recorded from '../../benchmarks/dialogue-gemma-v2.json' with {type:'json'}

export function confirm(observed=recorded){
  requireThat(proposal.job===digest(revisionJob())&&bank.job===digest(confirmationJob()))
  for(const item of [proposal,bank]){
    requireThat(item.model===designer.model&&item.effort===designer.effort&&
      [item.ms,item.input,item.output].every(x=>Number.isSafeInteger(x)&&x>0))
  }
  fresh(bank.content)
  const report=score(bank,observed.run,observed.checks,proposal.content)
  requireThat(report.compared)
  const reference=report.methods.find(m=>m.method==='audited')!
  const [baseline,,,candidate]=report.compared
  requireThat(digest(reference.routes)===digest(baseline.routes))
  return {...report,comparison:'audited',proposal:digest(proposal),decision:candidate.decision}
}
if(import.meta.main)console.log(JSON.stringify(confirm(),null,2))
