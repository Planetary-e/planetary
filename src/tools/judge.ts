import { startGemma } from '../qwen.ts'
import { describe,type Goal } from './contract.ts'
export async function selectTool(goal:Goal,signal:AbortSignal){
  const worker=await startGemma(signal)
  try{
    const reply=await worker.choose({decision:true,data:JSON.stringify({objective:describe(goal)}),
      instructions:'Pick a calculator. A maximizes total attendance. B maximizes the smallest group, breaking ties by total attendance. X if neither fits.'},signal)
    const {choice}=JSON.parse(reply)
    return choice==='A'?'allocate/reach':choice==='B'?'allocate/balance':'none'
  }finally{await worker.close()}
}
