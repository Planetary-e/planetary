export const gemmaId = 'gemma-4-E4B-it-Q4_K_M'
// Fixed local budgets. No user-supplied runtime flags or deadlines.
export type Effort = 'off' | 'medium' | 'high'
export type Reasoning = { effort:Effort, loop:boolean }
export const quick:Reasoning = { effort:'off', loop:false }
export const thinkingTokens = { off:0, medium:256, high:768 }
export const contextTokens = 16_384
export const briefBytes = 10_000
export function briefSize(text:string) {
  return new TextEncoder().encode(JSON.stringify(text)).length-2
}
export const maxDrafts = 3
export function analysisMs(settings?:Reasoning, text?:string, jointChoice=false) {
  if (settings?.effort==='high') return 210_000
  if (settings?.loop || settings?.effort==='medium' || (typeof text==='string' && briefSize(text)>700)) return 120_000
  // Six sequential passes after a private priority selection.
  return jointChoice ? 60_000 : 25_000
}

// The owner can reserve one relay window while waiting for withdrawal checks.
export const priorityWaitMs = 62_000
