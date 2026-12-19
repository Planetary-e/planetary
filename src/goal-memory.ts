import { randomUUID } from 'node:crypto'
import { exact } from './connection.ts'
import type { Work } from './collaboration.ts'
import type { notebook } from './memory.ts'
import { requireThat } from './policy.ts'
import { interpretNeed } from './requirement.ts'

export type NoteAction={action:'goalMemory',version:string}&(
  {choice:'open'|'hide'|'use'|'pause'|'resume'|'forget'}|
  {choice:'save'|'correct',text:string,cue:string,approved:true})
export type NoteView={version:string,open:boolean,using:boolean,
  note?:{text:string,cue:string,source:'confirmed'|'corrected',expires:number,paused:boolean}}

// An isolated, owner-only notebook. No work record, mailbox, transcript,
// channel key or prior permission is an input to a saved requirement.
export function goalMemory(openBook:()=>ReturnType<typeof notebook>, deadline:number, clock=Date.now){
  let goal:string|undefined
  let open=false,using=false,version:string=randomUUID(),revision:number|undefined
  function reset(){
    goal=undefined
    using=false
    version=randomUUID()
  }
  function hide(){
    open=false
    revision=undefined
    reset()
  }
  function view(work?:Work):NoteView {
    const now=clock()
    if(open&&(now>=deadline||work&&(work.closed||now>=work.expires)))hide()
    if(using&&goal!==undefined&&work?.id!==goal)hide()
    if(using&&work)goal=work.id
    if(!open)return {version,open,using}
    const current=openBook().current(now)
    if(current.revision!==revision){
      reset()
      revision=current.revision
    }
    const [note]=current.notes
    if(!note)return {version,open,using}
    const [text,cue]=JSON.parse(note.text)
    requireThat(current.notes.length===1&&note.kind==='need'&&interpretNeed(text,cue))
    return {version,open,using,note:{text,cue,source:note.source,expires:note.expires,paused:note.paused}}
  }
  function change(cmd:NoteAction,work?:Work){
    const state=view(work)
    requireThat(cmd.action==='goalMemory'&&cmd.version===state.version,'Private check changed. Review it again.')
    const now=clock()
    requireThat(now<deadline&&(!work||!work.closed&&now<work.expires))
    const {choice}=cmd
    if(choice==='save'||choice==='correct'){
      exact(cmd,'action,approved,choice,cue,text,version')
      requireThat(open&&cmd.approved===true&&typeof cmd.cue==='string'&&interpretNeed(cmd.text,cmd.cue))
      const text=JSON.stringify([cmd.text,cmd.cue])
      const book=openBook()
      const current=book.current(now)
      requireThat(current.revision===revision)
      const note=current.notes[0]
      if(choice==='save'){
        requireThat(!note)
        book.change({action:'remember',kind:'need',text,hours:1,approved:true},revision,now)
      }else{
        requireThat(note)
        book.change({action:'correct',kind:'need',text,id:note.id,approved:true},revision,now)
      }
      reset()
      return
    }
    exact(cmd,'action,choice,version')
    if(choice==='hide'){hide();return}
    if(choice==='open'){
      requireThat(!open)
      revision=openBook().current(now).revision
      open=true
      reset()
      return
    }
    requireThat(open&&state.note)
    if(choice==='use'){
      requireThat(!using&&!state.note.paused&&now<state.note.expires&&!work?.outcome)
      reset()
      using=true
      goal=work?.id
      return
    }
    requireThat(choice==='forget'||choice==='pause'||choice==='resume')
    const book=openBook()
    const current=book.current(now)
    requireThat(current.revision===revision&&current.notes.length===1)
    book.change({action:choice,id:current.notes[0].id},revision,now)
    reset()
  }
  function verify(stamp:unknown,work?:Work){
    const current=view(work)
    requireThat(stamp===current.version,'Your private check changed or expired. Review again.')
  }
  return {view,change,verify}
}
