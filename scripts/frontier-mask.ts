import { randomBytes } from 'node:crypto'
import { mkdtempSync,readFileSync,writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { requireThat } from '../src/policy.ts'
import { natural,naturalHash } from './frontier-natural.ts'
import { digest } from './frontier-bank.ts'

const key=[] as {model:string,ids:string[]}[]
const masked=new Map<string,{n:number,proposal:string}>()
const salt=randomBytes(24).toString('hex')
const paths=process.argv.slice(2)
requireThat(paths.length===2)
for(const path of paths){
  const {model,hash,rows}=JSON.parse(readFileSync(path,'utf8'))
  requireThat(hash===naturalHash && rows.length===natural.length)
  const ids:string[]=[]
  for(const [i,r] of rows.entries()){
    requireThat(r.n===i+1)
    if(r.failure){ids.push('failure');continue}
    const proposal=r.output.proposal
    const id=digest([salt,r.n,proposal]).slice(0,12)
    ids.push(id)
    masked.set(id,{n:r.n,proposal})
  }
  key.push({model,ids})
}
const root=mkdtempSync(join(tmpdir(),'planetary-masked-'))
writeFileSync(join(root,'key.json'),JSON.stringify(key),{mode:0o600})
writeFileSync(join(root,'masked.json'),JSON.stringify(Object.fromEntries([...masked].sort())),{mode:0o600})
console.log(root)
