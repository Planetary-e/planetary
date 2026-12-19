import { createContext, useState } from 'react'
import { interpretNeed, clarifyNeed, type Requirement } from '../src/requirement.ts'
import type { NoteView } from '../src/goal-memory.ts'
import { Action, Card, type Perform } from './shared.tsx'

export const ReviewContext=createContext<{version:string,rule?:Requirement}|undefined>(undefined)

export function GoalMemory({memory,perform,finished}:{memory:NoteView,perform:Perform,finished:boolean}){
  const {version,open,note,using}=memory
  const [text,write]=useState(note?.text??'')
  const [cue,flag]=useState(note?.cue??'')
  const [editing,edit]=useState(!note)
  const rule=interpretNeed(text,cue)
  const act=(choice:'open'|'hide'|'use'|'pause'|'resume'|'forget')=>
    perform({action:'goalMemory',choice,version})
  if(!open)return <Action secondary onClick={()=>act('open')}>My private requirement</Action>
  return <Card title="My private requirement">
    <p>Optional. Keep one fictional requirement encrypted on this node for up to an hour, until this rehearsal ends. Only enter your own information. No mail or observations are saved here.</p>
    {note&&<>
      <p><strong>{note.text}</strong> · {note.source} · {note.paused?'paused':using?'in use for this goal':'not in use'}</p>
      {note.cue&&<p>Flag wording like “{note.cue}”.</p>}
      <p>Expires at {new Date(note.expires).toLocaleTimeString()}. Changing or hiding it stops new checks. Earlier decisions still stand. Withdraw separately to close the task.</p>
    </>}
    {editing&&!finished?<div>
      <label>What do you need to check?<input value={text} autoComplete="off" spellCheck={false}
        maxLength={105} placeholder="I need reflowable text" onChange={e=>write(e.target.value)}/></label>
      <p>Try “I need step-free entry”, “I avoid stairs” or “I can spend up to €65”. Spanish examples include “Necesito subtítulos”, “Evito escaleras” and “Puedo gastar hasta €65”.</p>
      <label>Warning phrase (optional)<input value={cue} autoComplete="off" spellCheck={false}
        maxLength={48} placeholder="audio only" onChange={e=>flag(e.target.value)}/></label>
      <p role="status">{rule?'I’ll ask privately · '+clarifyNeed(rule):'Use one clear requirement like the examples, or continue without saving.'}</p>
      <Action disabled={!rule} onClick={()=>perform({action:'goalMemory',choice:note?'correct':'save',approved:true,text,cue,version})}>
        {note?'Confirm correction':'Save on my node'}
      </Action>
    </div>:note&&<div className="actions">
      {!finished&&!using&&!note.paused&&<Action onClick={()=>act('use')}>Use for this goal only</Action>}
      {!finished&&!using&&<Action secondary onClick={()=>edit(true)}>Correct requirement</Action>}
      {!finished&&<Action secondary onClick={()=>act(note.paused?'resume':'pause')}>{note.paused?'Resume requirement':'Pause requirement'}</Action>}
      <Action danger onClick={()=>act('forget')}>Forget requirement</Action>
    </div>}
    <Action secondary onClick={()=>act('hide')}>{using?'Stop using and hide':'Hide private requirement'}</Action>
  </Card>
}
