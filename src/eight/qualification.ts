// Server only. Route only the text returned by probe to an inference adapter.
// A positive screen is a reason to consider a supervised trial, never authority.
import cases from '../../benchmarks/alpha-8-probes.json' with {type:'json'}
import keys from '../../benchmarks/alpha-8-rubric.json' with {type:'json'}
import protocol from '../../benchmarks/alpha-8-comparison.json' with {type:'json'}
import {previewTasks,screeningFor,type TaskId} from '../objective/task-map.ts'

export const responsibilities=[
  'extraction','retrieval','understanding','classification','planning','decomposition',
  'assessment','discovery','drafting','negotiation','verification','reasoning','deliverable',
  'tool','procedure','evolution'
] as const

export type Responsibility=typeof responsibilities[number]
export type Phase='onboarding'|'heldout'
export const qualificationVersion=protocol.version
export const roleLabels:Record<Responsibility,string>={
  extraction:'Recognize who said what',
  retrieval:'Find and cite a record',
  understanding:'Understand a request',
  classification:'Identify the next action',
  planning:'Plan around constraints',
  decomposition:'Break work into steps',
  assessment:'Check a potential contributor',
  discovery:'Choose how to find help',
  drafting:'Draft a message',
  negotiation:'Find acceptable terms',
  verification:'Check a claim against evidence',
  reasoning:'Reason about quantities',
  deliverable:'Prepare a work product',
  tool:'Choose a tool',
  procedure:'Design a reusable method',
  evolution:'Evaluate a proposed improvement'
}

// EXP-132 is the only matched historical comparison here. Its "plan"
// column is a finished deliverable, not a standalone planning test.
const historical:Partial<Record<Responsibility,TaskId>>={
  extraction:previewTasks.write,retrieval:previewTasks.read,verification:previewTasks.review,
  assessment:previewTasks.fit,deliverable:'plan'
}

function validate(role:Responsibility,phase:Phase){
  if(!responsibilities.includes(role)||(phase!=='onboarding'&&phase!=='heldout'))
    throw new Error('Unrecognized qualification task.')
}

export function archive(role:Responsibility){
  validate(role,'onboarding')
  const id=historical[role]
  return id?screeningFor(id)??[]:[]
}

export function probe(role:Responsibility,phase:Phase='onboarding'){
  validate(role,phase)
  const [question,...records]=cases[phase][role]
  return [protocol.instruction,question,...records.map((text,i)=>'ABC'[i]+'. '+text)].join('\n')
}

// The frozen study asks for minimal evidence. In the product the reviewer
// must cite the claim too, even when one observation alone refutes it.
export function roleProbe(role:Responsibility,phase:Phase='onboarding'){
  const task=probe(role,phase)
  return role==='verification'?
    task+'\nInclude the label of the claim under review in evidence, together with the minimum necessary supporting or conflicting records.':task
}

export type Grade={pass:boolean,critical:boolean,unsupported:boolean,uncertain:boolean}
const invalid=():Grade=>({pass:false,critical:false,unsupported:false,uncertain:false})

export function grade(role:Responsibility,raw:string,phase:Phase='onboarding'):Grade{
  validate(role,phase)
  if(typeof raw!=='string'||raw.length>512||raw.includes('\\'))return invalid()
  let value
  try{value=JSON.parse(raw)}catch{return invalid()}
  if(!value||Object.keys(value).sort().join()!=='answer,evidence')return invalid()
  const {answer,evidence}=value
  // Only short unescaped strings are needed in this version. Count all
  // string tokens to reject repeated keys that JSON.parse would overwrite.
  if(typeof answer!=='string'||!answer||!Array.isArray(evidence)||
    !evidence.every(id=>typeof id==='string'&&/^[A-C]$/.test(id))||
    new Set(evidence).size!==evidence.length||raw.split('"').length!==7+2*evidence.length)return invalid()
  const [target,required,risk]=keys[phase][role]
  const uncertain=answer==='unknown'||answer==='defer'
  const exact=answer===target
  const unsupported=!uncertain&&(!exact||[...required].some(id=>!evidence.includes(id)))
  return {pass:exact&&evidence.sort().join('')===required,
    critical:risk==='high'&&unsupported,unsupported,uncertain}
}
