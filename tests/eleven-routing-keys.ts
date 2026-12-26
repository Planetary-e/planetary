// Grading only. Nothing here is loaded by the dispatcher or provider adapter.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'

const studies={
  strategy: [8,2,8,'e8bef0a6ada319ce3e6d6b9563ccba7a35fe2773f2fe43d84d8634f6cabe701c'],
  routing:  [4,3,5,'0cae7aa9d966b7c035965dc5b0e629d13dd63f3a174ae07d9aa329b171478518'],
  confirm:  [4,2,4,'567c600d8f2dee5b35ed36b3e2ae26e6ecf358db6b4533c1061859f27d57a17e'],
  handoffs: [6,3,12,'5cf6dee6f5197c45239ec049566c229fda47fdbf52f7bea18bbd4e73cc0ab5f5'],
  updates:  [2,5,0,'a1e51c18a14824624158d736648602a87c699f43682d1acfaa68230108fd6d90'],
  fresh:    [4,3,0,'502329d791f2cf5b8b707dacaf5afc2022b31537b97b6736520f7fb698f5b16d']
} as const

export function grading(fallback:'fresh'|'routing'){
  const options=Object.keys(studies) as (keyof typeof studies)[]
  const flags=process.argv.slice(2).filter(s=>s.startsWith('--')&&s!=='--reduce')
  assert(flags.length<=1)
  const name=flags.length?options.find(s=>'--'+s===flags[0]):fallback
  assert(name)
  const [owners,turnsPerOwner,reviewCount,hash]=studies[name]
  const key=readFileSync(new URL('./eleven-'+name+'-key.json',import.meta.url))
  assert.equal(createHash('sha256').update(key).digest('hex'),hash)
  return {name,owners,turnsPerOwner,reviewCount,key}
}
