import {requireThat} from '../policy.ts'
import {layout} from './record-view.ts'
import type {Definition} from './software.ts'

// Public vocabulary only. Never copy free text, identifiers, conditions,
// examples, rows, executable code or the invitation from a project.
export const captions={
  string:['Answer','Item','Question','Comment','Date','Reference','Status','Note'],
  number:['Quantity','Price','Hours','Amount','Count','Score'],
  boolean:['Confirmed','Available','Urgent','Completed','Required']
}
export function blankForm(program:Definition,labels:string[]){
  const fields=layout(program).guest
  requireThat(fields&&Array.isArray(labels)&&labels.length===fields.length&&new Set(labels).size===fields.length)
  return JSON.stringify(fields.map((key,i)=>{
    const type=program.fields[key]
    requireThat(captions[type].includes(labels[i]))
    return {type,label:labels[i]}
  }))
}
