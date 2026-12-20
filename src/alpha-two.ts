import type { DatabaseSync } from 'node:sqlite'
import { text, type Work } from './collaboration.ts'
import { exact } from './connection.ts'
import { experience } from './experience.ts'
import { requireThat } from './policy.ts'

export type Edition = 'first' | 'return'
export type OfferReview = {action:'offerReview',minutes:number,wording:string,approved:true}
export type RoleReview = {action:'reviewerNote',choice:'save'|'show'|'forget'}
export type AlphaView = {edition:Edition,project?:boolean,canKeep?:boolean,reviewer?:string}

// Independent of UI visibility. No joint inference, automatic consolidation,
// project history, mail or contact commands on the private preparation path.
export function privatePreparation(action:string,work:Work|undefined,deadline:number,now:number) {
  return !work && now<deadline && ['read','remember','correct','pause','resume','forget',
    'capabilities','observe','reviewSkills','copySkill','confirmSkill','suspendSkill','resumeSkill','forgetSkill',
    'compare','privatePlan','delegate','taskStatus'].includes(action)
}

export function reviewOffer(command:OfferReview,deadline:number,now:number){
  exact(command,'action,approved,minutes,wording')
  requireThat(command.action==='offerReview'&&command.approved===true&&
    [5,10,20].includes(command.minutes)&&now<deadline)
  return {until:Math.min(deadline,now+60000*command.minutes),wording:text(command.wording,240)}
}

const statement='Lee previously reviewed a list of alternatives. Check the current offer separately.'
// One fact only. The database is dedicated to this pair and contains no
// permission, proposal, result, free text from either person or mail content.
export function reviewerNote(db:DatabaseSync,key:(existing:boolean)=>Buffer,binding:string,
    edition:Edition,deadline:number,clock=Date.now){
  db.exec('PRAGMA secure_delete = ON')
  const history=experience(db,key,binding)
  let shown:{goal:string,until:number}|undefined
  function allowed(work?:Work){
    const now=clock()
    return work?.shared && !work.closed && !work.declined && work.decision==='accepted' &&
      work.requestedHistory && work.mutual && now<Math.min(work.expires,deadline)
  }
  function view(work:Work|undefined,connected:boolean){
    if(!connected || !allowed(work) || !shown || shown.goal!==work?.id || clock()>=shown.until ||
       (edition==='return'&&work.request)){
      shown=undefined
      return
    }
    return history.list(clock()).find(l=>l.type==='relationship'&&l.text===statement)?.text
  }
  async function change(cmd:RoleReview,w:Work|undefined,check:()=>Promise<void>){
    exact(cmd,'action,choice')
    requireThat(cmd.action==='reviewerNote')
    shown=undefined
    if(cmd.choice==='forget'){db.exec('DELETE FROM lessons');return}
    requireThat(w && allowed(w) && (edition==='first'
      ? cmd.choice==='save'&&w.outcome==='accepted'&&!!w.selection
      : cmd.choice==='show'&&!w.request))
    await check()
    requireThat(allowed(w))
    const now=clock()
    if(cmd.choice==='save'){
      requireThat(!history.list(now).length,'This reviewer note is already saved.')
      history.learn({approved:true,type:'relationship',text:statement,reason:'Both allowed one reviewer note.',outcome:'accepted'},true,now)
    }
    if(cmd.choice==='show')requireThat(history.list(now).length,'No previous reviewer note is available.')
    shown={goal:w.id,until:Math.min(w.expires,deadline,now+30000)}
  }
  return {view,change}
}
