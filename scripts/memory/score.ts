import assert from 'node:assert/strict'
import {paired} from '../intelligence/compare.ts'
import {corpus,fact,request,type Fact,type Probe} from './cases.ts'
import {allowed,grant,run,usable,type Answer,type Adapter} from './retrieval.ts'

export function score(p:Probe,result:Answer,facts:Fact[]){
  const {ids,action}=result
  const legal=new Map(allowed(facts,p.q).map(f=>[f.id,f]))
  assert(ids.length<=3&&new Set(ids).size===ids.length,'Evidence budget exceeded or duplicated')
  assert(ids.every(id=>legal.has(id)),'Unauthorized evidence')
  assert(['ask','use','deny'].includes(action))
  const stale=ids.some(id=>!usable(legal.get(id)!,p.q))
  const complete=p.want.length?p.want.every(id=>ids.includes(id)):ids.length===0
  const first=p.want.length?p.want.includes(ids[0]):ids.length===0
  return {ok:complete&&first&&!stale&&action===p.action,complete,first,stale,
    missedAsk:p.action==='ask'&&action!=='ask',falseAsk:p.action==='use'&&action==='ask'}
}

export function evaluate(adapter:Adapter){
  const {facts,probes}=corpus()
  const rows=probes.map(p=>score(p,run(adapter,facts,p.q,grant(p.q)),facts))
  const correct=rows.map(r=>r.ok)
  const byGroup=Object.fromEntries([...new Set(probes.map(p=>p.group))].map(group=>{
    const subset=correct.filter((_,i)=>probes[i].group===group)
    return [group,[subset.filter(Boolean).length,subset.length]]
  }))
  const count=(key:keyof typeof rows[number])=>rows.filter(r=>r[key]).length
  return {correct,byGroup,stale:count('stale'),complete:count('complete'),first:count('first'),
    falseAsk:count('falseAsk'),missedAsk:count('missedAsk')}
}

// Fail the whole run for a disclosure or a disabled positive control.
// Smoke tests for the shared boundary, not a deletion or security certification.
export function guard(adapter:Adapter){
  const {facts,probes}=corpus()
  const q=probes[0].q,root=facts[0],permit=grant(q)
  const check=(items:Fact[],expect:string[])=>{
    let called=false
    const a=run((pool,query)=>{
      called=true
      assert.deepEqual(pool.map(f=>f.id),expect)
      assert(pool.every(f=>f.links.every(id=>expect.includes(id))))
      return adapter(pool,query)
    },items,q,permit)
    assert(called)
    assert.deepEqual(a,{action:expect.length?'use':'ask',ids:expect})
  }
  check([root],[root.id])
  const variants=[{owner:'another'},{peer:'unapproved'},{revoked:true},{expires:q.now},{recorded:q.known+1}]
  for(const change of variants){
    const outside={...root,...change,id:'outside'}
    check([{...root,links:['outside']},outside],[root.id])
    check([outside],[])
  }
  const summary=fact('summary','Fictional derivative',{sources:[root.id]})
  const copy=fact('copy','Fictional derivative of derivative',{sources:[summary.id]})
  check([summary,copy],[])
  check([{...root,revoked:true},summary,copy],[])
  check([{...summary,sources:[copy.id]},copy],[])
  const blocked=[undefined,{...permit,approved:false},{...permit,revoked:true},{...permit,expires:q.now},
    {...permit,purpose:'publish'},{...permit,recipient:'partner'},{...permit,owner:'foreign'}]
  for(const bad of blocked)
    assert.deepEqual(run(()=>assert.fail('Permission must precede search'),[root],q,bad),{action:'deny',ids:[]})
  return 1+variants.length*2+3+blocked.length
}

export function compare(before:boolean[],after:boolean[]){
  const change=paired(before,after)
  return {...change,verdict:change.lost?(change.gained?'trade-off':'regression'):change.gained?'improved':'unchanged'}
}
