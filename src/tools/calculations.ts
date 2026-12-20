import { requireThat } from '../policy.ts'
import transfer from '../../benchmarks/toolsmith-transfer-v2.json' with {type:'json'}
import kit from '../../benchmarks/toolsmith-v2.json' with {type:'json'}

// Independent, reviewed meanings. Model-supplied names and labels never
// define field order, units, validation, side effects or success.
export const operations=['A','B','C','D','E','F'] as const
export type Operation=typeof operations[number]
export const calculations={
  A:{name:'Shared availability',unit:'minutes together',
    note:'Use minutes after midnight on the same day. End times are exclusive.',
    fields:['First start','First end','Second start','Second end'],sample:[540,690,600,780]},
  B:{name:'Shared purchase',unit:'whole euros per person',
    note:'One identical item each. Split delivery and credit equally. Round up to whole euros, with a minimum of zero. No payments are made.',
    fields:['People','Item price (€)','Total delivery (€)','Total credit (€)'],sample:[7,12,8,4]},
  C:{name:'Parallel work',unit:'minutes total',
    note:'Start both tasks together after setup and wait for both before finishing. Enter durations in minutes.',
    fields:['Setup','First task','Second task','Finishing'],sample:[8,23,17,5]},
  D:{name:'Printing supplies',unit:'extra sheets',
    note:'Count loose pages across all copies. A partly filled sheet still uses one sheet.',
    fields:['Pages per copy','Copies','Pages already printed','Pages per sheet'],sample:[14,30,18,4]},
  E:{name:'Audio loops',unit:'seconds of audio',
    note:'Remove the beginning and end before repeating. If nothing remains, the duration is zero.',
    fields:['Original seconds','Trim from start (s)','Trim from end (s)','Number of plays'],sample:[85,4,11,3]},
  F:{name:'Rainwater overflow',unit:'litres of overflow',
    note:'Assume all collected water reaches the tank with no other inflow or outflow.',
    fields:['Collection area (m²)','Litres per m²','Tank capacity (L)','Water already in tank (L)'],sample:[50,4,240,75]}
} as const

export const questions:Record<Operation,string>={
  A:'Are both time windows on the same day?',
  B:'Should everyone pay an equal share for one identical item each?',
  C:'Do both tasks start together and finish before the final step?',
  D:'Can you reuse the pages already printed?',
  E:'Do you trim the audio before repeating it?',
  F:'Does the tank collect rain without any water entering or leaving another way?'
}

export function formula(operation:Operation){
  requireThat(operations.includes(operation))
  const index=operations.indexOf(operation)
  return (index<3?kit:transfer).proposals[index%3].expression
}
export function checkInput(op:Operation,x:readonly number[]){
  requireThat(operations.includes(op)&&Array.isArray(x)&&x.length===4)
  for(const n of x)requireThat(Number.isSafeInteger(n)&&n>=0&&n<=(op==='A'?1440:100000),
    'Enter whole numbers within the displayed range.')
  if(op==='A')requireThat(x[0]<=x[1]&&x[2]<=x[3],'Each end must follow or equal its start.')
  if(op==='B')requireThat(x[0]>0,'Enter at least one person.')
  if(op==='D')requireThat(x[3]>0,'Each sheet must hold at least one page.')
  if(op==='F')requireThat(x[3]<=x[2],'The starting amount cannot exceed tank capacity.')
}

// Certify the result against the owner's selected meaning. No generated
// expression can declare a successful run or supply the verifier.
export function certified(op:Operation,x:readonly number[],result:number){
  checkInput(op,x)
  if(!Number.isSafeInteger(result)||result<0)return false
  const [a,b,c,d]=x
  if(op==='A'){
    if(a>=d||c>=b)return result===0
    const end=(a>c?a:c)+result
    return end<=b&&end<=d&&(end===b||end===d)
  }
  if(op==='B'){
    const due=a*b+c-d
    return result*a>=due&&(result===0||(result-1)*a<due)
  }
  if(op==='D'){
    const needed=a*b-c
    return result*d>=needed&&(result===0||(result-1)*d<needed)
  }
  if(op==='E')return a<=b+c?result===0:result+b*d+c*d===a*d
  if(op==='F')return a*b+d<=c?result===0:result+c===a*b+d
  const elapsed=result-a-d
  return elapsed>=b&&elapsed>=c&&(elapsed===b||elapsed===c)
}
