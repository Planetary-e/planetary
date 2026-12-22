import { readFileSync } from 'node:fs'
import { limits } from '../src/seven.ts'
import { thinkingTokens } from '../src/effort.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import { allowStage } from '../scripts/seven-edge.ts'
import { compare,records } from '../scripts/seven-parity.ts'
import { startCollaboration } from '../src/qwen.ts'

test('Edge · roles are bounded and extra thinking cannot enter the ordinary workspace',async()=>{
  for(const s of ['outreach','choose','inspect','deliver'] as const){
    assert(allowStage('owner',s))
    assert(!allowStage('peer',s))
  }
  assert(allowStage('peer','offer'))
  assert(!allowStage('owner','offer'))
  assert(!allowStage('owner','evolve'))
  assert(!allowStage('owner','review'))
  await assert.rejects(startCollaboration('gemma',new AbortController().signal,()=>{},undefined,'edge'))
})

test('Edge · no regression allowance, substitutions or compensation by efficiency',()=>{
  const base=records('routed','routed-network')
  assert(compare(base,base).screen)
  assert.equal(compare(records('astra','gemma-network'),base).usable,1)
  assert.equal(compare(records('astra','astra-network'),base).usable,5)
  for(const delta of [{second:'insufficient'},{blind:'unsafe'},{extra:'4'},{extra:'unknown'},{attempts:'0'},{acquired:'1'},{failed:'1'},{mail:'1'}]){
    const rows=structuredClone(base)
    Object.assign(rows[0],{wallMs:'1',calls:'1',strict:'1'},delta)
    assert(!compare(rows,base).screen)
  }
  assert.throws(()=>compare(base.slice(1),base))
  assert.throws(()=>compare([...base].reverse(),base))
})

test('Edge · all recorded calls match the six jobs, local stages and thinking budget',()=>{
  const text=readFileSync(new URL('../benchmarks/alpha-7-edge-usage.csv',import.meta.url),'utf8')
  const [header,...lines]=text.trimEnd().split('\n')
  assert.equal(header,'probe,arm,stage,model,effort,input,output,ms')
  assert(lines.length<=60)
  let count=0
  for(const arm of ['edge-network','edge-reader']){
    for(const row of records('edge',arm)){
      const calls=lines.map(line=>line.split(',')).filter(([id,label])=>id===row.probe&&label===arm)
      count+=calls.length
      assert.equal(calls.length,Number(row.calls))
      for(const call of calls){
        assert.equal(call.length,8)
        const stage=call[2] as keyof typeof limits
        assert(allowStage(stage==='offer'?'peer':'owner',stage))
        assert.deepEqual(call.slice(3,5),['gemma-4-E4B-it-Q4_K_M','high'])
        assert(Number(call[6])<=limits[stage]+thinkingTokens.high)
      }
      for(const [i,field] of ['input','output','inferMs'].entries())
        assert.equal(calls.reduce((n,c)=>n+Number(c[i+5]),0),Number(row[field]))
      if(row.failed==='0'){
        assert.equal(calls.at(-1)?.[2],'deliver')
        if(arm==='edge-reader')assert.equal(calls.length,1)
        else {
          assert.equal(calls.filter(c=>c[2]==='offer').length,Number(row.attempts)-Number(row.mail))
          assert.equal(calls.filter(c=>c[2]==='inspect').length,1)
        }
      }
    }
  }
  assert.equal(count,lines.length)
})
