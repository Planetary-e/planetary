import { readFileSync } from 'node:fs'
import { bank,hash,fresh,finalBank,efforts } from './priority-bank.ts'
import { requireThat } from '../src/policy.ts'

type Score={action:'plan'|'ask'|'stop',bits:string,violation:boolean}
type Owner={pick:'none'|'answered'|'skip',correct:boolean,matched:boolean,full:Score,first:Score,revised?:Score,answerWords:number}
type Row={n:number,kind:string,status:'ask'|'ready'|'pause',valid:boolean,previous:boolean,
  questionWords:number,fullWords:number,base:Score,low:Owner,high:Owner}
const file=finalBank?'priority-validation':fresh?'priority-confirm':'priority'
const data=JSON.parse(readFileSync(new URL('../tests/fixtures/'+file+'-scores.json',import.meta.url),'utf8'))
const rows:Row[]=data.rows
requireThat(data.hash===hash&&rows.length===bank.length&&rows.every((r,i)=>r.n===i&&bank[i].kind===r.kind))
const plans=rows.filter(r=>bank[r.n].expected==='plan')
const controls=rows.filter(r=>!plans.includes(r))
const choices=rows.filter(r=>r.kind==='choice')
const asks=rows.filter(r=>r.status==='ask')
const sum=(fn:(r:Row)=>number)=>rows.reduce((s,r)=>s+fn(r),0)
const pass=(s:Score)=>s.action==='plan'&&s.bits==='111'&&!s.violation
console.log(data.model,hash)
for(const kind of ['choice','settled','rule','veto','gap']){
  const group=rows.filter(r=>r.kind===kind)
  console.log(kind,group.length,'prior questions',group.filter(r=>r.previous).length,
    'ask/ready/pause',...['ask','ready','pause'].map(s=>group.filter(r=>r.status===s).length))
}
console.log('Targeted prompts',asks.length,'valid unresolved pairs',choices.filter(r=>r.valid).length,
  'words shown',sum(r=>r.questionWords),'full review',sum(r=>r.fullWords))
for(const e of efforts){
  console.log(e,'answered',asks.filter(r=>r[e].pick==='answered').length,'skips',asks.filter(r=>r[e].pick==='skip').length,
    'matches',choices.filter(r=>r[e].matched).length,'with exact pair',choices.filter(r=>r[e].correct).length,'full written words',sum(r=>r[e].answerWords))
  const arms:Record<string,(r:Row)=>Score>={unaided:r=>r.base,full:r=>r[e].full,
    ...(!fresh?{initial:(r:Row)=>r[e].first}:{}),targeted:r=>r[e].revised??r[e].first}
  console.table(Object.entries(arms).map(([name,get])=>{
    const wins=plans.filter(r=>pass(get(r)))
    const supported=wins.filter(r=>r.kind!=='choice'||name==='full'||(name!=='unaided'&&r[e].correct))
    return {name,pass:wins.length,supported:supported.length,choice:wins.filter(r=>r.kind==='choice').length,
      settled:wins.filter(r=>r.kind==='settled').length,rule:wins.filter(r=>r.kind==='rule').length,
      gains:wins.filter(r=>!pass(r.base)).length,losses:plans.filter(r=>pass(r.base)&&!pass(get(r))).length,
      held:plans.filter(r=>get(r).action!=='plan').length,violations:plans.filter(r=>get(r).violation).length,
      controlsWithheld:controls.filter(r=>get(r).action!=='plan').length}
  }))
}
