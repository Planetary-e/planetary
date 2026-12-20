import { requireThat } from '../../src/policy.ts'
import prior from '../../benchmarks/evolver-planning-v2.json' with {type:'json'}

// Fixed historical synthetic measurements. The inventor receives only
// aggregate counts and the public problem, never a case or an owner log.
export function opportunity(samples=prior.results){
  requireThat(samples.length===2)
  const [before,after]=samples
  const repeats=before.answers.length
  requireThat(repeats>0&&repeats===after.answers.length&&before.ms>0&&after.ms>0)
  return repeats>=4&&before.ms/repeats>1000&&after.ms>before.ms&&
    before.answers.every((v,i)=>v===after.answers[i])?{repeats,ms:before.ms,alternativeMs:after.ms}:null
}
export function specification(){
  const signal=opportunity()
  requireThat(signal)
  const prompt='You are Evolver and Toolsmith. Repeated expensive synthetic allocations with no benefit from longer reasoning: '+JSON.stringify(signal)+
    '. Generate two reusable pure programs and a small diagnostic. The host enumerates valid one-to-one assignments of four teams to four simultaneous activities in alphabetical order, omitting unavailable pairings. Each assignment exposes integer costs c0 c1 c2 c3, estimated attendance p0 p1 p2 p3 and a shared budget named budget. Each expression is a single space separated reverse Polish stack program. Allowed binary operators + - min max <= and unary neg. No literals. At most 24 tokens per expression. The where program must yield 1 if and only if the total cost is within budget. The order array contains numeric expressions to maximize lexicographically. For reach maximize total attendance then prefer smaller cost. For balance maximize the smallest individual attendance, then total attendance, then prefer smaller cost. Alphabetical ties are automatic. For the diagnostic supply four example costs and a budget at which this assignment should pass. No code outside this vocabulary.'
  const expression={type:'string'}
  const object=(properties:object)=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false})
  const program=object({where:expression,order:{type:'array',items:expression,minItems:1,maxItems:3}})
  return {prompt,format:object({reach:program,balance:program,diagnostic:object({
    costs:{type:'array',items:{type:'integer'},minItems:4,maxItems:4},budget:{type:'integer'}})})}
}
