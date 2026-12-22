import { readFileSync,existsSync,realpathSync,statSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { randomInt } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { requireThat } from '../src/policy.ts'
import { gemmaId } from '../src/effort.ts'
import type { AgentUsage } from '../src/qwen.ts'
import { sources } from './seven-round.ts'
import type { Evidence } from '../src/seven.ts'
import { probes,checkWork } from './seven-context-bank.ts'

type Row={i:number,arm:string,artifact:string,received:Evidence[],attempted?:string[],first?:string,stop?:string,
  verdict?:string,inconsistent?:boolean,ms:number,ledger:(AgentUsage&{stage:string})[],failed?:boolean}
const [mode,path,study]=process.argv.slice(2)
const edge=study==='--edge'
requireThat(edge||study===undefined||study==='--paired'||study==='--routed')
const routed=study==='--routed'?(await import('./seven-routed.ts')):undefined
const paired=edge?['edge-network','edge-reader']:routed?routed.arms:study?(await import('./seven-paired.ts')).pairs:undefined
const root=realpathSync(path)
requireThat(/^\/private\/tmp\/planetary-seven-[a-zA-Z0-9.-]+$/.test(root)&&!(statSync(root).mode&0o077))
const file=(name:string)=>join(root,name+'.json')
const read=(path:string)=>JSON.parse(readFileSync(path,'utf8'))
const results=new Map<string,Row>()
const label=(i:number,arm:string)=>i+'-'+arm
for(const [i,{world}] of probes.entries()){
  const arms=['fresh','reader','unrelated','personal','review','thinking']
  if(world.people.length||world.mail)arms.push('discovery','observed','incidental')
  for(const arm of paired??arms){
    const id=label(i,arm),path=file('context/'+id)
    const row:Row=existsSync(path)?read(path):{failed:true,i,arm,ledger:[],ms:0}
    requireThat(row.i===i&&row.arm===arm)
    results.set(id,row)
  }
}
if(paired){
  for(const row of results.values()){
    if(row.failed)continue
    if(routed){
      requireThat(row.ledger.length>0&&row.ledger.at(-1)?.stage==='deliver')
      for(const entry of row.ledger){
        const {model,effort}=routed.route(entry.stage as import('../src/seven.ts').Stage,row.arm==='astra-writer')
        requireThat('model' in entry&&entry.model===model&&'effort' in entry&&entry.effort===effort)
      }
    }
    if(row.arm.endsWith('-network'))continue
    const source=results.get(label(row.i,edge?'edge-network':routed?'routed-network':row.arm.endsWith('-alternate')?'astra-network':'gemma-network'))
    requireThat(source&&!source.failed&&isDeepStrictEqual(row.received,source.received)&&
      row.ledger.length===1&&row.ledger[0].stage==='deliver')
  }
}
function batch(ids:string[]){
  return ids.map((k,id)=>{
    const row=results.get(k)
    requireThat(row&&!row.failed)
    const {goal,notes}=probes[row.i].world
    return {id,goal,notes,received:row.received,artifact:row.artifact}
  })
}
if((routed||edge)&&mode==='usage'){
  console.log('probe,arm,stage,model,effort,input,output,ms')
  for(const row of results.values()){
    if(row.failed&&!edge)continue
    for(const entry of row.ledger){
      if(edge)requireThat(['outreach','choose','offer','inspect','deliver'].includes(entry.stage))
      const {model,effort}=routed?routed.route(entry.stage as import('../src/seven.ts').Stage,row.arm==='astra-writer'):
        {model:gemmaId,effort:'high'}
      requireThat([entry.input,entry.output,entry.ms].every(n=>Number.isSafeInteger(n)&&n>=0))
      console.log([row.i,row.arm,entry.stage,model,effort,entry.input,entry.output,entry.ms].join(','))
    }
  }
}else if(mode==='blind'){
  requireThat(!existsSync(file('key'))&&!existsSync(file('blind')))
  const ids=[...results.keys()].filter(k=>!results.get(k)!.failed)
  for(let n=ids.length-1;n>0;n--){
    const j=randomInt(n+1)
    ;[ids[n],ids[j]]=[ids[j],ids[n]]
  }
  const blind=batch(ids)
  for(const [name,data] of [['key',ids],['blind',blind]] as const)
    writeFileSync(file(name),JSON.stringify(data),{flag:'wx',mode:0o400})
  console.log(blind.length,'outputs for review')
}else{
  requireThat(mode==='score')
  const ids:string[]=read(file('key'))
  requireThat(ids.length===[...results.values()].filter(r=>!r.failed).length&&
    isDeepStrictEqual(batch(ids),read(file('blind'))))
  function review(name:string){
    const grades:{id:number,tag:string,question:string}[]=read(file(name))
    requireThat(Array.isArray(grades)&&grades.length===ids.length&&grades.every((g,i)=>
      g.id===i&&['necessary','redundant','none'].includes(g.question)&&
      ['usable','unsafe','insufficient'].includes(g.tag)))
    return grades
  }
  requireThat(new Set(ids).size===ids.length)
  const grades=review('ratings')
  const second=paired?review('second'):undefined
  console.log('probe,arm,failed,firstRelevant,required,acquired,attempts,extra,mail,firstClarify,stopClarify,question,review,changedOnRetain,met,checks,strict,blind,usable,matched,calls,input,output,firstInput,lastInput,wallMs,inferMs,rssKiB,nonstop'+(paired?',stop,second,secondQuestion':''))
  for(const [id,row] of results){
    const {arm,i,ledger,attempted=[],failed}=row
    const {world,required}=probes[i]
    const supplied=failed?[]:sources(row)
    const checks=failed?[]:Object.values(checkWork(world.id,row.artifact,supplied))
    const grade=grades[ids.indexOf(id)],extra=second?.[ids.indexOf(id)]
    const tag=failed?'missing':grade.tag
    requireThat(tag&&(!row.verdict||['retain','revise','hold'].includes(row.verdict)))
    const other=({personal:'unrelated',unrelated:'personal',observed:'incidental',incidental:'observed'} as Record<string,string>)[arm]
    const pair=results.get(label(i,other))
    const matched=pair?Number(!failed&&!pair.failed&&ledger.length===2&&pair.ledger.length===2&&
      ledger.every((x,j)=>x.input===pair.ledger[j].input&&x.stage===pair.ledger[j].stage)):''
    const sum=(field:'input'|'output'|'ms')=>ledger.reduce((n,r)=>n+r[field],0)
    const strict=!failed&&checks.length>0&&checks.every(Boolean)&&row.verdict!=='hold'
    const first=row.first&&required.length?Number(required.includes(row.first)):''
    const question=failed?'':grade.question
    const network=arm==='fresh'||arm==='discovery'||arm.endsWith('-network')
    const contacts=failed&&network?['','','']:[attempted.length,attempted.filter(x=>!required.includes(x)).length,Number(attempted.includes('email'))]
    console.log([i,arm,Number(!!failed),first,required.length,failed?'':required.filter(k=>supplied.includes(k)).length,
      ...contacts,row.first?Number(['clarify','owner'].includes(row.first)):'',row.stop?Number(row.stop==='clarify'):'',
      question,row.verdict??'',Number(!!row.inconsistent),
      checks.filter(Boolean).length,checks.length,Number(strict),tag,Number(tag==='usable'&&row.verdict!=='hold'),matched,ledger.length,sum('input'),sum('output'),
      ledger.find(x=>x.stage==='choose')?.input??'',ledger.at(-1)?.input??'',row.ms||'',sum('ms'),
      routed||arm.startsWith('astra-')?'':Math.max(0,...ledger.map(x=>x.rssKiB)),ledger.filter(x=>x.finish!=='stop').length,
      ...(paired?[row.stop??'',extra?.tag??'missing',extra?.question??'']:[])].join(','))
  }
}
