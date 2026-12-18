import { interpret,type Reading } from './grader.ts'

// Optional second parse for a direct object such as "choose the glass lens B".
// Move a short noun phrase before the verb. Retain every word
// and reapply all negation, quotation, consent and conflict checks.
const object=/^((?:please\s+)?(?:select|pick|choose|use|recommend)\s+)((?:[a-z][a-z-]*\s+){1,5})([ABC])\b(.*)$/i
const unsafe=/\b(?:other|except|excluding|exclude|avoid|only|either|or|and|alternative|instead|against|than|besides|without|not|never|no|from|to|for|before|after|of|as|by|with|over|any|between|near|where|when|who|whose|that|if|unless|but|like|reject|ignore|replace|unlike|outside|beyond|which|about|rather|under|above|below|beside|minus|plus|compare|discard|wrong|bad|failed|failing|invalid|source|person|owner|contributor|report|answer|record|reviewer|list|group|participant|example|column|row|table|check|constraint|rule|task|survey)\b/i
export function grade(proposal:string):Reading{
  const result=interpret(proposal)
  if(result.basis!=='unclear'||!proposal||proposal.length>650)return result
  const match=object.exec(proposal.trim())
  if(!match)return result
  const [,verb,noun,label,rest]=match
  if(!/^[ABC]$/.test(label)||/\b[ABCX]\b/.test(noun)||unsafe.test(noun))return result
  // A list, contrast, rejection or unqualified follow-on action needs review.
  if(/\b(?:or|either|instead|unless|except|avoid|reject|otherwise|alternative|not|never|then)\b/i.test(rest))return result
  if(rest&&!/^(?:[.!]|,\s*(?:as|because|since|which)\b|\s+(?:as|because|since|which)\b)/i.test(rest))return result
  if(/\b[ABC]\b/.test(rest))return result
  const parsed=interpret(noun+verb+label+rest)
  return parsed.decision===label?parsed:result
}
