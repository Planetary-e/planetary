// Independent answers stay on the grading side. Read synthetic trial streams
// from stdin. Never run unrestricted programs or print the transcript.
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {owners} from '../scripts/eleven-preserve.ts'
import {batch} from '../src/eight/tool-discovery.ts'
import {projectRows} from '../src/tools/record-view.ts'
import {modify,propose} from '../src/eight/software.ts'
import {preview,type Preview} from '../src/tools/software.ts'
import {hour} from '../src/policy.ts'

const raw=readFileSync(new URL('./eleven-blind-key.json',import.meta.url))
assert.equal(createHash('sha256').update(raw).digest('hex'),'a4d90efe76ae1465267bd16f19b2f8d7755f79ebb0eef6f258d148500dc90f8c')
const key:string[][][]=JSON.parse(raw.toString())
type Row={owner:number,index:number,arm:string,input:number,output:number,ms:number,steps:string[],text?:string,
  failed?:boolean,eligible?:boolean,tool?:Preview}
const rows:Row[]=readFileSync(0,'utf8').trim().split('\n').map(s=>JSON.parse(s))
const items=new Map<string,boolean>()
const totals=new Map<string,{n:number,exact:number,calls:number,input:number,output:number,ms:number,failed:number}>()
const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)
const bank=owners()
for(const row of rows){
  const {arm,owner,index,text,failed,steps,input,output,ms}=row
  assert(bank[owner]?.messages[index])
  assert(['direct','plain','memory','procedure','personal'].includes(arm))
  assert(index>=2||arm==='direct'||arm==='personal')
  const id=[arm,owner,index].join('/')
  assert(!items.has(id))
  const ids=text?.trim()==='NONE'?[]:text?.split(',').map(s=>s.trim())
  const exact=!failed&&same(ids,key[owner][index])
  items.set(id,exact)
  if(!exact)console.log(id,failed?'failed':'wrong',steps)
  const t=totals.get(arm)??{n:0,exact:0,calls:0,input:0,output:0,ms:0,failed:0}
  t.n++;t.exact+=Number(exact);t.calls+=steps.length;t.input+=input;t.output+=output;t.ms+=ms;t.failed+=Number(!!failed)
  totals.set(arm,t)
}
for(const [arm,t] of totals){
  const subset=rows.filter(r=>r.arm===arm&&r.index>=2)
  console.log(arm,JSON.stringify({...t,ms:Math.round(t.ms),lastTwo:subset.filter(r=>items.get([arm,r.owner,r.index].join('/'))).length}))
}
if(rows.some(r=>r.arm==='personal')){
  assert.equal(rows.length,56)
  let losses=0,gains=0,offers=0,reused=0,falseOffers=0
  for(const {owner,index,arm,eligible,tool} of rows){
    if(arm!=='personal')continue
    const base=items.get(['direct',owner,index].join('/'))
    const actual=items.get([arm,owner,index].join('/'))
    if(base&&!actual)losses++
    if(!base&&actual)gains++
    if(eligible||tool)console.log('opportunity',owner,index+1,tool?.program.runtime??'no offer')
    if(!tool)continue
    if(owner===3){falseOffers++;continue}
    if(index!==2)continue
    offers++
    if(tool.program.runtime!=='records-1'||tool.learnedFrom?.length!==2)continue
    const start=performance.now()
    const {program:p,example}=tool
    const checked=await preview(p.code,p.name,example,undefined,'records-1')
    assert.deepEqual(p,checked.program)
    const project='study'+owner
    const pending=propose(undefined,project,'synthetic',0,{...checked,learnedFrom:tool.learnedFrom},168*hour)
    const id=pending.software!.offer!.id
    const inputs=batch(bank[owner].messages[3])!
    assert(inputs)
    const run={kind:'run' as const,id,input:inputs[0]}
    await assert.rejects(modify(pending,project,run))
    let state=(await modify(pending,project,{kind:'adopt',id})).next!
    for(const input of inputs)state=(await modify(state,project,{...run,input})).next!
    const before=structuredClone(state.software!.active!.result!.state)
    const first=projectRows(p,before)[0]
    const ids=first.rows.map(row=>row[Object.keys(inputs[0])[0]])
    const exact=same(ids,key[owner][3])
    reused+=Number(exact)
    state=(await modify(state,project,{kind:'toggle',id})).next!
    await assert.rejects(modify(state,project,run))
    assert.deepEqual(state.software!.active!.result!.state,before)
    state=(await modify(state,project,{kind:'toggle',id})).next!
    assert.deepEqual(projectRows(p,state.software!.active!.result!.state)[0],first)
    const undone=(await modify(state,project,{kind:'undo',id})).next
    assert(!undone?.software?.active)
    console.log('fresh replay',owner,exact,Math.round((performance.now()-start)*100)/100,'ms')
  }
  console.log({gains,losses,offers,reused,falseOffers})
}
