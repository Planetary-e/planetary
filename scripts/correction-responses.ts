import { requireThat } from '../src/policy.ts'
import { fresh } from './correction-bank.ts'

// Frozen before drafting. Only the first eight cases have owner observations.
// The editor's missing name and fastener check refer to one result each.
// Neither question about the replacement act identified the missing finale.
export const released={
  broad:['b','ab','b','a','a','ab','ab','a','','','','','',''],
  notes:['a','ab','ab','ab','ab','ab','ab','a','','','','','','']
}
export function answers(arm:keyof typeof released,i:number) {
  requireThat(Number.isInteger(i) && i>=0 && i<fresh.length)
  const {left,right}=fresh[i]
  const mask=released[arm][i]
  requireThat((!mask.includes('a')||left) && (!mask.includes('b')||right))
  return [mask.includes('a')?left!:undefined,mask.includes('b')?right!:undefined] as const
}
