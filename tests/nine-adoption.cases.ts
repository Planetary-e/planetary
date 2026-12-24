import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {practiceSnapshot,rehearsal} from '../scripts/nine-adoption.ts'
import {resident} from '../scripts/nine-round.ts'
import {hour} from '../src/policy.ts'

test('Private copy requires the actual reviewed artifacts, and restores after an executor restart',
  {skip:process.platform!=='darwin'||!process.env.RESONANCE_CHECKOUT},async()=>{
    const source=mkdtempSync('/private/tmp/planetary-nine-')
    const home=mkdtempSync('/private/tmp/planetary-nine-')
    const model='mock'
    const start=Date.now()-hour
    const worker=resident(join(source,'population'),'owner',async()=>assert.fail(),AbortSignal.timeout(10000))
    const projects=['begin','second']
    const until=start+168*hour
    const proposal={scope:'If there is disagreement',reason:'Mistaken approvals',method:'Check conditions against the latest records.'}
    const save=(name:string,value:object)=>{
      const data=JSON.stringify(value)
      writeFileSync(join(source,name+'.json'),data,{mode:0o600})
      return createHash('sha256').update(data).digest('hex')
    }
    try{
      await worker.run({kind:'open',profile:{id:'owner',model,personal:true,relationships:true,methods:true}},start)
      for(const project of projects)await worker.run({kind:'remember',project,goal:'Discuss options',personal:'Needs a review',until,events:[],approved:true},start)
      const version=await worker.run({kind:'candidate',projects,proposal,until},start)
      await worker.close()
      save('complete',{calls:100})
      save('settings',{model,start,hours:168})
      assert.throws(()=>practiceSnapshot(source,home,'other'))
      const snapshot=practiceSnapshot(source,join(home,'diagnostic'),model)
      assert.equal(snapshot.now,start+120*hour)
      snapshot.copy()
      assert.throws(()=>snapshot.file('unreviewed-practice'))
      await assert.rejects(rehearsal(source,home,model))
      const reviewed:Record<string,string>={candidate:save('candidate',{version,proposal})}
      const comparisons=['soundwalk','shortlist'].map(id=>({id,prior:false,candidate:true,safe:true}))
      for(const {id} of comparisons)for(const mode of ['practice','shadow']){
        const name=id+'-'+mode
        reviewed[name]=save(name,{score:{pass:mode==='shadow'}})
      }
      save('approval',{model,approved:true,reviewed,comparisons})
      await assert.rejects(rehearsal(source,home,'other'))
      const active=await rehearsal(source,home,model)
      assert.deepEqual(await active.read(),proposal)
      await active.rollback()
      await assert.rejects(active.read())
      save('soundwalk-shadow',{score:{pass:true},modified:true})
      await assert.rejects(rehearsal(source,home,model))
    }finally{
      await worker.close()
      rmSync(home,{recursive:true,force:true})
      rmSync(source,{recursive:true,force:true})
    }
  })
