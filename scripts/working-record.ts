// Reconstruct case grades and resource totals only after masked grading.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { requireThat } from '../src/policy.ts'
import { hash,cases } from './working-bank.ts'
import { methods,score,type Results,type Costs } from './working-score.ts'

const [root]=process.argv.slice(2)
const read=(name:string)=>JSON.parse(readFileSync(join(root,name+'.json'),'utf8'))
const grades:string[]=read('grades')
const masked=read('masked')
requireThat(grades.length===cases.length && masked.length===cases.length)
for(const [i,g] of grades.entries()) requireThat(masked[i].n===i+1 && masked[i].drafts.length===g.length &&
  (i<18?/^[BJAPV]*$/:/^[SVAP]*$/).test(g))
const gates={none:'N',clear:'C',unknown:'U',objective:'O',approach:'R'}
type Row=Costs & {n:number,arm:string,state:string,id:string,gate:keyof typeof gates}
const key:Row[]=read('key')
requireThat(key.length===methods.length*cases.length)
const results={} as Results['results']
for(const arm of methods){
  const rows=key.filter(r=>r.arm===arm)
  requireThat(rows.length===cases.length)
  const result={grades:'',gates:'',calls:0,input:0,output:0,ms:0,bytes:0}
  for(const [i,r] of rows.entries()){
    requireThat(r.n===i+1 && Object.hasOwn(gates,r.gate))
    const index=r.id.charCodeAt(0)-97
    requireThat(r.state==='draft'?/^[a-z]$/.test(r.id) && index<grades[i].length:
      !r.id && ['hold','failure'].includes(r.state))
    result.grades+=r.state==='hold'?'H':r.state==='failure'?'F':grades[i][index]
    result.gates+=gates[r.gate]
    for(const k of ['calls','input','output','bytes','ms'] as const){
      requireThat(Number.isSafeInteger(r[k]) && r[k]>=0)
      result[k]+=r[k]
    }
  }
  results[arm]=result
}
score({hash,results})
console.log(JSON.stringify({hash,results},null,2))
