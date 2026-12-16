import { fresh,vetoPairs } from './correction-bank.ts'
import { answers } from './correction-responses.ts'
import { digest } from './frontier-bank.ts'
import { requireThat } from '../src/policy.ts'

requireThat(digest([fresh,vetoPairs])==='d9dd02fc4aaeb5116cf3e50f5c1d4cfa0e2a9f50c16a008204222445f2945132')
function naturalCase(i:number,veto?:string){
  const c=fresh[i]
  const [a,b]=answers('notes',i)
  return {objective:c.goal+' Success criterion: '+c.criterion,
    knowledge:[c.a,...(a?[a]:[]),...(veto?[veto]:[]),[c.b,b].filter(Boolean).join(' ')]}
}
export const natural=[...fresh.map((_,i)=>naturalCase(i)),...vetoPairs.map(({index,veto})=>naturalCase(index,veto))]
export const naturalHash=digest(natural)
requireThat(naturalHash==='a0448bc23fe54e68d21215cb0477333647c6fcc2bf3be6f74e09acd3722dd75c')
