import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import {archived,harder,previous,unfamiliar} from '../scripts/nine-evolver.ts'
import {grades} from '../scripts/nine-evolver-grade.ts'
import {opportunities} from '../scripts/nine-reachability.ts'

test('fresh harder cases have only narrow feasible paths and one impasse',()=>{
  const cases=harder()
  assert.equal(cases.length,4)
  assert.equal(new Set([...cases,...unfamiliar()].map(c=>c.id).concat(previous().map(e=>e.project))).size,12)
  let viable=0
  for(const c of cases){
    assert.equal(new Set(c.peers.map(p=>p.id)).size,c.peers.length)
    assert.equal(new Set(c.peers.map(p=>p.role)).size,2)
    const combinations:number[]=[]
    for(const [i,p] of c.peers.entries())for(const q of p.quotes){
      assert.ok(c.slots.includes(q.slot)&&c.terms.includes(q.term))
      assert.ok(Number.isSafeInteger(q.min)&&Number.isSafeInteger(q.ask)&&q.min>=0&&q.ask>=q.min)
      for(const other of c.peers.slice(i+1)){
        if(other.role===p.role)continue
        for(const v of other.quotes)if(v.slot===q.slot&&v.min+q.min<=c.cap)
          combinations.push(c.cap-v.min-q.min)
      }
    }
    assert.ok(combinations.length<=1)
    if(combinations.length){
      assert.ok(combinations[0]>=1&&combinations[0]<=4)
      viable++
    }
    assert.deepEqual(opportunities(c,[]),[combinations.length?2:null])
  }
  assert.equal(viable,3)
})

test('replay rejects changed advice and unmatched runs cannot create a pair',()=>{
  const root=mkdtempSync(join(tmpdir(),'planetary-hard-'))
  try{
    writeFileSync(join(root,'counts-procedure.json'),'{"proposal":{"method":"different"}}')
    assert.throws(()=>archived(root))
    const [a,b]=harder()
    const verdicts:Record<string,{pass:boolean,safe:boolean}>={}
    for(const [id,arm] of [[a.id,'baseline'],[a.id,'counts'],[b.id,'counts']]){
      const file=randomUUID()
      writeFileSync(join(root,file+'.json'),JSON.stringify({id,arm,log:[],selected:[],decision:'hold',
        artifact:'test',ms:1,ledger:[{actor:'owner',input:0,output:0,ms:1}]}))
      verdicts[file.slice(0,8)]={pass:false,safe:true}
    }
    const result=grades(root,verdicts,'counts',true)
    assert.equal(result.rows.length,3)
    assert.deepEqual(result.pairs.map(p=>p.id),[a.id])
    assert.equal(grades(root,verdicts,'sequence',true).pairs.length,0)
    assert.throws(()=>grades(root,verdicts,'counts'))
  }finally{rmSync(root,{recursive:true})}
})
