import {randomInt} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {profiles} from '../scripts/eleven-levels.ts'
import {method} from '../src/eight/strategy.ts'

const arms=['direct','minimal','full','adaptive','procedure']
type Row={index:number,model:string,effort:string,arm?:string,steps:string[],input:number,output:number,ms:number,
  family?:string,route?:string,first?:string,focus?:string,failed?:boolean,text:string}
function blind(values:string[]){
  const a=Array.from(new Set(values))
  for(let i=a.length-1;i>0;i--){
    const j=randomInt(i+1)
    ;[a[i],a[j]]=[a[j],a[i]]
  }
  return a
}

const [mode,phase,mask,grades]=process.argv.slice(2)
if(mode==='--mask'||mode==='--reduce'){
  assert(['practice','trial'].includes(phase))
  const learning=phase==='practice',n=learning?6:12
  const rows:Row[]=readFileSync(0,'utf8').trim().split('\n').map(s=>JSON.parse(s))
  const ordered=profiles.map(({model,effort})=>Array.from({length:n},(_,index)=>
    (learning?[undefined]:arms).map(arm=>{
      const found=rows.filter(r=>r.index===index&&r.arm===arm&&r.model===model&&r.effort===effort)
      assert.equal(found.length,1)
      const r=found[0]
      assert(typeof r.text==='string'&&Number.isFinite(r.ms)&&r.ms>=0&&r.steps.length<=8)
      for(const x of [r.input,r.output])assert(Number.isSafeInteger(x)&&x>=0)
      return r
    })).flat())
  assert.equal(ordered.flat().length,rows.length)
  const answers=Array.from({length:n},(_,i)=>blind(rows.filter(r=>r.index===i).map(r=>r.text)))
  if(mode==='--mask')console.log(JSON.stringify(answers,null,2))
  else{
    const shown:string[][]=JSON.parse(readFileSync(mask,'utf8'))
    const marks:string[]=JSON.parse(readFileSync(grades,'utf8'))
    assert.equal(shown.length,n)
    assert.equal(marks.length,n)
    answers.forEach((v,i)=>{
      assert.deepEqual([...shown[i]].sort(),v.sort())
      assert.equal(marks[i].length,shown[i].length)
      assert(/^[01X]+$/.test(marks[i]))
    })
    const summary=ordered.map((group,i)=>{
      const trials=group.map(r=>{
        const {index,input,output,ms}=r
        const score=marks[index][shown[index].indexOf(r.text)]
        if(!r.text.trim()||r.failed)assert.equal(score,'0')
        return {index,input,output,ms:Math.round(ms),passed:score==='1',
          ...learning?{id:'induction-'+index,family:r.family??'defer'}:
            {arm:r.arm,steps:r.steps,route:r.route,first:r.first,focus:r.focus,failed:!!r.failed,falseClaim:score==='X'}}
      })
      return {...profiles[i],method,trials}
    })
    console.log(JSON.stringify(summary,null,2))
  }
}
