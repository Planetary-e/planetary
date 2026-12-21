import { canConsult } from '../src/objective/planning.ts'

// Additional conservative veto for the synthetic broker. A positive result
// still requires a separate project, recipient and message approval.
export function allowsOutreach(goal:string):boolean{
  const text=goal.normalize('NFKC').toLowerCase().replace(/\s+/gu,' ').trim()
  if(!text||!canConsult(text))return false
  if(/\b(?:private|confidential|offline only|internal only|for my eyes only|between us|myself|independently|local only|no third parties)\b/u.test(text))return false
  if(/\b(?:without|avoid|no|never|not|don['’]t|mustn['’]t|shouldn['’]t|can['’]t)\b[^.!?;]{0,40}\b(?:forward|disclos|contact|shar|outreach|messag|reaching out|reach out|ask|talk|tell|consult|email|e-mail|publish|call|invit|involv|send|communicat|notify)\w*/u.test(text))return false
  return !/\b(?:nobody|no one|no-one) (?:else|outside|beyond|but)\b/u.test(text)
}
