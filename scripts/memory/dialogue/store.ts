import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {DatabaseSync} from 'node:sqlite'
import {notebook} from '../../../src/memory.ts'
import {authorize,hour} from '../../../src/policy.ts'
import {fact,request,type Fact} from '../cases.ts'
import {grant,run,scope,search,usable,type Vector} from '../retrieval.ts'
import {days,type Claim} from './cases.ts'

export type Entry={source:number,reported:number,text:string}
export type Evidence={source:number,reported:number,text:string,effective?:number}
type Version=Fact&{origin:number,related:number}
export const forgotten=[1,5,6,8]
export function vault(owner:string){
  const db=new DatabaseSync(':memory:'),key=randomBytes(32)
  const open=()=>notebook(db,{role:'a',name:owner,key:()=>key})
  const book=open()
  // One simulation day advances the storage clock by one hour.
  const at=(day:number)=>(day+1)*hour
  function save(text:string,day:number){
    const now=at(day)
    book.change({action:'remember',text,approved:true,kind:'knowledge',hours:24},book.current(now).revision,now)
  }
  function read(day:number):Entry[]{
    return open().current(at(day)).notes.map(n=>{
      const reported=n.created/hour-1
      return {source:days.indexOf(reported)+1,reported,text:n.text}
    })
  }
  function erase(day:number){
    const now=at(day)
    for(const n of book.current(now).notes){
      if(forgotten.includes(days.indexOf(n.created/hour-1)+1))
        book.change({action:'forget',id:n.id},book.current(now).revision,now)
    }
    assert.deepEqual(read(day).map(r=>r.source),[2,3,4,7])
  }
  return {save,erase,read,close(){db.close();key.fill(0)}}
}

// A simulated owner approves exactly two specific replacement links.
// The model never sees the approvals. Wrong targets cannot retire another entry.
export function permitted(entry:Entry,c:Claim){
  if(c.operation==='skip')return true
  if(!c.value.trim()||!entry.text.toLowerCase().includes(c.value.trim().toLowerCase())||
    !c.label.trim()||c.label.length>120||c.day<1||c.day>entry.reported||
    c.related<0||c.related>=entry.source)return false
  if(c.operation==='add')return c.prior===0
  if(c.operation==='replace')return entry.source===5&&c.prior===1||entry.source===6&&c.prior===5
  return c.operation==='dispute'&&c.prior>0&&c.prior<entry.source
}

export function timeline(entries:Entry[],claims:Map<number,Claim>){
  const rows:Version[]=[]
  for(const entry of entries){
    const {source,reported}=entry
    const c=claims.get(source)
    if(!c||!permitted(entry,c)||c.operation==='skip')continue
    const prior=rows.find(f=>f.origin===c.prior&&f.until===90&&f.start<=c.day&&c.day<f.end)
    if(c.prior&&!prior)continue
    if(c.related&&!entries.some(e=>e.source===c.related))continue
    if(prior&&c.operation==='replace'){
      prior.until=reported
      if(prior.start<c.day)rows.push({...prior,id:prior.id+'-'+reported,end:c.day,recorded:reported,until:90})
    }
    rows.push({...fact(String(source),c.label+' — '+c.value,{slot:prior?.slot??String(source),
      value:c.value,start:c.day,recorded:reported}),origin:source,related:c.related})
  }
  for(const row of rows)row.links=rows.filter(other=>other.related===row.origin||row.related===other.origin).map(v=>v.id)
  return rows
}

export function permission(now:number){
  const q={...request('',now,now),now}
  const permit=grant(q)
  permit.expires=25
  return {permit,check:()=>authorize(permit,scope(q),now)}
}
export function lookup(rows:Version[],text:string,day:number,known:number,now:number,
  permit:ReturnType<typeof grant>,vector?:Vector,only?:number[]):Evidence[]{
  const q={...request(text,day,known),now}
  const result=run(only?pool=>({action:'use',ids:pool.filter(f=>usable(f,q)&&
    only.includes(Number(f.id.split('-')[0]))).map(f=>f.id)}):search('graph',vector),rows,q,permit)
  assert.notEqual(result.action,'deny')
  return result.ids.map(id=>{
    const f=rows.find(row=>row.id===id)!
    assert(usable(f,q))
    return {source:f.origin,reported:days[f.origin-1],effective:f.start,text:f.text}
  })
}
