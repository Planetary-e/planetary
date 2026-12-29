import type {Instance,SoftwareBook} from '../eight/software.ts'

// Match the whole question. A lexical search result is never an execution grant.
export const question=(s:string)=>s.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ').replace(/\s*\?$/u,'')

export function reportMatch<T extends {questions?:string[],reportUntil?:number}>(tools:T[],message:string,time:number){
  const q=question(message)
  const choices=tools.filter(t=>time<(t.reportUntil??0)&&t.questions?.some(s=>question(s)===q))
  return choices.length===1?choices[0]:undefined
}

// Candidate lookup only. Do not send project labels or owner phrases to an
// embedding service. Names, host descriptions and approved wording are data.
const synonyms:Record<string,string>=Object.fromEntries([
  ['studio','estudio'],['hour','hours','horas','hora'],['shift','shifts','turnos','turno'],
  ['balance','remaining','available','left','saldo','disponibles','quedan','restantes'],
  ['boat','boats','barco','barcos','embarcaciones','embarcación'],
  ['standings','ranking','ranks','rank','clasificación','posiciones'],
  ['leading','fastest','ahead','leader','leads','lidera','primero','primera','ganando']
].flatMap(([word,...alternatives])=>alternatives.map(k=>[k,word])))
function terms(text:string){
  return new Set((question(text).match(/[\p{L}\p{N}]+/gu)??[])
    .filter(w=>w.length>=4&&!['what','which','when','could','would','this','that','have','much','many','show','from','with','about','cuál','para','cuánto','cuántas','please'].includes(w))
    .map(w=>Object.hasOwn(synonyms,w)?synonyms[w]:w))
}
export function lookup(book:SoftwareBook,message:string,now:number){
  const words=terms(message)
  const rows=[book,...book.others??[]].flatMap(({active:t})=>{
    if(!t||t.disabled||t.restored||t.until<=now)return []
    const app=book.personal?.find(p=>p.installed===t.id)
    const purpose=app?.purpose??t.skill?.phrase??t.routine?.formula??t.program.name
    const keys=terms([t.program.name,purpose,...t.questions??[],...Object.keys(t.program.fields)].join(' '))
    const hits=[...words].filter(w=>keys.has(w))
    const exact=reportMatch([t],message,now)!==undefined
    const score=exact?100:hits.length
    if(message&&score===0)return []
    return [{tool:t,purpose,hits,score,exact}]
  })
  return rows.sort((a,b)=>b.score-a.score).slice(0,3)
}

// Suggest a local read when there is overlap, but never substitute it. The
// owner can deliberately pick the approved question or continue as usual.
export function candidateReport(book:SoftwareBook,message:string,now:number):Instance|undefined{
  if(message.length>180||!message.trim().endsWith('?')||/[\d\n\t]/u.test(message))return
  const [first,second]=lookup(book,message,now)
  if(!first||first.exact||first.score<2||first.score===second?.score)return
  const t=first.tool
  return t.questions?.length&&t.reportUntil&&t.reportUntil>now?t:undefined
}

export function libraryQuestion(message:string){
  const q=question(message)
  if(['what have you learned to do for me','what tools have you created','which applications are you using','what can you do in this project'].includes(q))return 'project'
  if(['which of my tools need maintenance','which apps need attention'].includes(q))return 'attention'
}
