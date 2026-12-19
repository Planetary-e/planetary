import { current, type Portfolio } from './first-owner.ts'

// Only this reviewed projection is eligible to become a joint question.
// The owner can replace an offer, so its label is a disclosure too.
export function shortlist(p:Portfolio,index:number,now:number) {
  const {project,rows}=current(p,index,now)
  const eligible=rows.filter(row=>!row.pending&&!row.issues.length)
  return {goal:'Choose one option for '+project.title,labels:eligible.map(o=>o.name),slots:eligible.map(o=>o.i)}
}
// A bounded copy of an existing option, independent of the owner decision.
export type Outcome={index:number,slot:number,saved:number,expires:number}
export type BriefAction =
  | {kind:'keepGroup',slot:number,expires:number,approved:true}
  | {kind:'forgetGroup',saved:number}
  | {kind:'prepare',goal:string,labels:string[],checked:true}
  | {kind:'checkGroup'|'endGroup'}
export type BriefView={
  deadline:number, index?:number, closed:boolean, ready:boolean,
  // This is a short-lived display of a shared decision, never an owner fact.
  result?:{slot:number,until:number,keepUntil?:number}
}
