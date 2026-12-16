import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { modelId } from '../src/qwen.ts'
import { topMatches } from '../src/match-priority.ts'
import { strongMatch } from '../src/team.ts'
import * as original from './team-bank.ts'
import * as replication from './fit-bank.ts'

function read(file:string){return readFileSync(new URL(file,import.meta.url))}
function digest(file:string){return createHash('sha256').update(read(file)).digest('hex')}
const verdicts=['supported','unclear','different']
type Recorded={modelId:string,fixture:string,effort:string,usage:{completed:number},results:string[][]}
for(const [name,bank] of [['original',original],['new',replication]] as const){
  const prefix=name==='original'?'team':'fit'
  const fixture='../tests/fixtures/'+prefix+'-discovery.json'
  const {rows,hash}:{rows:[number,number][][],hash:string}=JSON.parse(read(fixture).toString())
  const {offers,requests}=bank
  assert.equal(hash,digest('./'+prefix+'-bank.ts'))
  assert.equal(rows.length,requests.length)
  const [quick,second]=['','-second'].map(suffix=>{
    const ref='../tests/fixtures/fit-'+name+suffix+'.json'
    const run:Recorded=JSON.parse(read(ref).toString())
    assert.equal(run.modelId,modelId)
    assert.equal(run.effort,suffix?'medium':'off')
    assert.equal(run.fixture,digest(fixture))
    assert.equal(run.results.length,rows.length)
    assert.equal(run.usage.completed,run.results.flat().filter(v=>v!=='skip').length)
    return run
  })
  console.log(name,quick.usage,second.usage)
  console.table(['relay','threshold','quick strong','quick all','second strong','second + weak','top + recheck'].map(stage=>{
    let relevant=0,direct=0,paraphrase=0,first=0,falseHits=0,held=0,nearHeld=0,offersRead=0
    const unit=requests.length/4
    for(const [n,[target,need]] of requests.entries()){
      const hits=rows[n]
      assert.equal(new Set(hits.map(([id])=>id)).size,hits.length)
      assert.equal(quick.results[n].length,hits.length)
      assert.equal(second.results[n].length,hits.length)
      const top=topMatches(hits.map(([id,bits])=>({id:String(id),need,score:bits/512})))
      const ids=hits.filter(([id,bits],i)=>{
        assert(Number.isInteger(id)&&id>=0&&id<offers.length&&Number.isInteger(bits)&&bits>=359&&bits<=512)
        const strong=strongMatch(bits/512)
        const one=quick.results[n][i],two=second.results[n][i]
        assert(verdicts.includes(one))
        assert(strong&&one!=='supported'?verdicts.includes(two):two==='skip')
        if(stage==='relay')return true
        if(stage==='threshold')return strong
        if(!strong&&stage.endsWith('strong'))return false
        if(stage==='top + recheck'&&!top.has(String(id)))return false
        offersRead++
        return one==='supported'||((stage.startsWith('second')||stage==='top + recheck')&&two==='supported')
      }).map(([id])=>id)
      falseHits+=ids.filter(id=>id!==target).length
      if(target>=0){
        if(ids.includes(target)){
          relevant++
          if(n<unit)direct++
          else paraphrase++
        }
        if(ids[0]===target)first++
      }else if(!ids.length){
        held++
        if(n<3*unit)nearHeld++
      }
    }
    return {stage,offersRead,relevant,direct,paraphrase,first,falseHits,held,nearHeld}
  }))
}
