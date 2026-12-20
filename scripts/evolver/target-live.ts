import { requireThat } from '../../src/policy.ts'
import { classify, examples, held } from './target-routing.ts'
const [mode,stage]=process.argv.slice(2)
requireThat(process.argv.length===4)
if(mode==='--synthetic-local'&&stage==='routing-start'){
  console.log(JSON.stringify((await classify(examples,['']))[0]))
}else if(mode==='--synthetic-local'&&stage==='routing-test'){
  const {frozen}=await import('./target-test.ts')
  const {test,procedure}=frozen('routing')
  console.log(JSON.stringify({test,results:await classify(held,['',procedure])}))
}else if(mode==='--send-synthetic-targets'){
  const {targetStudy}=await import('./frontier.ts')
  console.log(JSON.stringify(await targetStudy()))
}else throw new Error('Unsupported stage')
