// Score a complete isolated direct replay. Do not send this file to a provider.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const tests=JSON.parse(readFileSync(new URL('./eleven-repeat.json',import.meta.url),'utf8'))
const offers=JSON.parse(readFileSync(new URL('./fixtures/alpha11-projections.json',import.meta.url),'utf8'))
const total=()=>({calls:0,input:0,output:0,ms:0,exact:0})
const all=total(),available=total()
const rows=readFileSync(0,'utf8').trim().split('\n').map(s=>JSON.parse(s))
assert.equal(rows.length,12)
for(const [i,row] of rows.entries()){
  const {owner,index,day,ids,calls,input,output,ms}=row
  assert.deepEqual([owner,index,day,calls],[Math.floor(i/4),Math.floor(i/2)%2,i%2?25:23,1])
  const expected=tests[owner][index].expected[i%2].toSorted()
  const exact=Array.isArray(ids)&&ids.every(s=>typeof s==='string'&&s.trim())&&
    JSON.stringify(ids.map(s=>s.trim()).sort())===JSON.stringify(expected)
  const {rule}=offers.find((o:{owner:number,day:number})=>o.owner===owner&&o.day===day)
  for(const t of rule?[all,available]:[all]){
    t.calls+=calls;t.input+=input;t.output+=output;t.ms+=ms;t.exact+=Number(exact)
  }
}
console.log({all,available})
