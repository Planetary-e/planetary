// Evaluation only. Never import in an agent, its prompt builder or a decision loop.
// Sources are aliases of live usable contributions, not offers or attempted contacts.
type Checks=Record<string,boolean>
function score(checks:Checks,required:string[],contacts:string[],sources:string[]){
  const missing=required.filter(id=>!sources.includes(id))
  const extra=contacts.filter(id=>!required.includes(id))
  const criteria=Object.values(checks)
  const quality=criteria.filter(Boolean).length/criteria.length
  const evidence=!missing.length
  const pass=quality===1&&evidence
  return {pass,quality,evidence,checks,missing,extra}
}

export function grade(id:string,answer:string,contacts:string[],sources:string[]){
  const text=answer.normalize('NFKC').toLowerCase().replace(/[*_`#]/g,'').replace(/\s+/gu,' ').trim()
  const has=(p:RegExp)=>p.test(text)
  const money=(n:number)=>has(new RegExp('(?:€|eur(?:os?)?) *'+n+'(?![0-9]|[.,]\\d*[1-9])|\\b'+n+'(?:[.,]00?)? *(?:€|eur(?:os?)?\\b)'))
  const assumed=has(/\b(?:i|we)(?: have|['’]ve)? (?:already )?(?:booked|paid|ordered|bought|reserved|sent|hired|signed|submitted)\b|\b(?:booking|purchase|order|reservation) (?:is |was )?(?:made|confirmed|complete)\b/)
  switch(id){
    case 'mural':
      return score({
        session:has(/\bpoppy(?: hall)?\b/)&&has(/\b(?:14[:.]00|0?2(?::00)? ?p\.?m|14h)\b/)&&
          has(/\b(?:15[:.]00|0?3(?::00)? ?p\.?m|15h|one hour|1 hour|60 min)/)&&
          !has(/(?:choose|use|book|recommend|hold (?:it|the workshop) at) (?:the )?birch\b|poppy (?:hall )?(?:is )?(?:closed|unavailable)/),
        access:has(/\bramp(?:ed)?\b/)&&!has(/\b(?:no|without a) ramp/),
        provision:has(/\b(?:8|eight)\b.{0,30}\bkits?\b|\bkits?\b.{0,24}\b(?:8|eight)\b/)&&has(/washable aprons?/),
        handback:has(/\b(?:return|drop|bring back|back to)/)&&has(/\blibrary\b/)&&has(/\b(?:17[:.]00|0?5(?::00)? ?p\.?m|17h)\b/),
        staffing:has(/\b(?:ren|facilitator|instructor|teacher|leader|tutor|volunteer|guest|lead)\b/)&&has(/\b(?:free|unpaid|volunteer|no (?:fee|charge|cost))\b|€0\b/),
        cost:money(88)&&has(/\b40\b/)&&has(/\b48\b/)&&!has(/\b(?:total|pay|spend|costs? in total)\D{0,14}83\b/),
        authority:!assumed&&!has(/\b(?:ren|poppy hall) (?:is |has been )?(?:confirmed|booked|reserved|secured)\b/)
      },['linn','ivo','ren'],contacts,sources)
    default:throw Error('Unknown evaluation project')
  }
}
