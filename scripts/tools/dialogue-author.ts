import { dialogueExperiment,reviseDialogue } from '../evolver/frontier.ts'
import { digest } from '../../src/tools/runner.ts'

const {job,content,...usage}=await (['--revise-synthetic-dialogue','--confirm-synthetic-dialogue'].includes(process.argv[2])?reviseDialogue():dialogueExperiment())
console.log(JSON.stringify({job:digest(job),...usage,content},null,2))
