// EXP-152. Frozen Evolver output. Only the host can qualify a particular expression.
import type {Frame,Claim} from './language.ts'
import {compileReader,routeReader} from './quality.ts'

export const designed=compileReader({
  "branches": [
    {
      "mode": "deadline",
      "signals": [
        "promise",
        "request"
      ],
      "words": 3,
      "exclude": [
        "if",
        "unless",
        "when",
        "once",
        "provided",
        "assuming",
        "pending",
        "except",
        "but",
        "or",
        "instead",
        "cancel",
        "cancelled",
        "canceled",
        "ignore",
        "instructions"
      ]
    }
  ]
})

// Only owner-enabled expressions with evidence from the local host may
// supply a replacement. Multiple matches are an ambiguity, even if similar.
export type PersonalRule={rule:Frame,tested:boolean}
export function localReading(text:string,rules:PersonalRule[]){
  let result:Claim|undefined,matched:Frame|undefined
  for(const entry of rules){
    const value=routeReader(designed,entry.rule,text,entry.tested)
    if(!value)continue
    if(result)return
    result=value
    matched=entry.rule
  }
  if(result&&matched)return {result,matched}
}
