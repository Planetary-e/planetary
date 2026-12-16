import { requireThat } from '../src/policy.ts'

export const arms=['solo','pooled','noInput','selective','lesson','upfront'] as const
export type Arm=typeof arms[number]
type Card=readonly [string|null,string|null]

// Frozen manual choices after reviewing each question, before seeing drafts.
// a and b identify simulated local owners. No letter means no intervention.
export const asked = {
  selective:["ab","b","ab","a","a","ab","ab","ab","a","a","ab","ab","ab","ab","a","a","a","ab","a","ab","ab","ab","ab","a"],
  lesson:["a","ab","a","a","ab","ab","ab","ab","ab","ab","ab","ab","ab","ab","a","a","ab","ab","ab","ab","ab","ab","ab","a"]
}
export const released = {
  selective:['ab','b','ab','a','','a','b','','','','','','','','','a', '','ab','a','ab','','a','','a'],
  lesson:['a','a','a','a','','a','','','','','','','','','','', 'b','a','a','ab','b','a','','a']
}
export function responses(i:number,arm:Arm,card:Card) {
  requireThat(arms.includes(arm) && i>=0 && i<24 && Number.isInteger(i))
  const allowed=arm==='noInput'?'':arm==='solo'?'a':arm==='pooled'||arm==='upfront'?'ab':released[arm][i]
  return [allowed.includes('a')?card[0]??undefined:undefined,
    allowed.includes('b')?card[1]??undefined:undefined] as const
}
