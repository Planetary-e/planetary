// Fixed fictional requests only. No project, provider or owner records.
// Inspect the resulting definitions offline against separate acceptance cases.
import {Ceiling,workStep,type Ask} from './eleven-discovery.ts'
import {digest} from '../src/tools/runner.ts'

export const objectives=[
  'Make me a small interactive app to manage a fictional review queue. I type an issue reference and minutes remaining. Let me check an entry before adding or discarding it. Show what is due and count down every minute when I run a separate copy. No outside actions.',
  'Create a reusable interactive app for my fictional print workshop. A small batch costs 18, a large one costs 35 and rush adds 9. Let me choose a batch size and rush option, review the price, then accept the estimate into a running total or discard it and try again. No external actions.'
]
export async function applications(ask:Ask,record:(row:object)=>void){
  for(const [index,objective] of objectives.entries()){
    const usage={calls:0,input:0,output:0},at=performance.now()
    try{
      const result=await workStep(ask,objective,[],[],usage,AbortSignal.timeout(600000),5)
      const tool=result.work?.software
      record({index,...usage,ms:Math.round(performance.now()-at),app:tool?.program.runtime==='app-1',
        answer:result.text,actions:result.work?.actions??[],fingerprint:tool?digest(tool.program):null,tool:tool??null})
    }catch(error){
      record({index,...usage,ms:Math.round(performance.now()-at),app:false,tool:null,
        stopped:error instanceof Ceiling?'study ceiling':'interrupted'})
      if(!(error instanceof Ceiling))throw error
    }
  }
}
