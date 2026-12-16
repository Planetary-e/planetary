import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { experience, selectLessons } from '../src/experience.ts'
import type { Side } from '../src/collaboration.ts'

// Role-played process feedback after the first consultation pass. No values,
// names or facts from any task. Renew mutual approval on every new task.
const lessons={
  a:'I know my own observations and decisions. Ask only for a specific missing local observation mentioned in my note. My partner supplies the mapping. Never ask me for the solution.',
  b:'My partner will choose among the possibilities. I maintain the mapping. Ask me only for a missing entry I observed, never which option my partner needs or something already recorded.'
}
export function reviewedLessons(role:Side) {
  const db=new DatabaseSync(':memory:')
  const secret=randomBytes(32)
  const store=experience(db,()=>secret,'synthetic-pair')
  const now=Date.now()
  const lesson=store.learn({type:'relationship',approved:true,outcome:'rejected',text:lessons[role],
    reason:'The agent asked the wrong person for a fact.'},true,now)
  return {
    use(mutual:boolean){return selectLessons(store.list(Date.now()),[lesson.id],mutual,Date.now())},
    close(){db.close()}
  }
}
