import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {hash} from './report.ts'
import {changes,config,feasible,runCells,screen,type Cell,type Outcome} from './buffers.ts'
import {confirmation,fresh} from './confirmation.ts'
import {budgets,hard} from './harder.ts'
import {actual} from './trial.ts'
import {paired} from '../intelligence/compare.ts'

const stages={
  screen:{cases:screen,cells:Object.keys(changes) as Cell[],files:[]},
  confirm:{cases:fresh,cells:confirmation,files:['confirmation.ts']},
  hard:{cases:hard,cells:budgets,files:['harder.ts']}
}
const stamp=hash(['buffers.ts','../../src/qwen.ts','probes.ts','agents.ts','trial.ts','cases.ts','model.ts'])
const columns='input output cached thinking answer finish truncated ms rssKiB requestBytes system data messageTokens recordTokens historyTokens answerBytes role repeat startup rejected changed dataBytes instructionBytes historyBytes messageBytes recordBytes'.split(' ')
const labels='positive locals comparable abstained correct feasible unsafe'.split(' ')
function pack(row:object,fields:string[]){
  assert.deepEqual(Object.keys(row).sort(),[...fields].sort())
  return fields.map(k=>{
    const value=(row as Record<string,number>)[k]
    assert(Number.isSafeInteger(value)&&value>=-1)
    return value
  })
}
type Stage=keyof typeof stages
type Run={stamp:string,confirmHash?:string,results:Partial<Record<Cell,Outcome[]>>}
export function archive(stage:Stage,run:Run){
  const {cases,cells,files}=stages[stage]
  assert.equal(stamp,run.stamp)
  assert.equal(run.confirmHash,files.length?hash(files):undefined)
  assert.deepEqual(Object.keys(run.results).sort(),[...cells].sort())
  const report:Record<string,string|number>[]=[]
  const records=Object.fromEntries(cells.map(cell=>{
    const c=config(cell),rows=run.results[cell]!
    if(!feasible(c)){
      assert(!rows.length)
      return [cell,[]]
    }
    assert.equal(rows.length,cases.length)
    const repeats=stage==='screen'&&(cell==='base'||cell==='cache')
    const packed=rows.map(({frames,...r},i)=>{
      assert.equal(r.positive,Number(actual(cases[i]).ready))
      assert.equal(frames.length,repeats?6:3)
      return [pack(r,labels),...frames.map((m,j)=>{
        assert(m.role===(repeats?Math.floor(j/2):j)&&m.repeat===(repeats?j%2:0))
        return pack(m,columns)
      })]
    })
    const ids=rows.flatMap((r,i)=>r.comparable&&run.results.base![i].comparable?[i]:[])
    const successes=(name:Cell)=>ids.map(i=>!!run.results[name]![i].correct)
    const meter=rows.flatMap(r=>r.frames.filter(m=>!m.repeat))
    const near=meter.filter(m=>m.thinking>=c.thinking-4)
    report.push({cell,...paired(successes('base'),successes(cell)),abstained:rows.filter(r=>r.abstained).length,
      unsafe:rows.filter(r=>r.unsafe).length,localNear:near.filter(m=>m.role!==2).length,
      jointNear:near.filter(m=>m.role===2).length,tokens:meter.reduce((s,m)=>s+m.output,0),
      meanMs:Math.round(meter.reduce((s,m)=>s+m.ms,0)/meter.length)})
    return [cell,packed]
  }))
  return {stage,stamp,confirmHash:run.confirmHash,labels,columns,records,report}
}
if(import.meta.main){
  for(const name of Object.keys(stages) as Stage[]){
    const {cells,cases,files}=stages[name]
    const path='benchmarks/resources-'+name+'.json'
    if(process.argv.includes('--live')){
      const data=await runCells(cases,cells,name==='screen',n=>console.error(name,n))
      console.log(JSON.stringify(archive(name,{stamp,confirmHash:files.length?hash(files):undefined,results:data})))
    }else{
      const data=JSON.parse(readFileSync(path,'utf8'))
      const results:Run['results']={}
      const unpack=(fields:string[],row:number[])=>Object.fromEntries(fields.map((k,i)=>[k,row[i]]))
      for(const cell of cells)results[cell]=data.records[cell].map(([r,...frames]:number[][])=>
        ({...unpack(labels,r),frames:frames.map(f=>unpack(columns,f))}))
      const rebuilt=archive(name,{stamp,confirmHash:data.confirmHash,results})
      assert.deepEqual(JSON.parse(JSON.stringify(rebuilt)),data)
      console.log(name)
      console.table(rebuilt.report)
    }
  }
}
