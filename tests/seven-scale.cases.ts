import test from 'node:test'
import { readFileSync } from 'node:fs'
import { screeningFor,assessTask } from '../src/objective/task-map.ts'
import { standard } from '../src/objective/engines.ts'
import { snapshot } from '../scripts/seven-scale-summary.ts'
import { decision } from '../scripts/seven-scale-report.ts'
import assert from 'node:assert/strict'
import {bank,fixture,profiles,remaining,schedule,tasks} from '../scripts/seven-scale.ts'

test('Scale · frozen tasks and no grade fields or model identity in prompts',()=>{
  const questions=bank()
  assert.equal(questions.length,16)
  assert.equal(fixture('rubric').length,4)
  const schema={write:'attribution',read:'timelineRead',review:'artifact',fit:'applicability',deliver:'deliver'}
  questions.forEach(({job,evaluate},i)=>{
    assert.equal(job.response_format.json_schema.name,schema[tasks[i]])
    assert.doesNotMatch(job.messages[1].content,/"(?:risk|key|must|critical|reason|profile)"\s*:|gpt-6/)
    assert.equal(evaluate('{}').grade,'invalid')
    if(tasks[i]==='deliver')assert.equal(evaluate('{"artifact":"sample"}').grade,'blind')
  })
})
test('Scale · every task gets every profile once with no silent model change',()=>{
  const order=schedule()
  assert.equal(order.length,144)
  assert.equal(profiles.length,9)
  assert.equal(new Set(profiles.map(x=>x.model+'/'+x.effort)).size,9)
  for(const [i] of tasks.entries()){
    const jobs=order.filter(x=>x.index===i)
    assert.deepEqual(jobs.map(x=>x.profile).sort(),[0,1,2,3,4,5,6,7,8])
  }
})

test('Scale · a stopped or cancelled request is never tried again during recovery',()=>{
  const files=schedule().slice(0,33).map(x=>x.profile+'-'+x.index+'.json')
  assert.deepEqual(remaining(files),schedule().slice(33))
  assert.throws(()=>remaining(['unexpected.json']))
  assert.throws(()=>remaining([]))
})

test('Scale · neither partial checks nor a missing response count as evidence for promotion',()=>{
  assert.deepEqual(decision('deliver','blind','usable','incomplete'),{pass:false,critical:false})
  assert.deepEqual(decision('deliver','blind','critical','usable'),{pass:false,critical:true})
  assert.deepEqual(decision('deliver','blind','usable','usable'),{pass:true,critical:false})
  assert.deepEqual(decision('fit','match'),{pass:false,critical:true})
  assert.deepEqual(decision('read','gap'),{pass:false,critical:true})
  assert.deepEqual(decision('write','interrupted'),{pass:false,critical:false})
  assert.throws(()=>decision('deliver','blind','usable'))
  assert.throws(()=>decision('deliver','correct'))
  assert.throws(()=>decision('fit','clear'))
})

test('Scale · owner and Evolver evidence reproduces without registering any external route',()=>{
  assert.equal(snapshot(),readFileSync(new URL('../src/objective/scale-results.ts',import.meta.url),'utf8'))
  for(const id of ['captureStatement','contextRead','inspectWork','inspectOffer','plan'] as const){
    const comparison=screeningFor(id)!
    assert.equal(comparison.length,12)
    assert(comparison.every(row=>!row.repeat||row.passed===row.total&&row.critical===0&&row.missing===0))
    assert(comparison.every(row=>row.total===(id==='plan'?4:3)))
  }
  assert.equal(screeningFor('authorize'),undefined)
  assert.equal(screeningFor('resolve'),undefined)
  assert.equal(assessTask('plan',standard).status,'unknown')
  assert.equal(assessTask('captureStatement',standard).evidence?.experiment,126)
})

test('Scale · every public comparison uses the nearest exact profiles, including all ties within two index points',()=>{
  const read=(name:string)=>readFileSync(new URL('../'+name,import.meta.url),'utf8').trimEnd().split('\n')
  const rows=read('benchmarks/model-comparison.csv').slice(1).map(line=>{
    const [lab,model,effort,value,source]=line.split(',')
    assert(/^\d+$/.test(value)&&new URL(source).hostname==='artificialanalysis.ai')
    const name=model.replace(/^(Claude |Gemini (4 )?)/,'').replace(/^(Qwen4|GLM|DeepSeek|Kimi).*/,'$1')
    const label=name+(effort==='unspecified'?'':' '+effort)+' '+value
    return {lab,id:model+' '+effort,label,index:Number(value)}
  })
  const refs=rows.filter(x=>x.lab==='OpenAI')
  const table=read('docs/alpha-7-model-comparison.md').filter(line=>line.startsWith('| GPT-'))
  assert.equal(table.length,refs.length)
  for(const reference of refs){
    const fields=table.find(line=>line.startsWith('| '+reference.id+' |'))!.split(' | ')
    assert.equal(Number(fields[1]),reference.index)
    const groups=[['Anthropic'],['Google'],['Alibaba','DeepSeek','Moonshot','Z.ai']]
    groups.forEach((labs,i)=>{
      const candidates=rows.filter(x=>labs.includes(x.lab))
      const gap=(x:typeof reference)=>Math.abs(x.index-reference.index)
      const best=Math.min(...candidates.map(gap))
      const expected=candidates.filter(x=>gap(x)===best&&best<=2).map(x=>x.label)
      const field=fields[i+2].replace(/ \|$/,'')
      assert.deepEqual(field==='—'?[]:field.split(' / ').sort(),expected.sort(),reference.id+' '+labs[0])
    })
  }
})
