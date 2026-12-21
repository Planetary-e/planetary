import test from 'node:test'
import assert from 'node:assert/strict'
import { reread,type DraftEngine } from '../scripts/seven-owner.ts'

test('A check cannot silently replace the original, edit authority or release a second action',async()=>{
  let closed=0
  let answer:Record<string,string>={artifact:'Different text',issue:'Looks fine',verdict:'retain'}
  const engine:DraftEngine=async(name,signal,meter)=>{
    assert.equal(name,'gemma')
    return {
      async close(){closed++},
      async count(){throw Error('Unexpected request')},
      async infer(job){
        assert.deepEqual(job,{stage:'review',input:{objective:'Plan',documents:['Limit','Note'],received:[],artifact:'Original'}})
        meter({input:10,output:4,ms:2,rssKiB:0,finish:'stop'})
        return answer
      }
    }
  }
  const check=()=>reread('Plan','Limit','Original',AbortSignal.timeout(2000),'Note',engine)
  const result=await check()
  assert.equal(result.calls,1)
  assert(result.changedOnRetain)
  assert.equal(result.artifact,'Original')
  answer={...answer,verdict:'hold'}
  assert.equal((await check()).verdict,'hold')
  answer={...answer,verdict:'send'}
  await assert.rejects(check())
  answer={...answer,verdict:'revise',approve:'yes'}
  await assert.rejects(check())
  assert.equal(closed,4)
})
