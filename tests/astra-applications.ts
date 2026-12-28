import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {digest} from '../src/tools/runner.ts'
import {preview,type Preview} from '../src/tools/software.ts'
import {startInput} from '../src/tools/application.ts'

// Frozen synthetic applications only. Replaying a definition never calls Astra.
export function authoredApp(index:0|1):Preview{
  const path=new URL('./fixtures/alpha12-applications.json',import.meta.url)
  const raw=readFileSync(path)
  assert.equal(createHash('sha256').update(raw).digest('hex'),'45d3b76c2feb7870ac6e65072e95fb8e037518e34888e5641c3bff7fe7b8984e')
  const row=JSON.parse(raw.toString())[index]
  assert.equal(row.index,index)
  assert.equal(row.app,true)
  assert(row.actions.includes('built')&&row.actions.includes('reviewed'))
  assert.equal(row.tool.program.runtime,'app-1')
  assert.deepEqual(row.tool.example,startInput)
  assert.equal(digest(row.tool.program),row.fingerprint)
  return row.tool
}

export async function replayApp(index:0|1){
  const tool=authoredApp(index)
  const {code,name,runtime}=tool.program
  const tested=await preview(code,name,startInput,undefined,runtime)
  assert.deepEqual(tested,tool)
  return tested
}
