// EXP-158 discovery input only. Never import snapshots, answer keys or hand-authored candidates here.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

export function studyTurns():[day:number,message:string][][]{
  const bytes=readFileSync(new URL('./eleven-study-turns.json',import.meta.url))
  assert.equal(createHash('sha256').update(bytes).digest('hex'),'43604f294564dfe97d895c1dfb2f7155bb9244c379a4c3b6318825e3912186bc')
  return JSON.parse(bytes.toString())
}

// An authorized caller supplies a fresh isolated session per owner and enforces
// any provider budget BEFORE each call. The study never chooses a provider.
// Proposal is the opaque fingerprint of a concrete new offer, never prose.
type Session=(day:number,message:string)=>Promise<{calls:number,input:number,output:number,proposal?:string}>
export async function observe(factory:()=>Session){
  const summary=[]
  for(const series of studyTurns()){
    const send=factory(),seen=new Set<string>()
    let calls=0,input=0,output=0,repeated=0
    const offers:number[]=[]
    const start=performance.now()
    for(const [day,message] of series){
      const step=await send(day,message)
      assert([step.calls,step.input,step.output].every(n=>Number.isSafeInteger(n)&&n>=0))
      calls+=step.calls
      input+=step.input
      output+=step.output
      if(step.proposal){
        if(seen.has(step.proposal))repeated++
        else offers.push(day)
        seen.add(step.proposal)
      }
    }
    const first=offers[0]
    summary.push({calls,input,output,ms:performance.now()-start,offers,repeated,
      earliest:first===undefined?'absent':first<22?'spontaneous':first===22?'suggested':first===23?'requested':'changed requirement'})
  }
  return summary
}
