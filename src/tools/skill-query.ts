// Match the whole question. A lexical search result is never an execution grant.
export const question=(s:string)=>s.normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ').replace(/\s*\?$/u,'')

export function reportMatch<T extends {questions?:string[],reportUntil?:number}>(tools:T[],message:string,time:number){
  const q=question(message)
  const choices=tools.filter(t=>time<(t.reportUntil??0)&&t.questions?.some(s=>question(s)===q))
  return choices.length===1?choices[0]:undefined
}
