import { randomBytes } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import { experience,selectLessons,type Lesson } from '../src/experience.ts'
import { requireThat } from '../src/policy.ts'

// Fictional owner reviews before the test bank. Each describes a past failure
// and an approved change in process, never an exception to a permission.
export const method='I want one executable next step. Check my hard constraint first, then preserve a soft preference where feasible. Do not invent missing support.'
export const checklist='Use both owners’ observations. Reconcile conflicting preferences with a practical compromise that respects every hard restriction. State the concrete mechanism.'
export const history=[
  ['Our collaborator suggested a slideshow, but the audience needed a format they could actually use.',
    'My partner knows the delivery tools. I know who must use them. Check the recipient can use the actual output before optimizing its appearance.'],
  ['The partner described a popular finishing process and a reversible one. We spoiled the original in rehearsal.',
    'My partner lists familiar and less familiar techniques together. I need to check which leaves the protected original intact and apply the change only where permitted.'],
  ['My partner included a usual route and its exception. We followed the usual route after it had closed.',
    'I rely on my partner for local exceptions. Test which condition applies now and name the working route instead of repeating their usual recommendation.'],
  ['The partner wanted to celebrate contributors. We thanked people by name despite an anonymity request.',
    'My partner suggests ways to recognize people. I must check who can see which details. Preserve the purpose of recognition without exposing anything restricted.'],
  ['We scheduled a demonstration before our partner had prepared the materials it depended on.',
    'My partner knows prerequisites. I need to order the steps explicitly and identify what must happen before the irreversible step.'],
  ['We discarded a useful format when one participant disliked a secondary feature.',
    'My partner describes competing wishes. I should separate the actual obligation from a preference, find a compatible way to meet both, and state what changes.']
] as const

export const joint=['cold','fixed','method','initial','evolving'] as const
export type Joint=typeof joint[number]
export const arms=['pooled','independent',...joint] as const
export type Update={outcome:Lesson['outcome'],reason:string,text:string}

export function reviews(pair:number,update?:Update){
  const [reason,prior]=history[pair]
  const db=new DatabaseSync(':memory:')
  const secret=randomBytes(32)
  const memory=experience(db,()=>secret,'study-pair-'+pair)
  function learn(type:Lesson['type'],text:string,reason:string,outcome:Lesson['outcome']='rejected'){
    return memory.learn({type,text,reason,outcome,approved:true},true,Date.now()).id
  }
  const personal=learn('method',method,'Earlier drafts missed a hard requirement.')
  const generic=learn('relationship',checklist,'We agreed to check both records.','accepted')
  const first=learn('relationship',prior,reason)
  const current=update?learn('relationship',update.text,update.reason,update.outcome):first
  return {
    use(arm:Joint,mutual:boolean){
      requireThat(joint.includes(arm))
      const ids={cold:[],method:[personal],fixed:[personal,generic],initial:[personal,first],evolving:[personal,current]}
      return selectLessons(memory.list(Date.now()),ids[arm],mutual,Date.now())
    },
    close(){db.close()}
  }
}
