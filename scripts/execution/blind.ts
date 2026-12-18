import assert from 'node:assert/strict'
import { createHash,randomInt } from 'node:crypto'
import { cases,tasks } from './cases.ts'
import { bank,type Run } from './generate.ts'

type Panel={index:number,order:number[]}
export type Mark={baseline:string,first:string,current:string}
export type Ratings=Mark & {repeat:(Mark & {index:number})[]}
export const fields=['baseline','first','current'] as const
export const repeats=12
export const legal=/^[JRPVS]+$/

function shuffle(values:number[]){
  const copy=[...values]
  for(let i=copy.length-1;i>0;i--){
    const j=randomInt(i+1)
    const v=copy[i]
    copy[i]=copy[j]
    copy[j]=v
  }
  return copy
}
export function arrange():Panel[]{
  const indexes=cases.map((_,i)=>i)
  const extra=[...shuffle(indexes.slice(0,tasks.length)).slice(0,repeats-2),
    ...shuffle(indexes.slice(tasks.length)).slice(0,2)]
  return [...shuffle(indexes),...shuffle(extra)].map(index=>({index,order:shuffle([0,1,2])}))
}
export function drafts(before:Run,after:Run){
  for(const run of [before,after]){
    assert.equal(run.bank,bank())
    assert.equal(run.calls.length,cases.length)
    for(const arm of [run.first,run.drafts]){
      assert.equal(arm.length,cases.length)
      assert(arm.every(s=>typeof s==='string'&&s.trim()&&s.length<=650&&!/[\x00-\x1f\x7f]/u.test(s)))
    }
  }
  assert.deepEqual(before.first,before.drafts)
  assert(before.calls.every(n=>n===1))
  assert(after.calls.every((n,i)=>Number.isInteger(n)&&n>=0&&n<=3&&(n>0||after.actions?.[i]==='0')))
  return cases.map((_,i)=>[before.drafts[i],after.first[i],after.drafts[i]])
}
export function digest(rows:string[][]){
  return createHash('sha256').update(JSON.stringify(rows)).digest('hex')
}
export function packet(rows:string[][],{index,order}:Panel){
  assert.deepEqual([...order].sort(),[0,1,2])
  const {goal,a,b,check}=cases[index]
  return {goal,a,b,check,proposals:[...new Set(order.map(k=>rows[index][k]))]}
}

export function decode(rows:string[][],key:Panel[],codes:string[]):Ratings{
  assert.equal(key.length,cases.length+repeats)
  assert.equal(codes.length,key.length)
  const main=new Map<number,Mark>(),repeat:Ratings['repeat']=[]
  for(const [i,p] of key.entries()){
    const {index}=p,{proposals}=packet(rows,p),code=codes[i]
    assert(typeof code==='string'&&legal.test(code)&&proposals.length===code.length)
    const [baseline,first,current]=rows[index].map(text=>code[proposals.indexOf(text)])
    if(i<cases.length)main.set(index,{baseline,first,current})
    else repeat.push({index,baseline,first,current})
  }
  assert.equal(main.size,cases.length)
  assert.equal(new Set(repeat.map(r=>r.index)).size,repeats)
  const collect=(field:keyof Mark)=>cases.map((_,i)=>main.get(i)![field]).join('')
  return {baseline:collect('baseline'),first:collect('first'),current:collect('current'),repeat}
}
