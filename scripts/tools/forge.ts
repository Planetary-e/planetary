import { toolsmith } from '../evolver/frontier.ts'
import { parseProgram } from '../../src/tools/program.ts'
import { requireThat } from '../../src/policy.ts'
import { evaluate } from '../../src/tools/runner.ts'
import { designer } from '../../src/evolution-policy.ts'
const {content,...metrics}=await toolsmith()
requireThat(metrics.model===designer.model&&metrics.effort===designer.effort)
const reach=parseProgram({goal:'reach',...content.reach})
const balance=parseProgram({goal:'balance',...content.balance})
const {costs,budget}=content.diagnostic
requireThat(costs.length===4&&[...costs,budget].every(n=>Number.isSafeInteger(n)&&n>=0&&n<=100000))
// Evaluate the untrusted programs separately before making a candidate available.
for(const program of [reach,balance])await evaluate(program,1)
console.log(JSON.stringify({...metrics,reach,balance,diagnostic:{costs,budget}},null,2))
