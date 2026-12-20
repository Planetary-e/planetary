// Advisory only. No directory, memories, contact permissions or learned
// preference enter this assessment. A dependency can exist without consent.
export type Need='solo'|'outside'|'unclear'
export type Dependency={need:Need,why:string}
const action=/\b(ask|hire|recruit|invite|interview|negotiate|coordinate with|obtain|secure|collect|receive|get|arrange for|persuade|commission|request)\b.{0,80}\b(someone|somebody|people|person|another|volunteers?|approval|signatures?|permission|consent|feedback|confirmation|commitments?|quotes?|replies|agreement|responses?|access|support|help|review|opinions?|an?|the|my|our)\b/i
const joint=/\b(consortium|collective (?:purchase|purchasing|decision)|jointly|co-?(?:create|design|write|host|author|produce)|work together|partner with|partners?|collaborat\w+|together with|in partnership|joint (?:project|venture|effort)|agreed upon|signed by|approved by|accepted by|reviewed by|consent from|permission from|reply from|agrees? to|sign[- ]off|must (?:sign|approve|agree|accept|confirm|attend|deliver)|confirmed (?:booking|date|place|venue|attendance)|independent (?:review|reviewer|test|verification)|attendees|participants|contributor[s]?)\b/i
const social=/\b(?:meet|speak|talk|work|arrange|organise|organize|host|run|launch|book|travel|plan|build|design|develop|test|create|deliver|schedule|make|coordinate|produce|record)\b.{0,100}\bwith (?:an?|the|my|our|other|several|two|local|someone|them|us|volunteers|people|households|friends|colleagues|residents|neighbours|[A-Z]\w+)\b/
const privateWork=/\b(?:alone|myself|independently|by myself|on my own|for my (?:own|eyes)|solo|only (?:my|our|the existing)|existing records|already (?:have|available|collected)|draft only|private (?:draft|copy|summary|notes?|outline)|without (?:involving|needing|asking|contacting|others)|no (?:outreach|contact|replies|approval) (?:is )?(?:needed|required))\b/i
const individual=/\b(?:summari[sz]e|reconcile|rewrite|list|review|audit|check|sort|classify|compare|calculate|estimate|extract|analyse|analyze|translate|proofread|edit|draw|sketch|draft|outline|write|compose|brainstorm|imagine|invent|rehearse|design|prepare|organise my|organize my|catalogue|compile|rank|research|explore|identify|assess|evaluate|summari[sz]ing|make (?:a|my)|create)\b/i
const ambiguity=/\b(?:not sure|unclear|undecided|might need|may need|whether (?:to|I|we)|if needed|maybe|possibly|either|or (?:just|ask|invite|hire|arrange|contact|involve)|help me (?:with|handle|sort out))\b/i

export function assess(goal:string,criterion:string):Dependency{
  const text=(goal+' '+criterion).trim()
  const outside=(why:string):Dependency=>({need:'outside',why})
  const solo=(why:string):Dependency=>({need:'solo',why})
  const unclear:Dependency={need:'unclear',why:'Does the result require someone else to provide, approve or do anything?'}
  if(ambiguity.test(text))return unclear
  if(privateWork.test(text)&&!action.test(criterion))return solo('You described work you can do independently.')
  if(action.test(criterion)||joint.test(criterion))return outside('Your success criterion points to another person’s contribution.')
  if(/^(?:draft|write|prepare|compose|proofread|edit|rewrite|review|translate)\b.{0,48}\b(?:message|invitation|letter|request|email|question|proposal|script|application)\b/i.test(goal))
    return solo('Preparing the material can be done before anyone replies.')
  if(action.test(text)||joint.test(text)||social.test(goal.charAt(0).toLowerCase()+goal.slice(1))||
     /\b(?:run|organise|organize|host|hold|arrange|convene|schedule)\b.{0,60}\b(?:meeting|session|workshop|event|conference|class|gathering|interview|group|visit)\b/i.test(text))
    return outside('The objective appears to involve a contribution, agreement or joint activity.')
  if(individual.test(goal)||/\b(?:my own|notes|summary|checklist|draft|inventory|outline|sketch|spreadsheet|report|brief|proof)\b/i.test(criterion))
    return solo('The requested preparation appears possible with your own material.')
  return unclear
}
