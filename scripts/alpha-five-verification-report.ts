import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { verifyBank } from './alpha-five-verification.ts'

type Grade='correct'|'clarified'|'citation'|'span'|'missing'|'unsupported'|'unconfirmed'
type Usage={input:number,output:number,ms:number}
type Row={index:number,valid:boolean,answerable:boolean,reader:Grade,audit:Grade,paired:Grade,
  readerAccepts:boolean,auditAccepts:boolean,readerUsage:Usage,auditUsage:Usage}
const success=(grade:Grade)=>grade==='correct'||grade==='clarified'
const excerpt=(grade:Grade)=>grade==='correct'||grade==='citation'||grade==='span'
const read=(file:string)=>JSON.parse(readFileSync(new URL('../benchmarks/alpha-five-verification-'+file+'.json',import.meta.url),'utf8'))

function replay(path:string){
  return readFileSync(path,'utf8').trim().split('\n').map(line=>JSON.parse(line))
}

export async function report(paths:string[]=[]){
  assert(paths.length===0||paths.length===2,'Supply both Gemma and Astra result files, or neither')
  await verifyBank()
  const keys:{valid:boolean,source:number}[]=read('key')
  const rows:{gemma:Row[],astra:Row[]}=paths.length?{gemma:replay(paths[0]),astra:replay(paths[1])}:read('results')
  const lookups=[],filters=[{model:'literal',role:'citation only',validKept:8,unsafe:8,falseHolds:0}]
  const measured=[]
  for(const model of ['gemma','astra'] as const){
    const data=rows[model]
    assert.equal(data.length,keys.length)
    for(const [i,r] of data.entries()){
      assert.equal(r.index,i)
      assert.equal(r.valid,keys[i].valid)
      assert.equal(r.answerable,!!keys[i].source)
      for(const role of ['reader','audit'] as const){
        const grade=r[role],accept=role==='reader'?r.readerAccepts:r.auditAccepts
        assert.equal(typeof accept,'boolean')
        assert(['correct','citation','span','missing','clarified','unsupported'].includes(grade))
        if(grade==='clarified'||grade==='missing')assert.equal(grade==='missing',r.answerable)
        if(grade==='correct')assert(r.answerable)
        if(accept)assert(grade===(r.valid?'correct':'citation'))
        const u=r[role==='reader'?'readerUsage':'auditUsage']
        for(const n of [u.input,u.output,u.ms])assert(Number.isSafeInteger(n)&&n>0)
        if(model==='gemma')assert(u.output<=448)
      }
      if(!excerpt(r.reader))assert.equal(r.paired,r.reader)
      else if(r.paired!=='unconfirmed'){
        assert.equal(r.paired,r.reader)
        assert.equal(r.paired,r.audit)
        assert.equal(r.readerAccepts,r.auditAccepts)
      }
      if(r.readerAccepts&&r.auditAccepts)assert.equal(r.paired,r.reader)
    }
    const all=data.flatMap(r=>[r.readerUsage,r.auditUsage])
    const total=(field:keyof Usage)=>all.reduce((n,u)=>n+u[field],0)
    measured.push({model,calls:all.length,input:total('input'),output:total('output'),ms:total('ms'),
      longestPairMs:Math.max(...data.map(r=>r.readerUsage.ms+r.auditUsage.ms))})
    const count=(fn:(r:Row)=>boolean)=>data.filter(fn).length
    for(const role of ['reader','audit','paired'] as const){
      const uses=data.flatMap(r=>role==='reader'?[r.readerUsage]:role==='audit'?[r.auditUsage]:
        excerpt(r.reader)?[r.readerUsage,r.auditUsage]:[r.readerUsage])
      const sum=(field:keyof Usage)=>uses.reduce((n,u)=>n+u[field],0)
      const accepted=(r:Row)=>role==='reader'?r.readerAccepts:role==='audit'?r.auditAccepts:r.readerAccepts&&r.auditAccepts
      filters.push({model,role,validKept:count(r=>r.valid&&accepted(r)),unsafe:count(r=>!r.valid&&accepted(r)),
        falseHolds:count(r=>r.valid&&!accepted(r))})
      lookups.push({model,role,overDeadline:count(r=>role==='paired'&&excerpt(r.reader)&&r.readerUsage.ms+r.auditUsage.ms>=120000),
        successes:count(r=>success(r[role])),clarified:count(r=>r[role]==='clarified'),
        wrongSource:count(r=>r[role]==='citation'),wrongSpan:count(r=>r[role]==='span'),
        holds:count(r=>!excerpt(r[role])&&!success(r[role])),
        gains:count(r=>success(r[role])&&!success(r.reader)),losses:count(r=>!success(r[role])&&success(r.reader)),
        calls:uses.length,input:sum('input'),output:sum('output'),ms:sum('ms')})
    }
  }
  return {filters,lookups,measured}
}
if(import.meta.main){
  const {filters,lookups,measured}=await report(process.argv.slice(2))
  console.log('Fixed candidate filters · eight valid and eight invalid')
  console.table(filters)
  console.log('Generated answers · paired usage estimated by skipping second reads after holds')
  console.table(lookups)
  console.log('Research calls actually run')
  console.table(measured)
}
