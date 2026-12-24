import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {frozen} from './ten-language.ts'
import {execute,type Inputs,type Preview,type State} from '../src/tools/software.ts'

type Trial={index:number,tool:Preview|null,calls:number,ms:number,input:number,output:number}
type Check={input:Inputs,required:string[],forbidden:string[]}
const python=process.argv.includes('--python')
const attempts:Trial[]=JSON.parse(readFileSync(new URL('../tests/fixtures/alpha10-'+(python?'python':'software')+'-results.json',import.meta.url),'utf8'))
assert.deepEqual(attempts.map(t=>t.index),[0,1,2,3,4])
const key:Check[][]=frozen('blind-key','4d89dac42b003a02e253e824a03f440b6579fe40f53420d5e6fee9821af6e577')
assert.equal(key.length,attempts.length)
for(const {index,tool,calls,ms,input,output} of attempts){
  let state:State={}
  const passed:boolean[]=[],lengths:number[]=[]
  const start=performance.now()
  assert.equal(key[index].length,5)
  for(const test of key[index]){
    if(!tool||tool.program.runtime!==(python?'monty-1':'quickjs-1')){passed.push(false);continue}
    try{
      const answer=await execute(tool.program,test.input,state)
      state=answer.state
      lengths.push(Buffer.byteLength(JSON.stringify(state)))
      const match=(phrase:string)=>answer.text.toLowerCase().includes(phrase.toLowerCase())
      passed.push(test.required.every(match)&&!test.forbidden.some(match))
    }catch{passed.push(false)}
  }
  console.log(JSON.stringify({index,calls,ms:Math.round(ms),input,output,created:!!tool,runtime:tool?.program.runtime,passed,lengths,replayMs:Math.round(performance.now()-start)}))
}
