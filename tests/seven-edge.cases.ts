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
  for(const delta of [{second:'insufficient'},{blind:'unsafe'},{extra:'4'},{acquired:'1'},{failed:'1'},{mail:'1'}]){
    const rows=structuredClone(base)
    Object.assign(rows[0],{wallMs:'1',calls:'1',strict:'1'},delta)
    assert(!compare(rows,base).screen)
  }
  assert.throws(()=>compare(base.slice(1),base))
  assert.throws(()=>compare([...base].reverse(),base))
})
