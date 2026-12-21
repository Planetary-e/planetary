import type { Note } from './contract.ts'
import { words } from './owner.ts'
import { lookupNotes } from './selection.ts'

// Titles are owner filing hints. They can identify a passage but cannot
// supply the excerpt, certify its contents or grant permission.
export function topicGap(note:Note,question:string){
  if(note.claim||!note.topic)return 0
  const passage=words(note.text),query=words(question)
  return [...words(note.topic)].filter(term=>query.has(term)&&!passage.has(term)).length
}

export type Snapshot={ids:string[],context:string[]}
export type Projection={notes:Note[],snapshot:Snapshot}
export function projectContext(pool:Note[],question:string,project:string,mode:'plain'|'all'|number):Projection{
  const notes=lookupNotes(pool,question,project,false)
  const gap=(n:Note)=>topicGap(n,question)
  // At most one replacement. Keep the existing order and scope otherwise.
  if(typeof mode==='number'&&mode>0&&notes.length===4){
    const outside=pool.filter(n=>n.project===project&&n.state==='confirmed'&&!n.claim&&
      !notes.includes(n)&&gap(n)>=mode).sort((a,b)=>gap(b)-gap(a))[0]
    if(outside&&gap(outside)>Math.max(...notes.map(gap)))notes[3]=outside
  }
  const context=notes.map(n=>!n.claim&&n.topic&&(mode==='all'||typeof mode==='number'&&mode>0&&gap(n)>=mode)?
    'Topic: '+n.topic+' · '+n.text:n.text)
  return {notes,snapshot:{ids:notes.map(n=>n.id),context}}
}
