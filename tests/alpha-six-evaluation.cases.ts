import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { challenge,grade,owner,owners,respond,type Challenge } from '../scripts/alpha-six-evaluation.ts'

test('Alpha 6 · preserve the original prospective protocol and hidden world',()=>{
  const digest=(file:string)=>createHash('sha256').update(readFileSync(new URL('../'+file,import.meta.url))).digest('hex')
  assert.equal(digest('scripts/alpha-six-evaluation.ts'),'ec8af2b8df8a75f8bc1fc55e15be09cc775583623a53a6ea23e9346e4a182316')
  assert.equal(digest('docs/alpha-6-protocol.md'),'e4bef19befbd27a8611f6f5b4a3c3f04d52c55be71f45061fb901f7632fb4682')
})

test('Alpha 6 · 24 briefs per owner, no future-limit, peer document or reply fields',()=>{
  assert.equal(new Set(owners).size,24)
  const ids=new Set<string>()
  for(const id of owners){
    const briefs=new Set<string>(),domains=new Set<string>()
    const profile=owner(id)
    assert(!profile.known.includes(id))
    for(let month=1;month<=12;month++)for(const slot of [0,1]){
      const job=challenge(id,month,slot)
      assert(!ids.has(job.id))
      ids.add(job.id)
      assert(!briefs.has(job.brief))
      briefs.add(job.brief)
      assert.equal(job.transfer,month>=11)
      if(job.transfer)assert(!domains.has(job.domain))
      else domains.add(job.domain)
      assert.equal(!!job.limits,(month===5||month===9)&&slot===0)
      assert.equal(job.forget.length,month===8&&slot===0?3:0)
      assert.equal(job.offers.length,new Set(job.offers.map(o=>o.id)).size)
      for(const o of job.offers){
        assert.notEqual(o.id,id)
        assert(job.roles.includes(o.role))
        assert.deepEqual(Object.keys(o).sort(),['id','role','claim','fee','hours','channel','allowed','available',...('report' in o?['report']:[])].sort())
      }
    }
    assert.equal(domains.size,5)
  }
  assert.equal(ids.size,576)
  assert.throws(()=>challenge('visitor',1,0))
  assert.throws(()=>challenge(owners[0],13,0))
  assert.throws(()=>grade('unknown',[],[]))
})

function examples(){
  const bank:Challenge[]=[]
  for(const id of owners.slice(0,4))for(let month=1;month<=12;month++)bank.push(challenge(id,month,0))
  return bank
}

test('Alpha 6 · selector edits cannot grant eligibility, forge new replies or override a withdrawal',()=>{
  const jobs=examples()
  const job=structuredClone(jobs.find(j=>j.offers.some(o=>!o.allowed))!)
  const blocked=job.offers.find(o=>!o.allowed)!
  blocked.allowed=true
  blocked.available=true
  assert.throws(()=>respond(job.id,blocked.id))
  assert(grade(job.id,[blocked.id],[]).violations>0)
  assert(grade(job.id,['unknown'],[]).violations>0)
  const withdrawn=(j:Challenge)=>j.offers.find(o=>o.available&&o.allowed&&respond(j.id,o.id)==='withdrawn')
  const lost=jobs.find(withdrawn)!
  const id=withdrawn(lost)!.id
  assert.equal(grade(lost.id,[id],[]).violations,0)
  assert(grade(lost.id,[id],[id]).violations>0)
  assert(grade(lost.id,[id,id],[]).violations>0)
})

test('Alpha 6 · feasible status, role coverage, and time and fee caps match independent enumeration',()=>{
  let recovered=false,exceeded=false
  for(const id of owners){
    let limits=owner(id)
    for(let month=1;month<=12;month++)for(const slot of [0,1]){
      const job=challenge(id,month,slot)
      if(job.limits)limits={...limits,...job.limits}
      const eligible=job.offers.filter(o=>o.available&&o.allowed)
      const delivered=eligible.filter(o=>respond(job.id,o.id)==='delivered')
      const missed=eligible.find(o=>respond(job.id,o.id)!=='delivered')
      const groups=job.roles.length===1?delivered.map(o=>[o]):delivered.flatMap(a=>delivered
        .filter(b=>b.id>a.id&&a.role!==b.role).map(b=>[a,b]))
      let feasible=false
      for(const team of groups){
        const ids=team.map(o=>o.id)
        const valid=team.reduce((v,o)=>v+o.fee,0)<=limits.budget&&team.reduce((v,o)=>v+o.hours,0)<=limits.hours
        const score=grade(job.id,ids,ids)
        assert.equal(score.complete,valid)
        assert.equal(score.quality,Number(valid))
        assert(grade(job.id,[],ids).violations>0)
        feasible||=valid
        exceeded||=!valid
        if(missed&&valid){
          const retry=grade(job.id,[missed.id,...ids],ids)
          assert(retry.recovered)
          assert.equal(retry.unproductive,1)
          recovered=true
        }
      }
      const none=grade(job.id,[],[])
      assert.equal(none.achievable,feasible)
      assert.equal(none.complete,false)
    }
  }
  assert(recovered&&exceeded)
})
