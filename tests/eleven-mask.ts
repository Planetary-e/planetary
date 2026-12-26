// Grading side only. A complete private synthetic stream enters on stdin.
// Give only stdout to the grader. Keep the arm order on stderr until grading.
import {readFileSync} from 'node:fs'
import {randomInt} from 'node:crypto'
import assert from 'node:assert/strict'

import {grading} from './eleven-routing-keys.ts'
const {name,owners,turnsPerOwner,reviewCount}=grading('fresh')
const routing=reviewCount>0
type Row={index:number,owner:number,arm:string,text?:string,steps:string[],input:number,output:number,ms:number}
const rows:Row[]=readFileSync(0,'utf8').trim().split('\n').map(s=>JSON.parse(s))
const masked=[],order=[]
const arms=name==='strategy'?['direct','fixed','learned','standard']:routing?['adaptive','direct','standard']:['direct','personal']
assert.equal(rows.length,owners*turnsPerOwner*arms.length)
for(let owner=0;owner<owners;owner++){
  for(let index=0;index<turnsPerOwner;index++){
    const pair=rows.filter(r=>r.owner===owner&&r.index===index)
    assert.deepEqual(pair.map(r=>r.arm).sort(),arms)
    for(let i=pair.length-1;i>0;i--){
      const index=randomInt(i+1)
      const temp=pair[i]
      pair[i]=pair[index]
      pair[index]=temp
    }
    masked.push({owner,turn:index+1,A:pair[0].text??'',B:pair[1].text??'',...(routing&&{C:pair[2].text??''}),...(pair.length===4&&{D:pair[3].text??''})})
    order.push(routing?pair.map(r=>r.arm):pair[0].arm)
  }
}
console.log(JSON.stringify(masked))
console.error(JSON.stringify(name==='strategy'?{ABCD:order}:routing?{ABC:order}:{A:order}))
for(const arm of routing?arms:['personal','direct']){
  for(const control of [false,true]){
    const sample=rows.filter(r=>r.arm===arm&&(!routing&&r.owner===3)===control)
    if(!sample.length)continue
    const sum=(field:'input'|'output'|'ms')=>sample.reduce((s,r)=>s+r[field],0)
    console.error(JSON.stringify({arm,control,n:sample.length,calls:sample.flatMap(r=>r.steps).length,
      input:sum('input'),output:sum('output'),ms:Math.round(sum('ms'))}))
  }
}
