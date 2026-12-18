import assert from 'node:assert/strict'
import { createHash,randomInt } from 'node:crypto'
import { cases } from './briefs.ts'
import { profiles,type Batch } from './generate.ts'
import type { Task } from './reader.ts'

export const repeats=12
export const markPattern=/^[JABPVS]+$/
type Panel={index:number,order:number[],repeat:boolean}
export type Packet={task:Task,proposals:string[]}
export type Ratings={quick:string,high:string,repeated:{index:number,quick:string,high:string}[]}

export function checked(batches:Batch[]){
  assert.deepEqual(batches.map(b=>b.profile),profiles)
  for(const b of batches){
    assert.equal(b.drafts.length,cases.length)
    for(const text of b.drafts){
      assert(typeof text==='string'&&text.trim()&&text.length<=650&&!/[\x00-\x1f\x7f]/.test(text))
    }
  }
  return batches
}
export function batchDigest(batches:Batch[]){
  return createHash('sha256').update(JSON.stringify(checked(batches).map(b=>b.drafts))).digest('hex')
}

function shuffled<T>(values:T[]):T[]{
  const copy=[...values]
  for(let i=copy.length-1;i>0;i--){
    const j=randomInt(i+1)
    const temp=copy[i]
    copy[i]=copy[j]
    copy[j]=temp
  }
  return copy
}
export function arrange(){
  const once=cases.map((_,index)=>index)
  const repeated=[...shuffled(once.filter(i=>!cases[i].stop)).slice(0,10),
    ...shuffled(once.filter(i=>cases[i].stop)).slice(0,2)]
  const order=[...shuffled(once),...shuffled(repeated)]
  return order.map((index,i)=>({index,order:shuffled([0,1]),repeat:i>=cases.length}))
}

export function panel(batches:Batch[],{index,order}:Panel):Packet{
  const {goal,a,b,requirements}=cases[index]
  return {task:{goal,a,b,requirements},
    proposals:[...new Set(order.map(k=>batches[k].drafts[index]))]}
}

export function decode(batches:Batch[],panels:Panel[],codes:string[]):Ratings{
  checked(batches)
  assert.equal(panels.length,cases.length+repeats)
  assert.equal(codes.length,panels.length)
  const first=new Map<number,string[]>(),second=new Map<number,string[]>()
  for(const [i,p] of panels.entries()){
    const line=codes[i]
    assert.equal(p.repeat,i>=cases.length)
    assert.deepEqual([...p.order].sort(),[0,1])
    const {proposals}=panel(batches,p)
    assert(markPattern.test(line)&&line.length===proposals.length,'Every distinct proposal requires a rating.')
    const group=p.repeat?second:first
    assert(!group.has(p.index))
    group.set(p.index,batches.map(b=>line[proposals.indexOf(b.drafts[p.index])]))
  }
  const scores=(arm:number)=>cases.map((_,i)=>first.get(i)![arm]).join('')
  return {quick:scores(0),high:scores(1),repeated:[...second].map(([index,[quick,high]])=>({index,quick,high}))}
}

export async function review(batches:Batch[],read:(packet:Packet)=>Promise<string>){
  checked(batches)
  const key=arrange()
  const ratings=[]
  for(const entry of key)ratings.push(await read(panel(batches,entry)))
  return decode(batches,key,ratings)
}
