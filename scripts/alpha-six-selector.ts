import { evidence,priority,type Experience } from '../src/objective/relationships.ts'

// Research policy. This module has no simulator, answer bank, mailbox or
// network handle. Times are virtual days. The caller releases one job.
export type Limits={budget:number,hours:number}
export type Listing={role:string,id:string,fee:number,hours:number,available:boolean,allowed:boolean}
export type Plan='normal'|'adaptive'|'fixed'
export type Rules={history:boolean,plan:Plan,checklist:boolean,days:number}
export function fits(items:Listing[],limits?:Limits){
  return !limits||items.reduce((s,p)=>s+p.fee,0)<=limits.budget&&items.reduce((s,p)=>s+p.hours,0)<=limits.hours
}

export function personalSelector(rules:Rules,initial?:Limits){
  let history:Experience[]=[],limits=initial&&{...initial}
  let active=false,misses=0
  function restore(){active=false;misses=0}
  function begin(now:number,forget:string[],update?:Limits){
    if(update)limits={...update}
    history=history.filter(e=>now>=e.at&&now<e.until)
    const before=history.length
    history=history.filter(e=>!forget.includes(e.id))
    return before-history.length
  }
  function select(needed:string[],list:Listing[],retained:Listing[],now:number){
    const choices=list.filter(p=>p.available&&p.allowed&&fits([...retained,p],limits))
    const count=(role:string)=>choices.filter(o=>o.role===role).length
    const order=[...needed]
    if(active||rules.plan==='fixed')order.sort((a,b)=>count(a)-count(b))
    const weight=(p:Listing)=>priority(evidence(history,p.id,p.role,now))
    if(!rules.checklist)choices.sort((a,b)=>weight(b)-weight(a)||a.fee-b.fee||a.hours-b.hours)
    // Require a feasible way to fill all remaining roles before releasing
    // the first request. Replan from scratch after each reply.
    function feasible(i:number,plan:Listing[]):boolean{
      if(i===order.length)return true
      return choices.some(p=>p.role===order[i]&&!plan.some(q=>q.id===p.id)&&
        fits([...plan,p],limits)&&feasible(i+1,[...plan,p]))
    }
    return choices.find(p=>p.role===order[0]&&feasible(1,[...retained,p]))
  }
  function observe(p:Listing,result:'failed'|'delivered'|'withdrawn'|'refused',now:number){
    if(!rules.history)return
    if(result==='withdrawn'||result==='refused'){
      history=history.filter(e=>e.id!==p.id)
      return
    }
    history.push({id:p.id,role:p.role,result,at:now,until:now+rules.days})
  }
  function finish(complete:boolean){
    if(rules.plan!=='adaptive')return
    if(!complete)misses++
    else if(active)misses=0
    if(misses<2)return
    if(active){restore();return 'restored'}
    active=true
    misses=0
    return 'adopted'
  }
  return {begin,select,observe,finish,restore,isActive:()=>active,forgetHistory:()=>{history=[]}}
}
