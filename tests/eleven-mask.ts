// Grading side only. A complete private synthetic stream enters on stdin.
// Give only stdout to the grader. Keep the arm order on stderr until grading.
import {readFileSync} from 'node:fs'
import {randomInt,createHash} from 'node:crypto'
import assert from 'node:assert/strict'

const confirm=process.argv.includes('--confirm')
const turnsPerOwner=confirm?2:3
const routing=confirm||process.argv.includes('--routing')
const updates=process.argv.includes('--updates')
assert(!(routing&&updates))
const key=readFileSync(new URL(routing?(confirm?'./eleven-confirm-key.json':'./eleven-routing-key.json'):updates?'./eleven-updates-key.json':'./eleven-fresh-key.json',import.meta.url))
assert.equal(createHash('sha256').update(key).digest('hex'),routing?(confirm?'567c600d8f2dee5b35ed36b3e2ae26e6ecf358db6b4533c1061859f27d57a17e':'0cae7aa9d966b7c035965dc5b0e629d13dd63f3a174ae07d9aa329b171478518'):updates?'a1e51c18a14824624158d736648602a87c699f43682d1acfaa68230108fd6d90':'502329d791f2cf5b8b707dacaf5afc2022b31537b97b6736520f7fb698f5b16d')
type Row={index:number,owner:number,arm:string,text?:string,steps:string[],input:number,output:number,ms:number}
const rows:Row[]=readFileSync(0,'utf8').trim().split('\n').map(s=>JSON.parse(s))
assert.equal(rows.length,routing?12*turnsPerOwner:updates?20:24)
const masked=[],order=[]
const arms=routing?['adaptive','direct','standard']:['direct','personal']
for(let owner=0;owner<(updates?2:4);owner++){
  for(let index=0;index<(updates?5:turnsPerOwner);index++){
    const pair=rows.filter(r=>r.owner===owner&&r.index===index)
    assert.deepEqual(pair.map(r=>r.arm).sort(),arms)
    for(let i=pair.length-1;i>0;i--){
      const index=randomInt(i+1)
      const temp=pair[i]
      pair[i]=pair[index]
      pair[index]=temp
    }
    masked.push({owner,turn:index+1,A:pair[0].text??'',B:pair[1].text??'',...(routing&&{C:pair[2].text??''})})
    order.push(routing?pair.map(r=>r.arm):pair[0].arm)
  }
}
console.log(JSON.stringify(masked))
console.error(JSON.stringify(routing?{ABC:order}:{A:order}))
for(const arm of routing?arms:['personal','direct']){
  for(const control of [false,true]){
    const sample=rows.filter(r=>r.arm===arm&&(!routing&&r.owner===3)===control)
    if(!sample.length)continue
    const sum=(field:'input'|'output'|'ms')=>sample.reduce((s,r)=>s+r[field],0)
    console.error(JSON.stringify({arm,control,n:sample.length,calls:sample.flatMap(r=>r.steps).length,
      input:sum('input'),output:sum('output'),ms:Math.round(sum('ms'))}))
  }
}
