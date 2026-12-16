export type Verification = {
  scope:'objective'|'approach'|'clear'|'unknown'
  record:number
  alternative:number
}

export function canSynthesize(v:Verification) {
  const step=nextStep(v)
  return step==='draft'||step==='replace'
}

export function nextStep(v:Verification) {
  if(!(v.record>0) || v.scope==='unknown') return 'clarify'
  if(v.scope==='objective') return 'review'
  if(v.scope==='approach') return v.alternative>0?'replace':'seek'
  return v.scope==='clear'?'draft':'clarify'
}
