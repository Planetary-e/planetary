import type { Draft } from './reasoning.ts'
import type { Note } from './contract.ts'

// A narrow factual check on the supplied sources, never a proof of the plan.
// Amounts are comparable only in the same dimension. Unknown units, rates,
// approximations, ranges and scoped rankings need a person to interpret them.
type Measure={unit:string,value:number,qualified:boolean}
type Reference={id:string,name?:string,measures:Measure[]}
const units=[
  ['places','seats?|places?|people|persons?|attendees|participants?|visitors?|guests?'],
  ['days','days?'],['weeks','weeks?'],['hours','hours?|hrs?'],['minutes','minutes?|mins?'],
  ['litres','liters?|litres?|l'],['kg','kg|kilograms?'],['km','km|kilometers?|kilometres?'],
  ['pages','pages?'],['units','units?'],['%','percent'],['EUR','euros?|eur']
]
const qty=new RegExp('(?<![\\p{L}\\d_])(?:(€|eur)\\s*)?(\\d[\\d.,]*\\d|\\d)(?:\\s*[- ]?\\s*('+
  units.map(u=>u[1]).join('|')+')\\b|\\s*(%)|(?=[^\\p{L}\\d_]|$))','giu')
const mixed=/\b(?:about|roughly|approximately|around|estimated?|nearly|over|under|up to|at most|at least|more than|less than|between|not|except|excluding|including|minimum|maximum)\s*(?:of\s*)?$|[+\-−~≈<>≤≥/–]$/i
function measures(text:string){
  const found:Measure[]=[]
  for(const m of text.matchAll(qty)){
    const before=text.slice(0,m.index).trimEnd()
    const after=text.slice(m.index+m[0].length).trimStart()
    const capacity=/\b(?:capacity(?:\s+of)?|accommodates?|holds?|seats?|fits?|hosts?|room for)\s*[(=:]?$/i.test(before)
    const raw=m[3]
    const unit=m[1]?'EUR':m[4]?'%':raw?units.find(([,pattern])=>new RegExp('^(?:'+pattern+')$','i').test(raw))?.[0]:capacity?'places':undefined
    if(!unit)continue
    const exact=/^(?:\d{1,8}|\d{1,3},\d{3})$/.test(m[2])
    const qualified=!exact||mixed.test(before)||/^(?:per\b|each\b|to\s+\d|[\/+–]|-\s*\d)/i.test(after)
    found.push({unit,value:exact?Number(m[2].replace(',','')):NaN,qualified})
  }
  return found
}

// Treat short initial labels as possible entity anchors, not identities.
// Repeated words and multiple named alternatives keep the check conservative.
function reference(note:Note):Reference{
  const name=note.text.match(/^(?:The\s+)?([\p{Lu}][\p{L}]{2,})\b/u)?.[1]?.toLowerCase()
  return {id:note.id,name,measures:measures(note.text)}
}
const comparative=/\b(more|fewer|larger|smaller|higher|lower|longer|shorter|cheaper|less)\b[^.!?]*?\bthan\b/i
const proposal=/^(?:print|create|design|write|build|draft|prepare|propose|plan|test|collect)\b/i
const ranking=/\b(largest|biggest|highest|greatest|longest|furthest|smallest|lowest|fewest|least|shortest|cheapest|most|fastest)\b/i
function dimension(text:string){
  if(/\b(?:capacity|seats?|places?|crowd|audience|visitors?|attendees|participants?|people|guests?)\b/i.test(text))return 'places'
  if(/\b(?:cheapest|cheaper|cost|price|deposit|fee|expense|expensive|cash|budget)\b/i.test(text))return 'EUR'
  return units.find(([,pattern])=>new RegExp('\\b(?:'+pattern+')\\b','i').test(text))?.[0]
}
function values(refs:Reference[],unit:string){
  return refs.flatMap(r=>r.measures.filter(x=>x.unit===unit))
}

// Only explicit small integer expressions. No string evaluation and no
// interpretation of date ranges, money formats, rates or unrelated amounts.
function arithmetic(line:string){
  const words=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve']
  const result=/^(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d{1,6})\s+(?:more|fewer|less|extra)\b[^()]{0,150}\((\d{1,6})\s+(plus|minus|times)\s+(\d{1,6})\)/i.exec(line)
  const equation=/(?<![\w,.\-])(\d{1,6})\s+(plus|minus|times|[+\-*×])\s+(\d{1,6})\s*(?:=|equals)\s*(-?\d{1,12})(?![\w,]|[.]\d)/i.exec(line)
  if(!result&&!equation)return
  const [a,op,b,claimed]=result?[result[2],result[3],result[4],result[1]]:equation!.slice(1)
  const answer=words.includes(claimed.toLowerCase())?words.indexOf(claimed.toLowerCase()):Number(claimed)
  const value=/^(plus|\+)$/i.test(op)?Number(a)+Number(b):/^(minus|-)$/i.test(op)?Number(a)-Number(b):Number(a)*Number(b)
  if(value!==answer)return 'Check the arithmetic. '+a+' '+op+' '+b+' equals '+value+'.'
}

export function ground(draft:Draft,notes:Note[]):{warnings:string[],sources:string[],blocked:boolean}{
  const refs=notes.filter(n=>n.state==='confirmed'&&!n.claim).map(reference)
  const sources=new Set<string>(),warnings=new Set<string>()
  let blocked=false
  function flag(reason:string,used:Reference[],hold=true){
    warnings.add(reason)
    for(const ref of used)sources.add(ref.id)
    if(hold)blocked=true
  }
  for(const line of [draft.strategy,...draft.tasks]){
    const issue=arithmetic(line)
    if(issue)flag(issue,[])
    // Distinguish proposed actions and targets from assertions of existing facts.
    if(line.endsWith('?')||/^(?:verify|ask|find|request|check|confirm|target|aim|seek|investigate|estimate|compare)\b/i.test(line))continue
    const words=new Set(line.toLowerCase().match(/\p{L}+/gu))
    const named=refs.filter(r=>r.name&&words.has(r.name))
    const claims=measures(line)
    const pair=line.match(comparative)
    for(const claim of claims){
      const {unit,value,qualified}=claim
      const pool=(named.length?named:refs).filter(r=>values([r],unit).length)
      const known=values(pool,unit)
      if(qualified||known.some(m=>m.qualified)){
        flag('Check the units, bounds and conditions for '+unit+' before relying on this figure.',pool,false)
      }else if(!known.some(m=>m.value===value)){
        flag('The selected sources do not support '+value+' '+unit+' for this claim.',pool.length?pool:named,!proposal.test(line))
      }else if(named.length>1||named.length===1&&known.some(m=>m.value!==value)){
        flag('Several values or alternatives are in play. Check which '+unit+' figure applies.',pool,false)
      }
    }
    const match=pair??line.match(ranking)
    if(!match||/\b(?:not|never|avoid|except|exclude|neither)\b/i.test(line))continue
    if(/\bat\s+(?:most|least)\b/i.test(line))continue
    const metric=dimension(line.slice(match.index).split(/[,.(]|\s(?:at|with)\s/i)[0])??dimension(line)
    const candidates=[...new Set((claims.length?claims:named.flatMap(x=>x.measures)).map(x=>x.unit))]
    const unit=metric??(candidates.length===1?candidates[0]:undefined)
    if(!unit||/^(?:most|least)$/i.test(match[1])&&!metric)continue
    // The owner's resource ceiling can support a factual claim. It is
    // never an alternative quote in a ranking.
    const pool=(pair?named:refs).filter(r=>r.id!=='ledger'&&values([r],unit).length)
    const all=values(pool,unit)
    // An explicit pair is only comparable when each label is on its own side.
    const left=pair?named.filter(r=>line.toLowerCase().indexOf(r.name!)<pair.index!):named
    const right=pair?named.filter(r=>line.toLowerCase().indexOf(r.name!)>=pair.index!+pair[0].length):[]
    const chosen=values(left,unit)
    if(!pool.includes(left[0])||pool.length<2||claims.some(x=>x.qualified)||chosen.length!==1||left.length!==1||named.length!==(pair?2:1)||
      (pair&&right.length!==1)||all.some(x=>x.qualified)||pool.length!==all.length||
      /\b(?:among|within|accessible|eligible|available|suitable|per|excluding|including|only|under|affordable)\b/i.test(line)){
      flag('Check the comparison of '+unit+' manually. Comparable alternatives or conditions are unclear.',pool,false)
      continue
    }
    const smallest=/^(?:smallest|lowest|fewest|least|shortest|cheapest|fastest|cheaper|lower|shorter|fewer|smaller|less)$/i.test(match[1])
    const extreme=(smallest?Math.min:Math.max)(...all.map(x=>x.value))
    if(chosen[0].value!==extreme||pair&&all.every(x=>x.value===extreme)){
      flag('Review the ranking. The named source lists '+chosen[0].value+' '+unit+
        ' and another lists '+extreme+' '+unit+'.',pool)
    }
  }
  return {warnings:[...warnings],sources:[...sources],blocked}
}

export function numbers(input:{criterion:string,deliverable:string,notes:string[]}){
  return ground({mode:'proceed',strategy:input.deliverable,criterion:input.criterion,tasks:[],gap:'',question:''},
    input.notes.map((text,i)=>({text,id:String(i),source:'',until:Infinity,state:'confirmed'})))
}
