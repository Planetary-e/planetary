import {requireThat} from '../policy.ts'
import {shape} from '../tools/contract.ts'
import {layout,projectRows,records,checkedInput} from '../tools/record-view.ts'
import {preview,type Definition,type Inputs} from '../tools/software.ts'
import {summarize} from '../tools/records.ts'
import type {Instance} from './software.ts'

export type UpdateChannel={fields:()=>Definition['fields']|undefined,receive:(feedback:string)=>void}
export type Change={input:Inputs,index?:number,visible:boolean,current:boolean}
export const updatePrompt=' Independently review the answer first. On accept only, optionally suggest a single record change from the latest owner message. For an explicit new fact, correction or withdrawal, give feedback as a JSON string under 280 UTF-8 bytes with exactly patch (object using the fields below, including the first field as the exact identifier copied from the latest message) and current (boolean, whether the item is still in scope after the change). Use only stated facts. Include all known fields for a new item, only changed fields plus identifier for an edit. Mark a withdrawal inactive, retain the identifier. No guessing, instructions or actions. For uncertainty, questions without an update, multiple items or an unrelated request use none. Fields in order: '

export function identity(fields:Definition['fields']){
  const key=Object.keys(fields)[0]
  return fields[key]==='string'?key:undefined
}

// Neither names of tools, stored values, predicates nor private notes are inputs
// to inference. Match one unambiguous owner-supplied identifier locally.
export function candidate(active:Instance,message:string,feedback:string):Change|undefined{
  try{
    requireThat(!active.disabled&&Buffer.byteLength(feedback)<280)
    const {program}=active
    const {fields}=program
    const key=identity(fields)
    const value=JSON.parse(feedback)
    shape(value,'current,patch')
    const {patch,current}=value
    requireThat(key&&typeof current==='boolean'&&patch&&typeof patch==='object'&&!Array.isArray(patch))
    const id=patch[key]
    requireThat(typeof id==='string'&&id.trim()===id&&id.length>0&&id.length<=80&&
      Object.keys(patch).length>=2&&Object.keys(patch).every(k=>Object.hasOwn(fields,k)))
    const escaped=id.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
    requireThat(new RegExp('(?<![\\p{L}\\p{N}_-])'+escaped+'(?![\\p{L}\\p{N}_-])','u').test(message))
    const rows=records(program,active.result?.state??{})
    const normalize=(s:unknown)=>String(s).normalize('NFKC').trim().toLowerCase()
    const matches=rows.filter(row=>normalize(row[key])===normalize(id))
    requireThat(matches.length<=1)
    const prior=matches[0]
    requireThat(!prior||prior[key]===id)
    const input={...prior,...patch}
    checkedInput(fields,input)
    requireThat(!prior||Object.keys(input).some(k=>input[k]!==prior[k]))
    const index=prior?rows.indexOf(prior):undefined
    const next=rows.slice()
    next[index??next.length]=input
    summarize(program,next)
    return {input,index,current,visible:projectRows(program,{rows:[input]})[0].rows.length===1}
  }catch{return}
}

// A repair is a separate, inspectable proposal, never a side effect of a save.
// Preserve all other observed memberships. Abstain on ambiguous predicates.
export async function correction(active:Instance,change:Change){
  if(!change.visible||change.current||change.index===undefined)return
  const {program}=active
  const spec=layout(program)
  const [first]=spec.views
  const previous=first.where
  if(spec.views.length!==1||spec.guest||first.groupBy||!previous||previous.op!=='is'||
    program.fields[previous.field]!=='string'||!first.show.includes(previous.field))return
  const rows=records(program,active.result!.state)
  if(rows.length<2)return
  const options=Object.keys(program.fields).filter(k=>program.fields[k]==='boolean'&&change.input[k]===false&&
    rows.some(r=>r[k]===true)&&rows.every((r,i)=>i===change.index||r[k]===(r[previous.field]===previous.value)))
  if(options.length!==1)return
  const view={title:'Current entries',show:first.show,groupBy:previous.field,where:{field:options[0],op:'is',value:true}}
  const code=JSON.stringify({purpose:'Suggested after an inactive entry stayed visible. Check the grouping and rule before accepting.',views:[view]})
  const example=Object.fromEntries(Object.entries(program.fields).map(([k,t])=>[k,t==='string'?'Example':t==='boolean'?false:0]))
  const tool=await preview(code,program.name,example,undefined,'records-1')
  requireThat(!projectRows(tool.program,{rows:[change.input]})[0].rows.length)
  return tool
}
