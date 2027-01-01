// Research-only. Inputs are already permitted synthetic project notes.
// There is no tool execution, provider, session or storage interface.
import { focus, lookupNotes } from '../../src/objective/selection.ts'
import type { Note } from '../../src/objective/contract.ts'

type Locale = 'en' | 'es'
export type Scope = {project:string, revision:number}
type Preview = {pcm:Buffer, rate:number}
type Render = (text:string, locale:Locale, signal:AbortSignal)=>Promise<Preview>

export function excerpt(pool:Note[], project:string, query:string, locale:Locale, now:number) {
  const valid = pool.filter(n=>n.until > now && (n.validUntil===undefined || n.validUntil > now))
  // Avoid the small-pool fallback for questions with no matching evidence.
  const [note] = focus(lookupNotes(valid,query,project,false),query,'',true)
  if (note)
    return {match:true, until:Math.min(note.until,note.validUntil??Infinity),
      text:(locale==='es'?'La nota dice. ':'The note says. ')+note.text}
  return {match:false,until:Infinity,text:locale==='es'?'No encuentro una nota relacionada.':'I found no matching note.'}
}

// Each instance owns a single cancellable draft. The local host supplies
// permission, project/revision identity, a private renderer and a stop handle.
export class PreviewGate {
  private slot?:{controller:AbortController}
  private timer?:ReturnType<typeof setTimeout>
  private stop?:()=>void
  private permitted:(s:Scope)=>boolean
  private render:Render
  constructor(permitted:(s:Scope)=>boolean, render:Render) {
    this.permitted=permitted
    this.render=render
  }

  cancel() {
    clearTimeout(this.timer)
    this.timer=undefined
    const old=this.slot, stop=this.stop
    this.slot=undefined
    this.stop=undefined
    old?.controller.abort()
    stop?.()
  }

  // Arm only after the detector supplies a deadline. This timer may prepare
  // audio but cannot release it. Only a separate host decision can do that.
  nearDeadline(scope:Scope, notes:Note[], prefix:string, locale:Locale, remainingMs:number) {
    this.cancel()
    if (!Number.isFinite(remainingMs) || remainingMs<0 || remainingMs>2500) return
    const bound={...scope}
    let release:ReturnType<PreviewGate['prepare']>
    const timer=setTimeout(()=>{
      if (this.timer===timer) release=this.prepare(bound,notes,prefix,locale)
    },Math.max(0,remainingMs-60))
    this.timer=timer
    return async (play:(result:Preview)=>()=>void)=>{
      if (this.timer===timer) release=this.prepare(bound,notes,prefix,locale)
      return release ? release(play) : false
    }
  }

  prepare(scope:Scope, notes:Note[], prefix:string, locale:Locale) {
    this.cancel()
    const bound={...scope}
    if (!prefix.trim() || !this.permitted(bound)) return
    const controller=new AbortController()
    const {text,until}=excerpt(notes,bound.project,prefix,locale,Date.now())
    if (text.length>512) return
    const ready=this.render(text,locale,controller.signal)
    const slot={controller}
    this.slot=slot
    // A speculative failure may never have a consumer.
    void ready.catch(()=>{if (this.slot===slot) this.cancel()})
    return async (play:(result:Preview)=>()=>void)=>{
      if (this.slot!==slot) return false
      let result:Preview
      try { result=await ready } catch { return false }
      if (this.slot!==slot || controller.signal.aborted) return false
      if (!this.permitted(bound) || Date.now()>=until) { this.cancel(); return false }
      this.slot=undefined
      this.stop=play(result)
      return true
    }
  }
}
