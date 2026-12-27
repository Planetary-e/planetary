import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {owners} from '../scripts/eleven-preserve.ts'
import {batch} from '../src/eight/tool-discovery.ts'
import {preview,type Definition} from '../src/tools/software.ts'
import {projectRows,type View} from '../src/tools/record-view.ts'
import {pastedRows} from '../src/tools/pasted-rows.ts'

test('EXP-161 · Astra’s three unchanged filters reproduce held-out selections from pasted cells',async()=>{
  const read=(file:string)=>JSON.parse(readFileSync(new URL(file,import.meta.url),'utf8'))
  const rules:{owner:number,fields:Definition['fields'],view:View}[]=read('./fixtures/alpha11-discovered-views.json')
  const bank=owners(),answers=read('./eleven-blind-key.json')
  assert.deepEqual(rules.map(r=>r.owner),[0,1,2])
  for(const {owner,fields,view} of rules){
    const sample=Object.fromEntries(Object.entries(fields).map(([k,t])=>[k,t==='string'?'Example':t==='boolean'?false:0]))
    const {program}=await preview(JSON.stringify({purpose:'Offline replay',views:[view]}),view.title,sample,undefined,'records-1')
    assert.deepEqual(program.fields,fields)
    const keys=Object.keys(fields)
    const next=batch(bank[owner].messages[3])!
    const range=[keys,...next.map(row=>keys.map(k=>String(row[k])))].map(row=>row.join('\t')).join('\n')
    const rows=pastedRows(fields,range)
    assert.deepEqual(rows,next)
    assert.deepEqual(projectRows(program,{rows})[0].rows.map(row=>row.id),answers[owner][3])
  }
})
