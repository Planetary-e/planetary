import { cycle, experiment, type Round } from './trial.ts'
import { replication } from './replication.ts'
import { requireThat } from '../../src/policy.ts'
import fitted from '../../benchmarks/evolver-fit-v1.json' with {type:'json'}
import measured from '../../benchmarks/evolver-test-v1.json' with {type:'json'}
import revision from '../../benchmarks/evolver-revision-v1.json' with {type:'json'}
import confirmed from '../../benchmarks/evolver-confirm-v1.json' with {type:'json'}

const mode=process.argv[2]
const sending=mode==='--send-synthetic-cycle'
requireThat((!mode&&process.argv.length===2)||
  (process.argv.length===3&&(mode==='--synthetic-local'||sending)))

// Default replay starts no models. Neither the web app nor local evaluation
// imports the research adapter. Fresh results never overwrite the reference.
async function study(prior?:Round){
  const pair=sending?(await import('./frontier.ts')).generatePair(prior):prior?revision:undefined
  const trial=experiment(pair?.proposal.content,pair?.bank.content,prior?replication:undefined)
  if(!mode)return {trial,...(prior?confirmed:{fit:fitted,test:measured})}
  const {evaluate}=await import('./local.ts')
  const fit=await evaluate(trial.training,trial.experiments)
  const {arms}=trial.freeze(fit)
  const test={digest:trial.digest(fit),...await evaluate(trial.held,arms)}
  return {...(sending?pair:{}),fit,test,trial}
}

const rounds=await cycle(study)
console.log(JSON.stringify(rounds.map(({trial,...data})=>{
  const {outcomes,...metrics}=trial.report(data.fit,data.test)
  return {...data,metrics,errors:outcomes.filter(x=>x.selected!==x.expected)}
}),null,2))
