import { requireThat } from '../policy.ts'
import { shape } from '../tools/contract.ts'
import { startGemma,startQwen } from '../qwen.ts'
import { thinkingTokens,type Reasoning } from '../effort.ts'

export type Resource='rules'|'gemma'|'deliberate'|'qwen'
export type Assignment={draft:Resource,dependency:Resource}
export const standard:Assignment={draft:'gemma',dependency:'gemma'}
// This is a closed local registry. A browser, model or contact cannot name a
// server, provide a credential or install a provider. No fallback on failure.
const catalog={
  rules:{label:'No AI',effort:'off'},
  gemma:{label:'Gemma',effort:'off'},
  deliberate:{label:'Gemma with thinking',effort:'high'},
  qwen:{label:'Qwen',effort:'off'}
} as const
export function validateAssignment(selection:Assignment){
  shape(selection,'dependency,draft')
  for(const name of [selection.draft,selection.dependency])
    requireThat(typeof name==='string'&&Object.hasOwn(catalog,name),'Choose an available local option.')
}
export function localEngine(selection:Assignment,role:keyof Assignment){
  validateAssignment(selection)
  const name=selection[role]
  const {label,effort}=catalog[name]
  const config:Reasoning={effort,loop:false}
  return {name,label,config,ceiling:name==='rules'?0:192+thinkingTokens[effort],
    start:name==='rules'?undefined:name==='qwen'?startQwen:startGemma}
}
