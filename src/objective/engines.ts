import { requireThat } from '../policy.ts'
import { shape } from '../tools/contract.ts'
import { gemmaId,modelId,startGemma,startQwen } from '../qwen.ts'
import { thinkingTokens,type Reasoning } from '../effort.ts'

export type Resource='rules'|'gemma'|'deliberate'|'qwen'
export type Assignment={draft:Resource,dependency:Resource,memory?:Resource|'thinking'}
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
  if(Object.hasOwn(selection,'memory')){
    shape(selection,'dependency,draft,memory')
    requireThat(selection.memory==='thinking'||typeof selection.memory==='string'&&Object.hasOwn(catalog,selection.memory))
  }else shape(selection,'dependency,draft')
  for(const name of [selection.draft,selection.dependency])
    requireThat(typeof name==='string'&&Object.hasOwn(catalog,name),'Choose an available local option.')
}
export function localEngine(selection:Assignment,role:'draft'|'dependency'){
  validateAssignment(selection)
  const name=selection[role]
  const {label,effort}=catalog[name]
  const config:Reasoning={effort,loop:false}
  return {name,label,config,ceiling:name==='rules'?0:192+thinkingTokens[effort],
    start:name==='rules'?undefined:name==='qwen'?startQwen:startGemma}
}

// Preserve the selected local provider and manual mode for existing owners.
// Only Gemma memory jobs get the EXP-120 medium budget by default.
export function memoryEngine(selection:Assignment){
  validateAssignment(selection)
  const name=selection.memory??(selection.draft==='gemma'?'thinking':selection.draft)
  if(name!=='thinking')return localEngine({...selection,draft:name},'draft')
  const config:Reasoning={effort:'medium',loop:false}
  return {name,label:'Gemma with thinking',config,ceiling:192+thinkingTokens.medium,start:startGemma}
}

// A changed reader must earn its own evidence before reusing a topic policy.
export function contextReader(selection:Assignment){
  const engine=memoryEngine(selection)
  const model=engine.name==='qwen'?modelId:engine.start?gemmaId:'manual'
  return ['lookup-v2',model,engine.config.effort,engine.ceiling].join('/')
}
