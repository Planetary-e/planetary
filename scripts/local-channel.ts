import { realpathSync } from 'node:fs'
import type { Connect } from '../src/objective/consultation.ts'

export function localChannel(checkout:string,dependencies:string):Connect{
  const paths=[realpathSync(checkout),realpathSync(dependencies)]
  return async (run,signal)=>{
    const adapter='../src/objective/resonance-pair.mjs'
    const {withPair}=await import(adapter)
    return withPair(...paths,run,signal)
  }
}
