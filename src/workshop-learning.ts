import type { DatabaseSync } from 'node:sqlite'
import { notebook } from './memory.ts'
import { experience } from './experience.ts'
import { exact } from './connection.ts'
import { liveWork, type Work } from './collaboration.ts'
import { requireThat } from './policy.ts'

export type Round='workshop'|'pickup'
export type LessonAction='saveLimit'|'correctLimit'|'forgetLimit'|'adoptCheck'|'restoreManual'|'rememberRoles'|'reviewRoles'|'forgetRoles'
export type LearningCommand={action:'workshopLesson',choice:LessonAction}
export const vanOffer='I can check the van only.'
const former='Lee checked equipment and volunteer shifts.'
const method='Check for a common slot before asking a third person.'

// Inputs are the organizer's current checks and a freshly approved contribution.
// No venue evidence is accepted by this function.
export function preflight(enabled:boolean,criteria?:string,answer?:string) {
  if(!enabled || !criteria || !answer)return
  return [...'ABCD'].filter(id=>criteria.includes(id)&&answer.includes(id)).join('')
}

export function affordable(limit:number,prices:number[]){
  return prices.map((price,i)=>price<=limit?'ABCD'[i]:'').join('')
}

export function workshopLearning(db:DatabaseSync,roles:DatabaseSync,key:(existing:boolean)=>Buffer,binding:string,
    round:Round,deadline:number,clock=Date.now) {
  const personal=notebook(db,{role:'a',name:'workshop',key})
  // Checking the current method must never decrypt relationship history.
  requireThat(db!==roles)
  const methods=experience(db,key,binding)
  roles.exec('PRAGMA secure_delete = ON')
  const history=experience(roles,key,binding)
  let reviewed:{id:string,until:number}|undefined
  function mutual(w:Work|undefined,now:number) {
    return w?.shared && w.requestedHistory && w.mutual && w.decision==='accepted' && !w.closed && !w.declined && now<w.expires
  }
  function view(w:Work|undefined,connected:boolean){
    const now=clock()
    if(now>=deadline)return
    const note=personal.current(now).notes[0]
    const lessons=methods.list(now)
    const enabled=lessons.some(l=>l.type==='method'&&l.text===method)
    const limit=note?Number(note.text):undefined
    const visible=connected && mutual(w,now) && reviewed && now<reviewed.until &&
      reviewed.id===w?.id && (round==='workshop'||!w.request)
    const role=visible?history.list(now).find(l=>l.type==='relationship'):undefined
    const prices=round==='pickup'?[65,90,45,50]:[55,60,40,90]
    return {limit,source:note?.source,prices,affordable:limit && affordable(limit,prices),
      enabled,overlap:preflight(enabled,w?.criteria,w?.response?.text),
      roles:role?.text, changed:!!role && round==='pickup' && w?.offer?.text===vanOffer}
  }
  async function change(cmd:LearningCommand,w:Work|undefined,check:()=>Promise<void>){
    exact(cmd,'action,choice')
    requireThat(cmd.action==='workshopLesson')
    const {choice}=cmd
    if(choice==='forgetRoles'){
      // A single pairing owns this file. Erase without opening a prior note.
      roles.exec('DELETE FROM lessons')
      reviewed=undefined
      return
    }
    const now=clock(),book=personal.current(now),note=book.notes[0]
    if(choice==='forgetLimit'){
      requireThat(note)
      personal.change({action:'forget',id:note.id},book.revision,now)
      return
    }
    const active=methods.list(now)
    const previous=active.find(l=>l.type==='method')
    if(choice==='restoreManual'){
      requireThat(previous)
      methods.withdraw(previous.id,now)
      return
    }
    requireThat(now<deadline)
    if(choice==='correctLimit'){
      requireThat(note && note.text==='70' && !w)
      personal.change({action:'correct',id:note.id,kind:'preference',text:'50',approved:true},book.revision,now)
      return
    }
    liveWork(w,now)
    requireThat(w.shared && w.decision==='accepted' && !w.declined)
    if(choice==='reviewRoles'){
      requireThat(round==='pickup' && mutual(w,now) && !w.request)
      await check()
      requireThat(mutual(w,clock()) && clock()<deadline)
      reviewed={id:w.id,until:Math.min(w.expires,clock()+30000)}
      return
    }
    requireThat(round==='workshop' && w.outcome==='accepted' && w.selection)
    if(choice==='saveLimit'){
      requireThat(!note)
      personal.change({action:'remember',kind:'preference',text:'70',approved:true,hours:1},book.revision,now)
    }else if(choice==='adoptCheck'){
      requireThat(!previous)
      methods.learn({approved:true,type:'method',text:method,reason:'Owner approved after workshop review.',outcome:'accepted'},false,now)
    }else{
      requireThat(choice==='rememberRoles' && mutual(w,now))
      await check()
      requireThat(mutual(w,clock()) && clock()<deadline)
      requireThat(!history.list(clock()).length)
      history.learn({approved:true,type:'relationship',text:former,reason:'Both allowed a role note for this rehearsal.',outcome:'accepted'},true,clock())
      reviewed={id:w.id,until:Math.min(w.expires,clock()+30000)}
    }
  }
  return {view,change}
}
export type LearningView=ReturnType<ReturnType<typeof workshopLearning>['view']>
