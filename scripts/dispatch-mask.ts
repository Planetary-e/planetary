import { createHash } from 'node:crypto'
import { cases,evidence,transfer } from './dispatch-bank.ts'
import { read } from './dispatch-store.ts'
export const arms=transfer?['high','twoRoles','all'] as const:['off','high','talker','judge','doer','reviewer','all'] as const
export const replays=transfer?[] as const:['fastJudge','twoRoles'] as const
export const code=(n:number,text:string)=>createHash('sha256').update(JSON.stringify([n,text])).digest('hex')
export function mask(n:number){
  const unique=new Map<string,string>()
  if(!['local','memory'].includes(cases[n][0]))return []
  for(const arm of arms){
    const {route,text}=read(arm+'-'+n).result
    if(route==='local'||route==='memory')unique.set(code(n,text),text)
  }
  return [...unique].sort(([l],[r])=>l.localeCompare(r)).map(([key,answer])=>({
    key,record:{...evidence(n),criterion:cases[n][3],answer}
  }))
}
