import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync} from 'node:fs'
import {days,reference} from '../dialogue/cases.ts'
import {extraction} from '../dialogue/grade.ts'
import {permission,vault} from '../dialogue/store.ts'
import {cost,open} from './inference.ts'
import {fresh} from './fresh.ts'
import {fingerprint} from './fingerprint.ts'

assert.deepEqual(process.argv.slice(2),['--synthetic-local'])
const dir=mkdtempSync('/private/tmp/planetary-effort-')
console.log('Synthetic metrics only',dir)
const meter=cost(),results=[],protocol=fingerprint('effort')
for(const [i,episode] of fresh.entries()){
  const gold=reference(episode),worker=await open('medium')
  const book=vault('synthetic-'+i)
  const writes=[]
  try{
    for(const [j,text] of episode.turns.entries()){
      const {check}=permission(days[j])
      check()
      book.save(text,days[j])
      const prior=book.read(days[j]),newMessage=prior.pop()!
      const claim=await worker.write('write',{prior,newMessage},check,meter)
      writes.push({...extraction(claim,gold[j]),invalid:!claim})
    }
  }finally{await worker.close();book.close()}
  results.push(writes)
  writeFileSync(dir+'/'+(i+1)+'.json',JSON.stringify({protocol,meter,results})+'\n',{flag:'wx',mode:0o600})
  console.log('Owners complete',i+1,meter)
}
