import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { requireThat } from '../src/policy.ts'
import { cases,hash } from './working-bank.ts'
import { summary,type Study,type Run } from './field-score.ts'
const data:Study={hash,results:{}}
for(const root of process.argv.slice(2)){
  const read=(name:string)=>JSON.parse(readFileSync(join(root,name+'.json'),'utf8'))
  const {key,hash:stamp,pairedStats,transferStats}=read('key')
  const grades:string[]=read('grades'), masked=read('masked')
  requireThat(hash===stamp && Array.isArray(grades) && grades.length===cases.length && masked.length===cases.length)
  for(const [i,g] of grades.entries())requireThat(typeof g==='string' && masked[i].n===i+1 && masked[i].drafts.length===g.length &&
    (i<18?/^[BJAPV]*$/:/^[SVAP]*$/).test(g))
  if(pairedStats){requireThat(!data.pairedStats);data.pairedStats=pairedStats}
  if(transferStats){requireThat(!data.transferStats);data.transferStats=transferStats}
  for(const [arm,r] of Object.entries(key) as [string,Run & {ids:string[]}][]){
    requireThat(!Object.hasOwn(data.results,arm))
    const {ids,...rest}=r
    requireThat(Array.isArray(ids) && ids.length===cases.length)
    const codes=ids.map((id,i)=>{
      if(['H','F','-'].includes(id))return id
      const j=id.charCodeAt(0)-97
      requireThat(/^[a-z]$/.test(id) && j<grades[i].length)
      return grades[i][j]
    })
    data.results[arm]={...rest,grades:codes.join('')}
  }
}
summary(data)
console.log(JSON.stringify(data,null,2))
