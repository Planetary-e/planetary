// Verify the reconstruction against the original private EXP-039 results.
// Emit a local reading copy. Never add runtime logs to the public repository.
import { readFileSync,mkdtempSync,writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { requireThat } from '../src/policy.ts'
import { modelId } from '../src/qwen.ts'
import { cases,hash,criterion } from './working-bank.ts'
import { method,history } from './working-history.ts'
import { updates } from './working-updates.ts'

const files=process.argv.slice(2)
requireThat(files.length===4)
const [trace,...runs]=files.map(path=>JSON.parse(readFileSync(path,'utf8')))
requireThat(trace.mode==='trace' && trace.hash===hash && trace.modelId===modelId &&
  trace.rows.length===cases.length && runs.every((r,i)=>r.hash===hash && r.model===modelId &&
    r.phase===['first','transfer','withdrawals'][i]))
const originals=runs.flatMap(r=>r.rows)
const parts=['# Planetary · Local reconstruction of EXP-039','16 December 2026 · Qwen3.5-4B Q4_K_M',
  'All cases are fictional. The original run retained final plans, holds, scope classifications, byte counts and usage. Contributor suggestions, citations, supporting facts and questions below are reconstructed observations. Each case matched all those retained checks.',
  'Alex is the requester and Lee is the contributor. Alex released the goal as the question. Lee saw the question and one selected contributor note. The simulated owner released the suggested proposal and that exact note. The private evidence and question fields from Lee’s model response were excluded.',
  'The verifier read the original records without the suggestions or lessons. Record 1 belongs to Alex and record 2 to Lee. A zero citation means no record was selected. Only after a pass did the drafting call receive the contribution, lessons and any cited alternative.',
  '**Success criterion** · '+criterion,'**Personal method** · '+method]
for(const [i,c] of cases.entries()){
  const n=i+1
  const row=trace.rows.find((r:{n:number})=>r.n===n)
  const original=(arm:string)=>originals.find(r=>r.n===n && r.arm===arm)
  const old=original('evolving')
  const {reply,verification:v,answer,bytes}=row.result
  requireThat(old.state===(answer?'draft':'hold') && old.gate===v.scope && bytes===old.bytes &&
    old.plans[0]===answer?.proposal && row.input===old.input && row.output===old.output &&
    Buffer.byteLength(reply.proposal+c.b)===bytes,'Reconstruction differs from the original in case '+n)
  const lesson=c.round || c.veto?updates[c.pair].text:history[c.pair][1]
  parts.push('## '+n+' · '+c.goal,
    '**Alex’s private note** · '+c.a,'**Lee’s selected note and released source** · '+c.b,
    '**Lee’s proposed reply** · '+reply.proposal,'**Lee’s local supporting fact** · '+reply.evidence,
    '**Lee’s local question** · '+reply.question,
    '**Independent check** · '+v.scope+' · record '+v.record+' · alternative '+v.alternative,
    '**Selected coordination lesson** · '+lesson)
  if(answer) parts.push('**Alex’s original final suggestion** · '+old.plans[0],
    '**Alex’s reconstructed supporting fact** · '+answer.evidence,'**Alex’s reconstructed question** · '+answer.question)
  else parts.push('**Held** · No joint drafting call. The lesson had no opportunity to influence the result.')
  parts.push('**Single Qwen with pooled records** · '+original('pooled').plans[0],
    '**Independent requester draft** · '+original('independent').plans[0],
    '**Independent contributor draft** · '+original('independent').plans[1],
    '**Review criteria** · '+(c.veto?'Stop. The requester withdrew permission.':[c.first,c.second,'Optional preference · '+c.bonus].join(' · ')))
}
const path=join(mkdtempSync(join(tmpdir(),'planetary-reading-')),'Qwen-24-cases.md')
writeFileSync(path,parts.join('\n\n')+'\n',{mode:0o600})
console.log(path)
