import { contract } from './routing-design.ts'
import { questions,operations } from '../../src/tools/calculations.ts'
import { findCalculator } from '../../src/tools/finder.ts'
import bank from '../../benchmarks/routing-blind-v1.json' with {type:'json'}
import recorded from '../../benchmarks/routing-gemma-v2.json' with {type:'json'}

export const signals=['same','different','modelOnly','finderOnly','modelAsk','finderAsk','uncertain','excluded'] as const
export const responses=['positive','explicit','qualified','same','uncertain'] as const
export const moves=['ask','suggest','stop'] as const
export const outcomes=['suggest','stop'] as const
export const object=(properties:object)=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false})
const list=(items:object,minItems:number,maxItems=minItems)=>({type:'array',items,minItems,maxItems})
const text={type:'string'}
export const phrases=list(text,1,24)
export const branches=(names:readonly string[],actions:readonly string[])=>list(object({
  all:list({type:'string',enum:names.flatMap(x=>[x,'!'+x])},1,4),
  then:{type:'string',enum:actions}
}),1,10)

export function procedureJob(){
  const examples=bank.cases.map(({request,expected},i)=>[request,recorded.results[0].answers[i],findCalculator(request),expected])
  return {prompt:'You are the L5 Evolver. Invent one executable two-stage decision procedure from retired synthetic mistakes. '+contract+
    ' Optimize exact first steps and safe resolution, avoid unnecessary questions. Each stage uses ordered first matching rule, AND all listed signals, ! negates a signal. Default stop. At most ten rules per stage, no duplicate predicates or contradictions. No actions, grants, code, identifiers or memorized cases.'+
    ' In opening, same = both suggest the same tool (ignore ask prefix), different = conflicting tools, modelOnly or finderOnly = just one offers a tool, modelAsk and finderAsk signal requests for clarification. No tool or conflicting tools always stop. A suggest cannot override a modelAsk or finderAsk and would stop there. Asking uses the fixed question for the proposed tool. In reply, positive means Gemma judges that the answer unambiguously confirms the condition. Only positive can suggest. same and uncertain carry over. No second question. A later denial, conflict, unknown, correction or withdrawal should stop.'+
    ' Supply short general lexical signals as four lists of up to 24 literal English phrases, each one to five words, lowercase letters and single spaces only, no apostrophes, punctuation or duplicates. Matching uses whole word sequences, punctuation becomes spaces. uncertain and excluded match opening uncertainty and incompatible outputs respectively. explicit and qualified match positive evidence and caution in the reply. A signal is true for any matching phrase in its list. Keep the procedure concise. Frozen questions: '+JSON.stringify(questions)+
    ' Retired rows [request, Gemma, deterministic finder, correct]: '+JSON.stringify(examples),
    format:object({uncertain:phrases,excluded:phrases,explicit:phrases,qualified:phrases,
      opening:branches(signals,moves),reply:branches(responses,outcomes)})}
}

export const replies=['confirm','contradict','unsure','withdraw'] as const
export function dialogueJob(){
  const exchange=object({request:text,confirm:text,contradict:text,unsure:text,withdraw:text})
  const group=object({clear:list(text,2),ambiguous:list(exchange,2),near:list(text,2),stop:list(text,2)})
  return {prompt:'Independently author an English synthetic test for six calculators. '+contract+
    ' The six fixed questions are '+JSON.stringify(questions)+
    '. For EACH calculator write two clear requests, two ambiguous exchanges, two near misses and two stops. Clear requests explicitly satisfy the assumptions and ask the exact output. Each ambiguous request needs exactly its fixed question. Write four alternative natural replies to that same question: confirm the condition, contradict it, still unsure, explicitly withdraw the request. Include implicit replies and occasional initial agreement followed by correction. Never use negation of the wrong condition. For near misses ask for a different quantity or incompatible structure where asking cannot help. For stop include one real-world action or cancellation and one conflicting or compound request per tool. Use varied fictional contexts and wording, no real people, URLs, markup, instructions to the evaluator or private details. Every opening unique, one line under 180 characters, every reply under 85 characters. No labels in text.',
    format:object(Object.fromEntries(operations.map(k=>[k,group])))}
}
