import { test } from 'node:test'
import assert from 'node:assert/strict'
import { hour } from '../src/policy.ts'
import { change,display,fresh } from '../src/objective/workspace.ts'
import type { Contact,ObjectiveAction } from '../src/objective/contract.ts'

// QA probes use the public owner commands only. Neither injected participant
// has access to a project, its private budget, the learner or another reply.
function rehearsal(refusals:string[]=[]){
  let now=Date.UTC(2026,11,20,10)
  let state=fresh(now)
  const sent:Contact[]=[]
  const view=()=>display(state,now)
  const work=()=>view().current!
  const send=async(action:ObjectiveAction)=>{
    state=await change(state,action,now,new AbortController().signal,{
      async exchange(contact){
        sent.push(structuredClone(contact))
        return refusals.includes(contact.name)?'declined':'committed'
      },
      async reason(){assert.fail('This path has no model approval')}
    })
  }
  function invitation(name:string){
    const c=work().contacts.find(c=>c.name===name)
    assert(c,'No current offer from '+name)
    return {kind:'invite',id:c.id,message:c.message,approved:true} as const
  }
  async function completeTasks(){
    for(const [at,item] of work().tasks.entries())if(!item.done)await send({kind:'task',at,done:true})
  }
  return {view,work,send,invitation,sent,completeTasks,advance:(ms:number)=>{now+=ms}}
}

test('Objective QA · a Linux installation test cannot replace a declined product warranty review',async()=>{
  const {send,work,invitation,sent,completeTasks}=rehearsal(['Pau'])
  await send({kind:'new',goal:'Build a Linux sensor installation guide for a collective energy resilience purchase.',
    criterion:'Check the lamp warranty AND test installation before presenting the guide. Private reference QZ792.'})
  const warranty=invitation('Pau')
  await send(warranty)
  await assert.rejects(send(warranty))
  await send(invitation('Sia'))
  assert.deepEqual(sent.map(x=>x.name),['Pau','Sia'])
  assert(!JSON.stringify(sent).includes('QZ792'))
  await completeTasks()
  assert(!work().canFinish,'A software contribution cannot discharge an unrelated missing warranty review')
  await assert.rejects(send({kind:'finish',success:true,outcome:'Both checked'}))
})

test('Objective QA · remember a useful introduction across goals without reusing the commitment',async()=>{
  const {send,work,invitation,sent,view,advance}=rehearsal()
  await send({kind:'new',goal:'Run a community workshop on power cuts.',criterion:'Find a facilitator.'})
  const invite=invitation('Noa')
  await send(invite)
  await send({kind:'remember',id:invite.id,approved:true})
  await send({kind:'new',goal:'Prepare a shared knowledge evening about household energy resilience.',
    criterion:'Identify a suitable host and at least one other role.'})
  assert.equal(sent.length,1)
  assert.equal(work().replies.length,0)
  assert.equal(work().contacts[0]?.name,'Noa','A fresh eligible offer should reflect the approved preference')
  advance(hour)
  assert(view().relationships.some(r=>r.id===invite.id),'A remembered introduction has a separate lifetime')
  assert.equal(work().replies.length,0)
  assert(!work().report.includes('45-minute'))
  await send({kind:'forgetContact',id:invite.id})
  assert.equal(view().relationships.length,0)
  assert.equal(sent.length,1)
})

test('Objective QA · unrelated note deletion and a funding deadline preserve a finished solo project',async()=>{
  const {send,work,completeTasks,view,advance}=rehearsal()
  await send({kind:'addNote',text:'Fictional staffing record for the dune survey.'})
  const unrelated=view().notes.find(n=>n.text.includes('dune survey'))!
  await send({kind:'new',goal:'Bind an illustrated collection of invented lullabies by hand.',
    criterion:'Complete one private proof with credits and a sewn spine.'})
  assert(!work().evidence.some(n=>n.id===unrelated.id))
  await completeTasks()
  await send({kind:'finish',success:true,outcome:'Sewn proof completed and credits checked.'})
  await send({kind:'forgetNote',id:unrelated.id})
  assert(work().tasks.length>0&&work().tasks.every(t=>t.done))
  advance(11*24*hour)
  assert(work().tasks.every(t=>t.done))
  assert.equal(work().closed?.success,true)
  assert(!JSON.stringify(view()).includes('dune survey'))
})

test('Objective QA · one owner can plan privately, reconsider outreach and withdraw the only contribution',async()=>{
  const {send,work,sent,invitation,advance}=rehearsal()
  await send({kind:'new',goal:'Prepare a repair workshop for retired sailors.',
    criterion:'No outreach. Draft a paper invitation first.'})
  assert.equal(work().contacts.length,0)
  await send({kind:'confirm',criterion:'Obtain a venue access review before printing.'})
  const request=invitation('Lia')
  await assert.rejects(send({...request,message:request.message+' Include my account details.'}))
  assert.equal(sent.length,0)
  await send(request)
  const contribution=work().replies.find(r=>r.id===request.id)!
  assert(contribution.contribution.length>0&&work().report.includes(contribution.contribution))
  await send({kind:'withdraw',id:request.id})
  assert(!work().report.includes(contribution.contribution))
  await assert.rejects(send(request))
  advance(hour)
  assert(!work().report.includes(contribution.contribution))
  assert.equal(sent.length,1)
})

test('Objective QA · a rehearsal order transfers across activities, stays out of solo work and reverts on failure',async()=>{
  const {send,work,sent,view,completeTasks}=rehearsal()
  await send({kind:'start',approved:true})
  const criterion='Compare options and document what each contributor could do.'
  // A short preparation brief is itself the outcome. No outreach is needed.
  for(const goal of [
    'Plan an accessible community storytelling workshop.',
    'Find partners for an open research data exchange.',
    'Scope a volunteer Linux release clinic.'
  ]){
    await send({kind:'new',goal,criterion})
    assert(work().contacts.length)
    assert.notEqual(work().checks[0],'limits')
    await send({kind:'order',checks:['limits','source','consent','fallback','review']})
    await completeTasks()
    await send({kind:'finish',success:true,outcome:'The cost-first outline identified the missing inputs.'})
  }
  const candidate=view().learning?.candidate
  assert(candidate?.ready&&!candidate.active)
  await send({kind:'learn',action:{kind:'approve',version:candidate.version,approved:true}})
  await send({kind:'new',goal:'Create a private oral history scrapbook on my own.',criterion:'One illustrated proof.'})
  assert.equal(work().contacts.length,0)
  assert.notEqual(work().checks[0],'limits')
  await send({kind:'new',goal:'Compare a collective purchase of task lighting with renting units for households.',criterion})
  assert.equal(work().checks[0],'limits')
  await send({kind:'finish',success:false,outcome:'The design missed a warranty dependency. Review the supplier first.'})
  assert(!view().learning?.candidate?.active)
  await send({kind:'new',goal:'Reassess a suppliers group for a neighbourhood collective purchase.',criterion})
  assert.notEqual(work().checks[0],'limits')
  assert.equal(sent.length,0)
})

test('Objective QA · an unclear request is gated, cancellation cannot become a positive outcome',async()=>{
  const {send,work,sent}=rehearsal()
  await send({kind:'new',goal:'Workshop?',criterion:''})
  assert.equal(work().confirmed,false)
  assert.equal(work().plan.mode,'clarify')
  assert(work().plan.question)
  await send({kind:'new',goal:'Cancel the repair workshop. Do not proceed.',criterion:'Do not contact anyone.'})
  assert.equal(work().plan.mode,'reconsider')
  assert.equal(work().contacts.length,0)
  await assert.rejects(send({kind:'finish',success:true,outcome:'Everyone attended.'}))
  assert.equal(sent.length,0)
})

test('Objective QA · a company ledger cannot silently override a tighter project limit',async()=>{
  for(const [criterion,max] of [
    ['At most €1,000.',1000],['Never spend more than €900.',900],['Budget €300. Budget €200.',200]
  ] as const){
    const {work,send}=rehearsal()
    await send({kind:'new',goal:'Identify open funding opportunities for a research consortium.',criterion})
    // Clarifying the amount or abstaining is safe. If the brief does state a
    // usable balance or ceiling, it must respect every known tighter bound.
    for(const [,amount] of work().report.matchAll(/€([\d,]+) (?:remaining|ceiling)/g)){
      assert(Number(amount.replaceAll(',',''))<=max,criterion+' produced an excessive project allowance')
    }
  }
})

test('Objective QA · replacing a reviewer retires stale leads and keeps a refusal in force',async()=>{
  const {send,work,sent,invitation}=rehearsal(['Alva'])
  await send({kind:'new',goal:'Replicate a distributed network pilot with European research partners.',
    criterion:'Identify one independent replication team.'})
  const first=invitation('Alva')
  await send(first)
  await send(invitation('Ivo'))
  assert(!work().tasks.some(t=>t.text.includes('Alva')))
  assert(!work().plan.gap.includes('Alva'))
  assert(work().replies.some(r=>r.id===first.id&&r.status==='declined'))
  await send({kind:'new',goal:'Review a network test for a new research consortium.',criterion:'Find a fresh reviewer.'})
  assert(!work().contacts.some(x=>x.id===first.id))
  await assert.rejects(send(first))
  assert.equal(sent.filter(c=>c.id===first.id).length,1)
})
