import {requireThat} from '../policy.ts'
import {shape} from './contract.ts'

// The vocabulary is public. A program contains no free text, identity,
// example, identifier, timing information, grant or developer-supplied code.
export const signals=['request','promise','update','delivered','paused','unclear'] as const
export type Signal=typeof signals[number]
export type Label='open'|'done'|'defer'|'review'
export type Example={signal:Signal,label:Label}
export type Method={format:'planetary.case.1',rules:Example[]}

export function checked(row:Example):Example{
  shape(row,'label,signal')
  const {signal,label}=row
  requireThat(signals.includes(signal)&&(label==='review'||
    (label==='open'&&['request','promise','update'].includes(signal))||
    (label==='done'&&signal==='delivered')||(label==='defer'&&signal==='paused')),
    'Review uncertain evidence. Only a confirmed delivery can close this item.')
  return {signal,label}
}

export function parseMethod(value:Method):Method{
  shape(value,'format,rules')
  requireThat(value.format==='planetary.case.1'&&Array.isArray(value.rules)&&
    value.rules.length>0&&value.rules.length<=signals.length)
  const rules=value.rules.map(checked)
  for(const [i,r] of rules.entries())requireThat(!i||signals.indexOf(r.signal)>signals.indexOf(rules[i-1].signal))
  return {format:value.format,rules}
}

// Executed only by the bounded Toolsmith worker. There is no eval, I/O,
// recursive language, callback or action opcode in a case program.
export function classify(program:Method,inputs:Signal[]){
  const {rules}=parseMethod(program)
  requireThat(Array.isArray(inputs)&&inputs.length<=128)
  return inputs.map(signal=>{
    requireThat(signals.includes(signal))
    return rules.find(r=>r.signal===signal)?.label??'review'
  })
}
