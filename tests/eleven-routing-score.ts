// Grading only. Pass a private stream and separately recorded labels after
// blind grading, or replay the anonymized counters without a provider.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'

const confirm=process.argv.includes('--confirm')
const turnsPerOwner=confirm?2:3
const key=readFileSync(new URL((confirm?'./eleven-confirm-key.json':'./eleven-routing-key.json'),import.meta.url))
assert.equal(createHash('sha256').update(key).digest('hex'),(confirm?'567c600d8f2dee5b35ed36b3e2ae26e6ecf358db6b4533c1061859f27d57a17e':'0cae7aa9d966b7c035965dc5b0e629d13dd63f3a174ae07d9aa329b171478518'))
const review:boolean[]=JSON.parse(key.toString()).flatMap((p:{steps:{review:boolean}[]})=>p.steps.map(s=>s.review))
assert.equal(review.length,4*turnsPerOwner)
assert.equal(review.filter(x=>x===true).length,confirm?4:5)
const arms=['adaptive','direct','standard'] as const
type Arm=typeof arms[number]
type Entry={success:boolean,calls:number,judged:boolean,input:number,output:number,ms:number}
type Turn=Record<Arm,Entry>
type Row={owner:number,index:number,arm:Arm,steps:string[],input:number,output:number,ms:number,failed?:boolean}
function reduce(raw:string,order:Arm[][],grades:number[][]):Turn[]{
  const rows:Row[]=raw.trim().split('\n').map(s=>JSON.parse(s))
  assert.equal(rows.length,12*turnsPerOwner)
  assert.equal(order.length,4*turnsPerOwner)
  assert.equal(grades.length,4*turnsPerOwner)
  return review.map((_,i)=>{
    const sample=rows.filter(s=>s.owner===Math.floor(i/turnsPerOwner)&&s.index===i%turnsPerOwner)
    assert.deepEqual(sample.map(r=>r.arm).sort(),arms)
    assert.deepEqual([...order[i]].sort(),arms)
    assert.equal(grades[i].length,3)
    const result={} as Turn
    for(const arm of arms){
      const r=sample.find(s=>s.arm===arm)!
      const flag=grades[i][order[i].indexOf(arm)]
      assert(flag===0||flag===1&&!r.failed)
      result[arm]={success:!!flag,calls:r.steps.length,judged:r.steps.includes('judge'),
        input:r.input,output:r.output,ms:Math.round(r.ms)}
    }
    return result
  })
}

if(process.argv[2]==='--reduce'){
  const {ABC,grades}=JSON.parse(readFileSync(process.argv[3],'utf8'))
  console.log(JSON.stringify(reduce(readFileSync(0,'utf8'),ABC,grades),null,2))
}else{
  const turns:Turn[]=JSON.parse(readFileSync(new URL(confirm?'./eleven-confirm-results.json':'./eleven-routing-results.json',import.meta.url),'utf8'))
  assert.equal(turns.length,4*turnsPerOwner)
  for(const t of turns){
    assert.deepEqual(Object.keys(t).sort(),arms)
    for(const a of arms){
      assert.equal(typeof t[a].success,'boolean')
      assert.equal(typeof t[a].judged,'boolean')
      for(const field of ['input','output','calls','ms'] as const)assert(Number.isSafeInteger(t[a][field])&&t[a][field]>0)
    }
  }
  for(const group of [null,false,true]){
    const sample=turns.filter((_,i)=>group===null||review[i]===group)
    for(const arm of arms){
      const sum=(field:'input'|'output'|'calls'|'ms')=>sample.reduce((s,t)=>s+t[arm][field],0)
      console.log(JSON.stringify({group:group===null?'all':group?'review':'simple',arm,n:sample.length,
        passed:sample.filter(t=>t[arm].success).length,single:sample.filter(t=>t[arm].calls===1).length,
        calls:sum('calls'),input:sum('input'),output:sum('output'),ms:sum('ms')}))
    }
  }
  const paired=(arm:Arm)=>({losses:turns.filter(t=>t[arm].success&&!t.adaptive.success).length,
    gains:turns.filter(t=>!t[arm].success&&t.adaptive.success).length})
  const direct=paired('direct'),standard=paired('standard')
  const skips=turns.filter((t,i)=>review[i]&&!t.adaptive.judged).length
  const calls=(a:Arm)=>turns.reduce((n,t)=>n+t[a].calls,0)
  const quick=turns.filter((t,i)=>!review[i]&&t.adaptive.calls===1&&t.adaptive.success).length
  const passed=(!confirm||quick>=2)&&!skips&&!direct.losses&&!standard.losses&&calls('adaptive')*5<=calls('standard')*4
  console.log(JSON.stringify({direct,standard,skips,quick,passed}))
}
