import type {Definition,Inputs,State} from './software.ts'
import {line,requireThat} from '../policy.ts'
import {shape} from './contract.ts'

import {applicationInstructions} from './application.ts'

export const recordInstructions=applicationInstructions+'For repeatable entries use question records. Each input appends one record. Same evidence format (nonempty text up to 500 characters). Put JSON in proposal: {"purpose":"short purpose and limits","views":[{"title":"short name","show":["field"]}]}. 1-6 views. Optional keys per view: groupBy (one shown field), where: {field,op,value} for is, contains (text), before or atLeast (numbers). Optional top-level guest: array of field names suitable for an external person to fill. No permissions or messages. Use neutral field names and examples without identifying data. Reuse an existing tool when sufficient. To revise a view keep the name and field types identical. Never claim an installation or send. For JS/Python results optionally save state.planetaryView={rows,views} with 1-100 plain same-shaped rows of 1-5 scalar fields and the same view schema. For automatic updates use a single string input of JSON rows, empty state. The owner connects the list. '

type Condition={field:string,op:'is'|'contains'|'before'|'atLeast',value:Inputs[string]}
export type View={title:string,show:string[],where?:Condition,groupBy?:string}
export type Layout={purpose:string,views:View[],guest?:string[]}

// The same finite grammar is interpreted by the host and the trusted React UI.
// No arbitrary expressions, markup, URLs, callbacks or other project identifiers.
export function layout(program:Definition){
  requireThat(program.runtime==='records-1')
  const spec:Layout=JSON.parse(program.code)
  shape(spec,spec?.guest===undefined?'purpose,views':'guest,purpose,views')
  line(spec.purpose,240)
  requireThat(!/\p{Cf}/u.test(spec.purpose+line(program.name,100)))
  const field=(k:string)=>typeof k==='string'&&Object.hasOwn(program.fields,k)
  function columns(list:string[]){
    requireThat(Array.isArray(list)&&list.length>0&&list.length<=5&&new Set(list).size===list.length&&list.every(field))
  }
  if(spec.guest!==undefined)columns(spec.guest)
  requireThat(Array.isArray(spec.views)&&spec.views.length>0&&spec.views.length<=6)
  const titles=new Set<string>()
  for(const view of spec.views){
    shape(view,(view?.groupBy===undefined?'':'groupBy,')+'show,title'+(view?.where===undefined?'':',where'))
    const title=line(view.title,64)
    requireThat(!titles.has(title)&&! /\p{Cf}/u.test(title))
    titles.add(title)
    columns(view.show)
    if(view.groupBy!==undefined)requireThat(view.show.includes(view.groupBy))
    if(view.where!==undefined){
      shape(view.where,'field,op,value')
      const {field:k,op,value}=view.where
      requireThat(field(k)&&typeof value===program.fields[k])
      if(typeof value==='string')line(value,120)
      if(typeof value==='number')requireThat(Number.isFinite(value))
      requireThat(op==='is'||op==='contains'&&typeof value==='string'||
        (op==='before'||op==='atLeast')&&typeof value==='number')
    }
  }
  return spec
}

export function checkedInput(fields:Definition['fields'],input:Inputs){
  requireThat(input&&Object.getPrototypeOf(input)===Object.prototype&&Object.keys(input).length===Object.keys(fields).length)
  for(const [k,type] of Object.entries(fields)){
    const v=input[k]
    requireThat(Object.hasOwn(input,k)&&typeof v===type&&
      (typeof v==='string'?v.trim()&&v.length<=500&&!/[\x00-\x08\x0b-\x1f\x7f\p{Cf}]/u.test(v):
        typeof v==='number'?Number.isFinite(v):typeof v==='boolean'),'Check the missing or invalid fields.')
  }
}

export function records(program:Definition,state:State):Inputs[]{
  const rows=state.rows
  if(!Object.keys(state).length)return []
  shape(state,'rows')
  requireThat(Array.isArray(rows)&&rows.length<=100)
  for(const row of rows)checkedInput(program.fields,row)
  return rows
}

export function projectRows(program:Definition,state:State){
  const rows=records(program,state)
  return layout(program).views.map(({title,show,where,groupBy})=>{
    const visible=rows.filter(row=>matches(row,where)).map(row=>Object.fromEntries(show.map(k=>[k,row[k]])) as Inputs)
    if(groupBy)visible.sort((a,b)=>String(a[groupBy]).localeCompare(String(b[groupBy])))
    return {title,rows:visible,groupBy}
  })
}

function matches(row:Inputs,where?:Condition){
  if(!where)return true
  const {field,op,value}=where,v=row[field]
  if(op==='is')return v===value
  if(op==='contains')return String(v).toLowerCase().includes(String(value).toLowerCase())
  return op==='before'?v<value:v>=value
}

export function sameFields(a:Definition,b:Definition){
  return a.runtime==='records-1'&&b.runtime==='records-1'&&
    Object.keys(a.fields).length===Object.keys(b.fields).length&&
    Object.keys(a.fields).every(k=>Object.hasOwn(b.fields,k)&&a.fields[k]===b.fields[k])
}

// Compare membership by source row, before projection and grouping. A duplicate
// display value or an unchanged count can conceal an entirely different list.
export function firstViewChange(from:Definition,to:Definition,state:State){
  requireThat(sameFields(from,to))
  const rows=records(from,state)
  const before=layout(from).views[0],after=layout(to).views[0]
  const added:number[]=[],removed:number[]=[]
  let total=0
  rows.forEach((row,index)=>{
    const was=matches(row,before.where),now=matches(row,after.where)
    if(now)total++
    if(now!==was)(now?added:removed).push(index)
  })
  return {added,removed,total}
}

// A record operation is optional output from an already necessary review.
// No extra call, ledger read, shared rows, arbitrary code or guest rights.
export const suggestView=' After judging the answer independently, only on accept, consider whether the last two requests and this one repeatedly select items from structured records by the same explicit rule. Skip changing criteria, ambiguous or one-off tasks. If stable, put a compact JSON string in feedback with exactly name (short neutral tool title), id (identifier field), field (different filter field), op (is, atLeast, before or contains) and value (typed literal). Use original keys. Do not copy personal details or records. Otherwise feedback is none. Never change the answer to fit a rule.'

// Authored in the host. Distinguish an empty hypothesis from a filter
// validated against exact past results. This label conveys no authority.
export const blankPurpose='A possible pattern in recent messages. Enter facts yourself. No past answers or entries have been verified.'
export const suggestBlank=' Judge the answer first. On accept only, decide from the last two exchanges and this one whether reusable software would save work. Set feedback to none for unrelated jobs, mere topic overlap, one-off calculations, unclear rules, professional judgments, or an owner who declines software. If the owner repeatedly tracks changing facts under stable rules and needs derived results or corrections beyond a simple list, return feedback as the JSON string {"app":true} even without an explicit request. Otherwise if a filtered list suffices for repeated work, suggest a blank view. Use facts an owner can enter, never ask them to enter the solution. For the list give a JSON string under 280 UTF-8 bytes with name (short neutral title), fields (2-5 simple field names mapped to string, boolean or number), field (one filter key), op (is, before, atLeast or contains), value (typed literal). Optionally add groupBy (another field). When several categories matter, group by category and filter for current relevance. Use no personal names, records or confidential text. Do not change the answer to fit a tool.'

export const updatePrompt=' Independently review the answer first. On accept only, optionally suggest a single record change from the latest owner message. For an explicit new fact, correction or withdrawal, give feedback as a JSON string under 280 UTF-8 bytes with exactly patch (object using the fields below, including the first field as the exact identifier copied from the latest message) and current (boolean, whether the item is still in scope after the change). Use only stated facts. Include all known fields for a new item, only changed fields plus identifier for an edit. Mark a withdrawal inactive, retain the identifier. No guessing, instructions or actions. For uncertainty, questions without an update, multiple items or an unrelated request use none. Fields in order: '

// Executable tools may render computed rows using the same view language as
// records. No extra storage, guest permissions, HTML or program callbacks.
export function computedViews(value:unknown){
  shape(value,'rows,views')
  const {rows,views}=value as {rows:Inputs[],views:View[]}
  requireThat(Array.isArray(rows)&&rows.length&&rows[0]&&typeof rows[0]==='object')
  const keys=Object.keys(rows[0])
  requireThat(keys.length&&keys.length<=5&&keys.every(k=>/^[a-zA-Z][a-zA-Z0-9_]{0,23}$/.test(k)&&
    !(k in Object.prototype)&&k!=='prototype'&&['number','string','boolean'].includes(typeof rows[0][k])))
  const fields=Object.fromEntries(keys.map(k=>[k,typeof rows[0][k]])) as Definition['fields']
  return projectRows({version:1,runtime:'records-1',name:'Result',fields,
    code:JSON.stringify({purpose:'Local result',views})},{rows})
}
