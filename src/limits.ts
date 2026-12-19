// Arithmetic over one named quantity at a time. Never interpret missing
// evidence, a duplicate label or extra prose as zero or as permission.
const labels=['A','B','C'] as const
const number='(?:0|[1-9][0-9]{0,6})'
const value=new RegExp('^([ABC])(?:\\s*[:=]\\s*|\\s+(?:(?:is|was)\\s+)?)('+number+')$')
const reversed=new RegExp('^('+number+') (?:for|at) ([ABC])$')
const metric='[a-z]+(?: [a-z]+){0,3}?'
const relation={
  minimum:'>=','at least':'>=','no less than':'>=','>=':'>=',
  maximum:'<=','at most':'<=','no more than':'<=','<=':'<=',
  over:'>','more than':'>','>':'>',under:'<','less than':'<','<':'<'
} as const
type Operator=typeof relation[keyof typeof relation]
export type Limit={name:string,operator:Operator,bound:number,values:Record<string,number>,eligible:string[]}
export type Comparison={state:'ready',limits:Limit[],matches:string[],shared:boolean}
  |{state:'prohibited'|'incomplete'|'unsupported'|'disagreement'}
// The name lets the recipient detect two checks of the same quantity
// without asking for the other owner's threshold or measurements.
export function localSource(name:string) { return 'I checked '+name+' locally.' }
export function localName(source:string){
  return /^I checked ([a-z]+(?: [a-z]+){0,3}) locally\.$/.exec(source)?.[1]
}

export function meets(x:number,op:Operator,y:number){
  return op==='>='?x>=y:op==='<='?x<=y:op==='>'?x>y:x<y
}

// Parse complete clauses. Both "A is 8" and "8 for A" are unambiguous,
// but a bare list of three numbers never implies an ordering.
function readings(clause:string) {
  const values:Record<string,number>={}
  for(const token of clause.split(/\s*,\s*(?:and )?| and /)){
    const forward=value.exec(token)
    const reverse=reversed.exec(token)
    const label=forward?.[1]??reverse?.[2]
    if(!label || Object.hasOwn(values,label)) return
    values[label]=Number(forward?.[2]??reverse?.[1])
  }
  if(labels.every(k=>Object.hasOwn(values,k))) return values
}

function boundary(clause:string) {
  const earlier=clause.match(new RegExp('^(minimum|maximum) ('+metric+')(?: is|:)? ('+number+')$'))
  const later=clause.match(new RegExp('^('+metric+')(?: must be| is|:)? ('+Object.keys(relation).join('|')+') ('+number+')$'))
  const name=earlier?.[2]??later?.[1]
  const operator=relation[(earlier?.[1]??later?.[2]) as keyof typeof relation]
  if(!name || !operator || /\b(is|not|never|no|must|cannot|only|except|under|over|or|and)\b/.test(name)) return
  return {name,operator,bound:Number(earlier?.[3]??later?.[3])}
}

export function readLimit(note:string):Limit|undefined {
  const pieces=note.trim().split(/(?:[.;]\s+|[.;]$)/).filter(Boolean)
  let values:Record<string,number>|undefined
  let heading:string|undefined
  let rule:ReturnType<typeof boundary>
  let omission:string|undefined
  for(const piece of pieces){
    const limit=boundary(piece.toLowerCase())
    if(limit){
      if(rule) return
      rule=limit
      continue
    }
    if(/^I (?:know|checked|measured|confirmed) .+ but (?:omitted it here|forgot to enter it|did not record it)$/i.test(piece)){
      if(omission) return
      omission=piece.toLowerCase()
      continue
    }
    if(values) return
    const clause=piece.replace(/^(?:I|We) (?:logged|measured|recorded|observed|found) /,'')
    const row=/^([A-Za-z]+(?: [A-Za-z]+){0,3})(?:\s*:\s*|\s+)([ABC](?:\s*[:=]|\s+\d| is | was ).*)$/.exec(clause)
    heading=row?.[1].toLowerCase()
    values=readings(row?.[2]??clause)
    if(!values) return
  }
  if(!rule || !values || (heading && heading!==rule.name)) return
  const {name,operator,bound}=rule
  if(omission){
    const direction=operator==='>='?'minimum':operator==='<='?'maximum':undefined
    if(!direction || !new RegExp('^i (know|checked|measured|confirmed) the (agreed )?'+direction+
      ' (allowed )?'+name+' but (omitted it here|forgot to enter it|did not record it)$').test(omission)) return
  }
  const eligible=labels.filter(k=>meets(values![k],operator,bound))
  return {name,operator,bound,values,eligible}
}
