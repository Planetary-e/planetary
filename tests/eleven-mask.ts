// Grading side only. A complete private synthetic stream enters on stdin.
// Give only stdout to the grader. Keep the arm order on stderr until grading.
import {readFileSync} from 'node:fs'
import {randomInt,createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const updates=process.argv.includes('--updates')
const key=readFileSync(new URL(updates?'./eleven-updates-key.json':'./eleven-fresh-key.json',import.meta.url))
assert.equal(createHash('sha256').update(key).digest('hex'),updates?'a1e51c18a14824624158d736648602a87c699f43682d1acfaa68230108fd6d90':'502329d791f2cf5b8b707dacaf5afc2022b31537b97b6736520f7fb698f5b16d')
type Row={index:number,owner:number,arm:string,text?:string,steps:string[],input:number,output:number,ms:number}
const rows:Row[]=readFileSync(0,'utf8').trim().split('\n').map(s=>JSON.parse(s))
assert.equal(rows.length,updates?20:24)
const masked=[],order=[]
for(let owner=0;owner<(updates?2:4);owner++){
  for(let index=0;index<(updates?5:3);index++){
    const pair=rows.filter(r=>r.owner===owner&&r.index===index)
    assert.deepEqual(pair.map(r=>r.arm).sort(),['direct','personal'])
    if(randomInt(2))pair.reverse()
    masked.push({owner,turn:index+1,A:pair[0].text??'',B:pair[1].text??''})
    order.push(pair[0].arm)
  }
}
console.log(JSON.stringify(masked))
console.error(JSON.stringify({A:order}))
for(const arm of ['personal','direct']){
  for(const control of [false,true]){
    const sample=rows.filter(r=>r.arm===arm&&(r.owner===3)===control)
    if(!sample.length)continue
    const sum=(field:'input'|'output'|'ms')=>sample.reduce((s,r)=>s+r[field],0)
    console.error(JSON.stringify({arm,control,n:sample.length,calls:sample.flatMap(r=>r.steps).length,
      input:sum('input'),output:sum('output'),ms:Math.round(sum('ms'))}))
  }
}
