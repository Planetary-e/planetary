import { dialogueExperiment } from '../evolver/frontier.ts'
import { digest } from '../../src/tools/runner.ts'

const {job,content,...usage}=await dialogueExperiment()
console.log(JSON.stringify({job:digest(job),...usage,content},null,2))
