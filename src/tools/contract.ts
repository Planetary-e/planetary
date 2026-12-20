import { requireThat } from '../policy.ts'

export const goals=['reach','balance'] as const
export type Goal=typeof goals[number]
export type Cell=[number,number]|null
export type Plan={budget:number,rows:Cell[][]}
export type Request={goal:Goal,plan:Plan,reserve:number}
export type Program={goal:Goal,where:string,order:string[]}
export type Choice={choice:string,cost:number,people:number,minimum:number}
export const none:Choice={choice:'X',cost:0,people:0,minimum:0}
export function shape(x:unknown,keys:string){
  requireThat(x&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype)
  const fields=Object.keys(x).sort()
  requireThat(fields.length===keys.split(',').length&&fields.join()===keys)
}
function amount(x:number){
  requireThat(Number.isSafeInteger(x)&&x>=0&&x<=100000,'Use whole numbers between 0 and 100000.')
}
export function validate(req:Request){
  shape(req,'goal,plan,reserve')
  requireThat(goals.includes(req.goal))
  shape(req.plan,'budget,rows')
  amount(req.reserve)
  amount(req.plan.budget)
  requireThat(req.reserve<=req.plan.budget,'The reserve exceeds the budget.')
  const rows=req.plan.rows
  requireThat(Array.isArray(rows)&&rows.length===4)
  for(const row of rows){
    requireThat(Array.isArray(row)&&row.length===4)
    for(const entry of row){
      if(entry===null)continue
      requireThat(Array.isArray(entry)&&entry.length===2)
      amount(entry[0])
      amount(entry[1])
    }
  }
}

// The reserve stage never increases a limit. It exposes only the resulting
// budget to the assignment stage, which cannot read an owner's workspace.
export function available(req:Request):Plan{
  validate(req)
  return {budget:req.plan.budget-req.reserve,rows:req.plan.rows}
}

export function describe(goal:Goal){
  return goal==='reach'?'Maximize total attendance':'Maximize the smallest group, then total attendance'
}
export function discover(goal:Goal){
  requireThat(goals.includes(goal))
  return {id:'allocate/'+goal,description:describe(goal)+'. Prefer lower total cost, then alphabetical team order.',
    input:'Four activities, four teams, costs and attendance estimates, spending limit',effect:'local calculation only'}
}

// Trusted implementation and comparator. Enumerate in lexical order.
// No generated program supplies its own correctness or feasibility test.
export function reference(plan:Plan,goal:Goal):Choice{
  let best=none
  function visit(choice:string,cost:number,people:number,minimum:number){
    if(choice.length===4){
      const difference=goal==='balance'?minimum-best.minimum:0
      if(best.choice==='X'||(difference||people-best.people||best.cost-cost)>0)
        best={choice,cost,people,minimum}
      return
    }
    for(const [team,cell] of plan.rows[choice.length].entries()){
      const label='ABCD'[team]
      if(cell&&!choice.includes(label)&&cost+cell[0]<=plan.budget)
        visit(choice+label,cost+cell[0],people+cell[1],Math.min(minimum,cell[1]))
    }
  }
  visit('',0,0,Infinity)
  return best
}
export function builtin(req:Request){
  return reference(available(req),req.goal)
}
