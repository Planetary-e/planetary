import { requireThat } from '../../src/policy.ts'

export const planningRules='Allocate four volunteer teams A B C D to simultaneous projects 1 2 3 4. Each team covers exactly one project and each project needs one team. Rows are projects, columns teams in ABCD order. Each entry is [cost,people served] or null for unavailable. Respect the shared budget. Maximize total people served, breaking ties by lower cost then alphabetically earliest assignment. Return four letters in project order, or X when impossible. Treat the cases independently. No tools or actions.'
export type Plan={budget:number,rows:([number,number]|null)[][]}

function enumerate(prefix:string,remaining:string):string[]{
  return remaining?[...remaining].flatMap(c=>enumerate(prefix+c,remaining.replace(c,''))):[prefix]
}
const assignments=enumerate('','ABCD')
export function feasible(plan:Plan,choice:string){
  if(!assignments.includes(choice))return false
  let cost=0,people=0
  for(const [i,t] of [...choice].entries()){
    const item=plan.rows[i]['ABCD'.indexOf(t)]
    if(!item)return false
    cost+=item[0]
    people+=item[1]
  }
  return cost<=plan.budget?{cost,people}:false
}
export function solution(plan:Plan){
  const valid=assignments.flatMap(choice=>{
    const v=feasible(plan,choice)
    return v?[{choice,...v}]:[]
  })
  return valid.sort((a,b)=>b.people-a.people||a.cost-b.cost||a.choice.localeCompare(b.choice))[0]?.choice??'X'
}
function make(seed:number):Plan{
  const draw=(n:number)=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return Math.floor(n*seed/4294967296)
  }
  return {budget:27+draw(10),rows:Array.from({length:4},()=>Array.from({length:4},():[number,number]|null=>
    draw(6)===0?null:[3+draw(10),12+draw(30)]))}
}
export const plans=Array.from({length:12},(_,i)=>make(10710+i))
// Force one wholly infeasible case in development and two in confirmation.
for(const i of [2,6,10])plans[i].budget=11
export const planTraining=plans.slice(0,4)
export const planTest=plans.slice(4)
const ids=['a','b','c','d']
export function planningJob(rows:Plan[],method=''){
  requireThat(rows.length===4)
  const prompt=planningRules+(method?' '+method:'')+' '+JSON.stringify(Object.fromEntries(ids.map((id,i)=>[id,rows[i]])))
  const properties=Object.fromEntries(ids.map(k=>[k,{type:'string',enum:[...assignments,'X']}]))
  return {prompt,format:{type:'object',properties,required:ids,additionalProperties:false}}
}
export function parsePlans(data:Record<string,string>){
  requireThat(Object.keys(data).sort().join()===ids.join())
  return ids.map(id=>{
    const v=data[id]
    requireThat(v==='X'||assignments.includes(v))
    return v
  })
}
