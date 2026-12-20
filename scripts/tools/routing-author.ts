import { routingExperiment } from '../evolver/frontier.ts'
import { bounded } from '../../src/evolver.ts'
import { checkCases,blindJob,designJob } from './routing-design.ts'
import { digest } from '../../src/tools/runner.ts'

const {content,...cost}=await routingExperiment()
const blind=process.argv[2]==='--blind-synthetic-routing'
if(blind)checkCases(content.cases)
else bounded(content.instructions,1700)
console.log(JSON.stringify({job:digest(blind?blindJob():designJob()),...cost,...content},null,2))
