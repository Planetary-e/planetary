// The Reviewer can ask for a different draft. It never authorizes an action.
// Keep the existing short selection path for closed choices.
export function labeledChoice(goal:string){
  return /\bA\s*[,/]\s*B\s*,?\s*(?:or|and|o|y|[,/])\s*C\b/iu.test(goal)
}

export const deliver=' Deliver the finished answer in proposal. For writing supply the actual words. For procedures choose a method. Specify who does what in order, how to use the resources and check success. Work out required allocations, examples and exceptions yourself. Propose new rules, never new facts. Check all constraints. Stop if withdrawn. Ask only for essential missing facts.'

export const inspectDraft=' Read proposal alone as the deliverable. Can someone follow it without designing the missing steps? Revise a paraphrase, a promise to solve, directions to write instead of the requested text, or a rule that names a condition but never defines it. Identify the missing operation in feedback. Do not penalize short complete answers, faithful quotations, supported refusals or valid alternative approaches.'

const words=(s:string)=>s.toLowerCase().normalize('NFKC').match(/[\p{L}\p{N}]+/gu)??[]
const artifact=/^(?:please |por favor )?(?:write|draft|compose|redacta|escribe|escribir|redactar)\b/iu
const meta=/^(?:please |por favor )?(?:write|draft|compose|redacta|escribe|escribir|redactar)\s+(?:(?:the|a|an|un|una|el|la)\s+)?(?:\w+\s+){0,2}(?:sign|message|line|note|poem|riddle|email|letter|text|caption|invitation|dialogue|story|mensaje|nota|texto|carta|cartel|invitación)\b/iu
const unresolved=/\b(?:with|include|provide|ensure|establish|define|using|con|incluye|establece) (?:a |an |the |una? )?(?:clear |specific |fair |defined |appropriate |concrete |explicit |shared |collective |suitable |simple |proper |effective |concreta |justa ){0,3}(?:win(?:ning)? condition|tie[ -]?break(?:er|ing rule)|tie rule|scoring (?:rule|system)|rota(?:tion)?|allocation method|solution|way to (?:help|verify|check)|m[eé]todo de reparto|condici[oó]n de victoria|regla de desempate)[.!]?$/iu
const halted=/\b(?:cancelled|canceled|withdrawn|revoked|refused|declined|cancelad[ao]|retirad[ao]|revocad[ao])\b|^(?:stop|halt|do not proceed|i (?:decline|will not proceed|cannot proceed))\b/iu
const material=/^(?:copy|quote|repeat|transcribe|reproduce|translate|extract|copia|repite|traduce|transcribe)\b/iu
const remedy='Supply the missing mechanism. Work through one concrete instance using the supplied constraints and state the actual result.'
const writing='Return the requested words themselves, ready to use. Do not describe what to write.'

// Do not try to turn a refusal or a withdrawal into a positive plan.
// Actual authorization is always checked independently by the workspace.
export function holdRevision(request:string,records:string[],draft:string){
  return halted.test(draft)||[request,...records].some(s=>
    /\b(?:cancelled|canceled|withdrawn|revoked|cancelad[ao]|retirad[ao]|revocad[ao])\b/iu.test(s))
}

// Labeling supplied facts is work even when it introduces no vocabulary.
// Suppress only the weak overlap signal. Literal echoes and explicit
// requests for a constructed mechanism still go through the normal checks.
function groupedFacts(request:string,draft:string){
  const normalized=request.normalize('NFKC').toLowerCase()
  if(!/\b(?:headings?|labels?|lines?|rows?|groups?|categories|columns?|lists?|encabezados?|etiquetas?|rótulos?|líneas?|filas?|grupos?|categorías|columnas?|listas?)\b/u.test(normalized))return false
  if(/\b(?:mechanism|solution|strategy|procedure|workflow|plan|schedule|system|rule|method|mecanismo|solución|estrategia|procedimiento|sistema|regla|método)\b/u.test(normalized))return false
  const lines=draft.split(/\r?\n/u)
  if(lines.length<2||lines.length>12)return false
  const labels=new Set<string>()
  const source=' '+words(request).join(' ')+' '
  for(const line of lines){
    const row=/^([^:]{1,60}):\s*(\S.*)$/u.exec(line.trim())
    if(!row)return false
    const label=words(row[1]).join(' ')
    const value=words(row[2])
    if(!label||labels.has(label)||!source.includes(' '+label+' ')||!value.length||
      !value.some(w=>w.length>2&&!label.split(' ').includes(w)&&source.includes(' '+w+' ')))return false
    labels.add(label)
  }
  return true
}

// High-confidence local check shared by team synthesis and personal review.
// A pass is silence, never proof that the answer is correct.
export function restatement(goal:string,records:string[],proposal:string):string|undefined{
  const request=goal.trim(),draft=proposal.trim()
  if(material.test(request)||labeledChoice(request)||holdRevision(request,records,draft)||draft.endsWith('?'))return
  const isWriting=artifact.test(request)
  if(isWriting&&meta.test(draft))return writing
  const answer=words(draft),objective=words(request)
  if(answer.length>=3&&answer.join(' ')===objective.join(' '))return isWriting?writing:remedy
  if(isWriting)return
  if(unresolved.test(draft)&&!/[;:=\d]|[.!?]\s/u.test(draft))return remedy
  // Restrict overlap to requests for a constructed solution. Reporting facts
  // and extracting an owner's exact wording can legitimately reuse everything.
  if(!/\b(?:plan|organize|arrange|design|invent|make|create|devise|coordinate|develop|propose|build|schedule|diseña|organiza|crea|planifica|prop[oó]n)\b/iu.test(request))return
  const content=new Set(answer.filter(w=>w.length>3))
  if(content.size<5)return
  const inputs=new Set([request,...records].flatMap(words))
  const added=[...content].filter(w=>!inputs.has(w))
  const repeatsStart=answer.slice(0,3).join(' ')===objective.slice(0,3).join(' ')
  if((added.length===0||repeatsStart&&added.length<=1)&&
    (repeatsStart||!groupedFacts(request,draft))&&
    !answer.some(w=>/^\d/u.test(w)&&!inputs.has(w)))return remedy
}
