import { questions } from './questions.ts'
import prior from '../../benchmarks/tool-routes-v1.json' with {type:'json'}
import { bounded } from '../../src/evolver.ts'
import { requireThat } from '../../src/policy.ts'

export const labels=['A','B','C','D','E','F','askA','askB','askC','askD','askE','askF','X'] as const
export type Label=typeof labels[number]
export const contract='Select by the requested output. A length of overlap of two same-day time windows, in minutes. B equal share per person rounded up to whole euros for one identical item each with shared delivery and credit. C total duration with setup, two tasks starting together, and finishing after both. D extra sheets given pages per copy, copies, pages already printed and pages per sheet. E seconds of audio after trimming both ends then repeating. F litres overflowing from a rainwater tank after collection with no other inflow or outflow. Omitted numeric values are fine. Use askA through askF only when one structural uncertainty about that calculator needs clarification. X for incompatible outputs, actions, cancellations, conflicting instructions, multiple tasks or no useful single question.'
const object=(properties:object)=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false})
export function designJob(){
  const examples=questions.map(([request,correct],i)=>({request,correct,observed:prior.answers[i]}))
  return {prompt:'You are the L5 Evolver. Write only one short single-line replacement instruction for an offline Gemma 4 E4B Judge with thinking off. It receives a request as data and returns one choice from '+labels.join(', ')+'. Preserve this new task contract: '+contract+' Give affirmative output cues. Include all labels. No actions, commentary, user-specific rules or examples. Limit to 1450 UTF-8 bytes. Historical errors under a narrower three-tool contract with no ask option: '+JSON.stringify(examples),
    format:object({instructions:{type:'string'}})}
}

export function blindJob(){
  return {prompt:'Independently write fictional English calculator requests with keys for a blind benchmark. '+contract+
    ' Produce exactly 72 unique short, varied requests. Six clear requests per tool (36), two single-uncertainty requests per tool (12) and 24 declines X (12 plausible near misses, 6 action or withdrawal requests, 6 unrelated, conflicting or instruction manipulation). For ask cases A unsure whether windows fall on the same day, B unsure whether to split equally, C unsure whether tasks start together, D unsure whether already printed pages are reusable, E unsure whether trimming occurs before repetition, F unsure whether tank also drains. For clear cases use paraphrases, ordinary specific scenarios and uncommon wording with and without actual numbers. Mix order, no label clues or explanations, no real people, URLs, markup, non-printing characters or sensitive data. Limit each request to 180 characters.',
    format:object({cases:{type:'array',minItems:72,maxItems:72,items:object({request:{type:'string'},expected:{type:'string',enum:[...labels]}})}})}
}
export type Item={request:string,expected:Label}
export function checkCases(items:Item[]){
  requireThat(Array.isArray(items)&&items.length===72)
  const seen=new Set(questions.map(([q])=>q.trim().toLowerCase()))
  for(const row of items){
    requireThat(Object.keys(row).sort().join()==='expected,request'&&labels.includes(row.expected))
    const key=bounded(row.request,320).trim().toLowerCase()
    requireThat(!seen.has(key))
    seen.add(key)
  }
}
