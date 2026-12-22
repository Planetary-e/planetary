import type { Job } from '../src/seven.ts'
import { requireThat } from '../src/policy.ts'

type Count=(job:Job)=>Promise<number>

// Use exactly the same tokenizer and data serialization as inference.
// The full prompt usage in the ledger is the final check of the match.
export async function matchContext(left:Job,right:Job,count:Count){
  requireThat(left.stage===right.stage&&['choose','deliver'].includes(left.stage))
  const pad=(job:Job,n:number):Job=>({...job,input:{...job.input,spacing:' .'.repeat(n)}})
  const lengths=[await count(pad(left,1)),await count(pad(right,1))]
  const goal=Math.max(...lengths)+1
  const result:Job[]=[]
  for(const [i,job] of [left,right].entries()){
    let n=1+goal-lengths[i]
    for(let k=0;k<6;k++){
      requireThat(Number.isSafeInteger(n)&&n>=1&&n<=160)
      const candidate=pad(job,n)
      const actual=await count(candidate)
      if(actual===goal){result.push(candidate);break}
      n+=goal-actual
    }
  }
  requireThat(result.length===2,'Could not equalize the two contexts.')
  return result
}
