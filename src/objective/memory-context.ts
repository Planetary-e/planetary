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

// A local inspection list only. Preserve project eligibility and omit notes
// already in the preview. No automatic widening of any inference call.
export function otherMatches(pool:Note[],question:string,project:string,shown:Note[]){
  const terms=words(question)
  return pool.filter(n=>n.project===project&&n.state==='confirmed'&&
    (!n.claim||n.claim.use==='evidence'&&n.claim.status!=='uncertain')&&
    !shown.some(row=>row.id===n.id)&&
    [...words([n.topic,n.text,n.source].join(' '))].some(word=>terms.has(word)))
}

// Keep the passage and its identity intact. A heading is optional context
// for one preview only, never an answer span or a ranking feature.
export function withHeadings(base:Projection,headings:Record<string,string>={}):Projection{
  const {notes,snapshot}=base
  const context=notes.map((n,i)=>!n.claim&&n.category==='fact'&&n.project&&n.state==='confirmed'&&headings[n.id]?
    'Heading: '+headings[n.id]+' · '+snapshot.context[i]:snapshot.context[i])
  return {notes,snapshot:{ids:snapshot.ids,context}}
}

// A repeated heading can group different decisions. Show both originals
// for inspection without asserting that the passages contradict each other.
export function sharedHeadings(notes:Note[],headings:Record<string,string>={}){
  const key=(n:Note)=>headings[n.id]?.normalize('NFKC').trim().toLowerCase()
  return notes.filter(n=>key(n)&&notes.some(other=>other.id!==n.id&&other.text!==n.text&&key(n)===key(other)))
}
