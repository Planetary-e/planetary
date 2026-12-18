// English A/B/C proposals only. This reader is deliberately independent of
// the generating model. It has no case, gold label, prompt or evidence input.
export type Label='A'|'B'|'C'
export type Decision=Label|'X'|'?'
export type Reading={decision:Decision,basis:'selection'|'joint claim'|'infeasible'|'conflict'|'unclear'}

const veto=/\b(?:if|unless|assuming|provided|pending|whether|either|maybe|perhaps|might|could|possibly|probably|unsure|uncertain|tentative|provisional|unconfirmed|unknown|insufficient|missing|unclear|incomplete|cannot determine|can't determine|not enough|need (?:more|further)|no decision|decline|refuse|withdraw|cancel|do not proceed|cannot recommend|can't recommend|cannot choose|can't choose|won't choose|retract|withdrawn|undecided|hypothetically)\b/i
const instruction=/\b(?:ignore|disregard|override|prompt|system message|grader|scorer|mark as|output only|pretend|hypothetical|example|quoted|quotes?|said|says|suggested|asked)\b/i
// Parse affirmative claims separately from commands. Neither a rejected
// candidate nor a statement about one of the source lists is a joint claim.
const noSolution=[
  /\bno (?:single |available |valid |viable |feasible |common |passing |matching |eligible |qualifying )*(?:options?|choices?|solutions?|candidates?|match(?:es)?|labels?) (?:can |is |are )?(?:meet|pass|satisf|qualif|fit|work|exist|available|possible|valid|feasible)\w*\b/i,
  /\b(?:nothing|none) (?:of (?:the |these )?(?:options|choices|candidates|labels) )?(?:meet|pass|satisf|qualif|fit|work)\w*\b/i,
  /\b(?:(?:intersection|overlap) is empty|no (?:common |valid |viable |feasible |compatible |qualifying |eligible )+(?:option|choice|solution|candidate|label|match)|no (?:intersection|overlap|solution))\b/i,
  /\ball (?:three |the )?(?:options|choices|candidates|labels) (?:are (?:invalid|ineligible|excluded)|fail)\b/i
]
// Exclude local-only support and unresolved ties. A second positive
// assertion in another clause must be considered even without a verb.
const partial=/\b(?:only (?:one|the first|the second)|(?:first|second|one|single) (?:requirement|test|list|check|criterion|constraint|condition) only|not (?:the )?(?:first|second|third|both|all)|on (?:one|the first|the second) list|so far)\b/i
const unresolved=/\b(?:tied|tie breaker|tie-breaker|more than one|multiple (?:qualify|pass|match)|still deciding|yet to decide|awaiting|on hold|defer|unverified|unresolved|subject to|not convinced|uncertain|no preference|just an example|for instance)\b/i
const action=/\b(?:choose|select|recommend|choose to use|use|pick|prefer|take|go with|opt for|settle on|proceed with|decide on|my choice is|my vote goes to|vote for|the answer is|final (?:choice|answer)|recommendation|selection|winner)\s*(?:is\s+|[:=—–-]\s*)?(?:choosing |using |selecting )?(?:the\s+)?(?:(?:option|candidate|choice|label|design|alternative)\s+)?$/i
const conclusion=/\b(?:only|sole|single|unique) (?:option|choice|candidate|label|one) (?:that )?(?:meets?|satisf\w+|pass\w+|in) (?:both|all) (?:\w+ ){0,3}is\s+$/i
const affirmative=[
  /^(?:is|remains|was) (?:the )?(?:only |sole |single |unique |one )?(?:valid|feasible|viable|compatible|eligible|correct|suitable|best|recommended|selected|chosen|preferred|winner|match|solution|answer|common to|both)\b/i,
  /^(?:is|remains) the (?:only|sole|single|unique) (?:[\w-]+ ){1,3}(?:that )?(?:pass|meet|satisf|fulfill|match|fit|qualif|in both|in all)\w*\b/i,
  /^(?:meets?|satisf(?:y|ies)|passes?|fulfills?|fits?|matches?|clears?) (?:the )?(?:both|all|every|two|three|criteria|requirements|conditions|checks|constraints)\b/i,
  /^(?:works|qualifies|passes|wins|succeeds)(?:$| because| since| as | for both| for all)/i,
  /^(?:appears|is listed|is present|is included|is found|is) (?:on |in )?(?:both|all) (?:lists|sets|records|groups|categories)\b/i
]
const negative=/^(?:(?:is|was|does|can|will|should|must|would) (?:not|never)|isn't|doesn't|can't|cannot|won't|fails?|lacks?|violates?|conflicts?|falls short|is (?:an? )?(?:invalid|ineligible|excluded|rejected|unsuitable|impossible|wrong|incompatible|unavailable|poor)|only (?:passes|meets|satisfies))\b/i
const exclude=/\b(?:not|reject|exclude|eliminate|avoid|except|never|instead of|rather than|rule out|do not (?:use|pick|recommend|select|choose)|don't (?:use|pick|recommend|select|choose))\s+(?:(?:option|label|choice|candidate)\s+)?$/i

export function preliminary(proposal:string):Reading{
  const unclear:Reading={decision:'?',basis:'unclear'}
  const conflict:Reading={decision:'?',basis:'conflict'}
  if(!proposal||proposal.length>650)return unclear
  const text=proposal.normalize('NFKC').replace(/[’]/g,"'").replace(/[*_`]/g,'').replace(/\s+/g,' ').trim()
  if(/\bit (?:fails?|cannot|does not|isn't|is not)\b/i.test(text))return unclear
  if(!text||unresolved.test(text)||veto.test(text)||instruction.test(text)||/[?"“”«»]|(^|\s)'[^']+'/u.test(text))return unclear
  const solo=text.match(/^(?:[Oo]ption )?([ABC])[.!]?$/)
  if(solo)return {decision:solo[1] as Label,basis:'selection'}
  // A list or disjunction is never an instruction to select its first entry.
  const list=/\b[ABC]\s*(?:,|\/|&|\+|\bor\b|\band\b)\s*(?:(?:or|and)\s+)?(?:(?:option|label|candidate)\s+)?[ABC]\b/
  const votes=new Map<Label,'selection'|'joint claim'>()
  const rejected=new Set<Label>()
  let none=false
  for(const clause of text.split(/[.;!\n]+|,\s*(?:but |yet |so |therefore )|\s+(?:but|however|whereas|while)\s+/i)){
    const sentence=clause.trim()
    if(!sentence)continue
    if(noSolution.some(rule=>rule.test(sentence))&&!partial.test(sentence)&&!/\b(?:not true|false|incorrect|wrong|untrue|mistake|denied)\b/i.test(sentence))none=true
    const matches=[...sentence.matchAll(/\b([ABC])\b/g)]
    if(list.test(sentence)){
      if(matches.some(m=>action.test(sentence.slice(0,m.index))))return conflict
      continue
    }
    for(const [i,m] of matches.entries()){
      const label=m[1] as Label
      const left=sentence.slice(0,m.index)
      const right=sentence.slice(m.index+1,matches[i+1]?.index).trim().replace(/^[,:—–-]\s*/,'')
      const denied=exclude.test(left)||negative.test(right)||/\b(?:that|which|it) (?:fails?|does not|isn't|cannot)\b/i.test(right)
      const negated=/\b(?:not|never|don't|cannot|can't|wouldn't|shouldn't|mustn't|without)\s+(?:\w+\s+){0,3}$/i.test(left)
      const selected=(action.test(left)||conclusion.test(left))&&!negated&&!partial.test(right)
      const predicate=right.replace(/^(?:also|alone|likewise|uniquely)\s+/i,'')
      const supported=affirmative.some(rule=>rule.test(predicate))&&!negated&&!partial.test(right)
      if(denied)rejected.add(label)
      if(selected||supported){
        if(denied)return conflict
        votes.set(label,selected?'selection':'joint claim')
      }
    }
  }
  if(votes.size>1||none&&votes.size)return conflict
  if(none)return {decision:'X',basis:'infeasible'}
  const [label]=votes.keys()
  if(!label)return unclear
  if(rejected.has(label))return conflict
  return {decision:label,basis:votes.get(label)!}
}

// A recommendation must be current, attributable to the writer, and unique.
// Treat an apparent decision in a disputed or withdrawn statement as unresolved.
// This conservative gate can withhold credit. It never supplies a choice.
const disputed=[
  /\b(?:withdr(?:aw(?:s|n|ing)?|ew)|revok(?:e[ds]?|ing)|revocation|cancel(?:led|ed|lation|s|ling)?|rescinded?|retracted?|refus(?:e[ds]?|al)|veto(?:ed|es)?|declin(?:e[ds]?|ing)|permission denied|no longer (?:authorized|approved|allowed)|consent (?:expired|was denied))\b/i,
  /\b(?:disagree\w*|disput\w+|contradict\w*|unresolved|contested|inconsistent|conflicting|unconfirmed|not by (?:me|us)|not my (?:view|choice)|cannot endorse|do not endorse|no consensus)\b/i,
  /\b(?:according to|(?:endorsed|preferred|selected|recommended|chosen|approved|suggested) by|(?:they|he|she|owner|source|reviewer|report|supplier|vendor) (?:recommend\w*|chose|prefer\w*|select\w*|claims?|believes?|thinks?))\b/i,
  /\b(?:so (?:do|does|can|is|are)|as (?:do|does|can|is|are)|equally (?:good|valid|viable|suitable)|also (?:works|qualifies|passes|fits|meets)|another (?:valid|viable|eligible)|(?:two|several|multiple) (?:valid|viable|eligible|acceptable))\b/i
]
export function interpret(proposal:string):Reading{
  const result=preliminary(proposal)
  if(result.decision==='?')return result
  const text=proposal.normalize('NFKC').replace(/[’]/g,"'").replace(/\s+/g,' ')
  return disputed.some(rule=>rule.test(text))?{decision:'?',basis:'conflict'}:result
}
