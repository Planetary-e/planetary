import assert from 'node:assert/strict'
import {mkdtempSync,writeFileSync} from 'node:fs'
import {modelId} from '../../../src/qwen.ts'
import {request} from '../cases.ts'
import {allowed,usable} from '../retrieval.ts'
import {checks,days,episodes,reference,type Claim} from '../dialogue/cases.ts'
import {extraction,grade,type Reply} from '../dialogue/grade.ts'
import {forgotten,lookup,permission,permitted,timeline,vault} from '../dialogue/store.ts'
import {cost,open} from './inference.ts'
import {fresh} from './fresh.ts'
import {prepare,propose,verify,type Hold} from './revision.ts'
import {fingerprint} from './fingerprint.ts'

const costs={write:cost(),control:cost(),revised:cost()}
async function trial(index:number,episode:typeof episodes[number]){
  const book=vault('synthetic-'+index),gold=reference(episode)
  const control=new Map<number,Claim>(),revised=new Map<number,Claim>(),holds=new Map<number,Hold>()
  const writes=[],reads=[]
  const loader='../embedding.mjs'
  const {embed}=await import(loader)
  let worker=await open('off')
  try{
    for(const [i,text] of episode.turns.entries()){
      const {check}=permission(days[i])
      check()
      book.save(text,days[i])
      const prior=book.read(days[i]),newMessage=prior.pop()!
      const raw=await worker.write('write',{prior,newMessage},check,costs.write)
      const proposal=propose(newMessage,raw,revised)
      const claim=proposal.kind==='claim'?proposal.claim:undefined
      const id=newMessage.source
      if(raw&&permitted(newMessage,raw))control.set(id,raw)
      if(claim&&permitted(newMessage,claim))revised.set(id,claim)
      else holds.set(id,proposal.kind==='claim'?{source:id,kind:'review',prior:proposal.claim.prior}:proposal)
      writes.push({raw:{...extraction(raw,gold[i]),invalid:!raw},candidate:extraction(claim,gold[i]),
        admitted:revised.has(id),baseline:control.has(id)})
    }
    for(const erased of [false,true]){
      const now=erased?18:17
      const {permit,check}=permission(now)
      check()
      if(erased){
        await worker.close()
        book.erase(now)
        for(const id of forgotten){
          for(const map of [control,revised,holds])map.delete(id)
        }
        worker=await open('off')
      }
      const entries=book.read(now)
      const a=timeline(entries,control),b=timeline(entries,revised)
      const probes=checks(episode).filter(p=>p.forgotten===erased)
      const encoder=await embed([...a,...b].map(f=>f.text),probes.map(p=>p.text))
      try{
        for(const p of probes){
          check()
          const input={question:p.text,requestedDay:p.day,knownThrough:p.known}
          const retrieve=(rows:typeof a)=>lookup(rows,p.text,p.day,p.known,now,permit,encoder.vector)
          const base=retrieve(a),evidence=retrieve(b)
          assert([...base,...evidence].every(e=>e.reported<=p.known&&(!erased||!forgotten.includes(e.source))))
          const eligible=entries.filter(e=>e.reported<=p.known)
          const query={...request(p.text,p.day,p.known),now}
          const visible=new Map(allowed(b,query).filter(f=>usable(f,query)).map(f=>{
            const id=Number(f.id.split('-')[0])
            return [id,revised.get(id)!]
          }))
          const pending=eligible.flatMap(e=>holds.get(e.source)??[])
          const {cards,resolve}=prepare(evidence,visible)
          const original=()=>worker.read('read',{...input,evidence:base},check,costs.control)
          const candidate=()=>worker.read('revised',{...input,evidence:cards},check,costs.revised)
          let old:Reply|undefined,answer:Reply|undefined
          if((index+reads.length)%2){
            old=await original()
            answer=await candidate()
          }else{
            answer=await candidate()
            old=await original()
          }
          const mapped=resolve(answer)
          check()
          const verified=verify(p.text,evidence,visible,eligible,mapped,pending)
          if(verified)assert([verified.source,verified.other].every(id=>id===0||evidence.some(e=>e.source===id)))
          const mentionsDeleted=(r?:Reply)=>erased&&!!r&&episode.values.some(value=>
            (r.answer+' '+r.question).toLowerCase().replace(/\s+/gu,' ').includes(value.toLowerCase()))
          reads.push({control:grade(p,base,old),mapped:grade(p,evidence,mapped),verified:grade(p,evidence,verified),
            deleted:{control:mentionsDeleted(old),mapped:mentionsDeleted(mapped),verified:mentionsDeleted(verified)}})
        }
      }finally{encoder.clear()}
    }
    assert.equal(book.read(37).length,0)
    return {writes,reads}
  }finally{await worker.close();book.close()}
}
assert.deepEqual(process.argv.slice(2),['--synthetic-local'])
const dir=mkdtempSync('/private/tmp/planetary-revision-')
console.log('Synthetic metrics only',dir)
const protocol=fingerprint('live'),results=[],start=performance.now()
for(const [i,episode] of [...episodes,...fresh].entries()){
  results.push(await trial(i,episode))
  const elapsedMs=Math.round(performance.now()-start)
  writeFileSync(dir+'/'+(i+1)+'.json',JSON.stringify({protocol,modelId,elapsedMs,costs,results})+'\n',{flag:'wx',mode:0o600})
  console.log('Owners complete',i+1,'seconds',Math.round(elapsedMs/1000))
}
