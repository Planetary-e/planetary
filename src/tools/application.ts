import {line,requireThat} from '../policy.ts'
import {shape} from './contract.ts'
import type {Inputs,State} from './software.ts'

export const applicationInstructions='For multi-step apps use question app, evidence JSON {"action":"start","values":"{}"}. Write JS (data,state)=>({text,state}) as above. data.action is start with empty state, then a current button id with typed data.values. Always return state.screen={title:"...",timed:false,actions:[{id:"add",label:"Add",fields:[{key:"qty",label:"Quantity",example:1}]}]}. Use 1-6 actions, each 0-5 fields. Required examples determine type (string, finite number or boolean), optional options array for text choices. Use simple identifiers. First action is tested with examples. Keep durable data outside screen and planetaryView. Handle resume by redrawing without changing data. Set timed:true only for a separately approved background tick action with empty values. Never request secrets. '
export class ApplicationFailure extends Error {}
export type Field={key:string,label:string,example:Inputs[string],options?:string[]}
export type Control={id:string,label:string,fields:Field[]}
export type Screen={title:string,timed:boolean,actions:Control[]}
export const startInput={action:'start',values:'{}'}
const label=(s:unknown)=>requireThat(line(s,90)===s&&!/\p{Cf}/u.test(s))
function key(s:string){
  requireThat(typeof s==='string'&&/^[a-zA-Z][a-zA-Z0-9_]{0,23}$/.test(s)&&!(s in Object.prototype)&&s!=='prototype')
}
function value(field:Field,v:unknown){
  requireThat(typeof v===typeof field.example&&(
    typeof v==='string'?line(v,500)&&(!field.options||field.options.includes(v)):
    typeof v==='boolean'||Number.isFinite(v)))
}
export function screen(state:State):Screen{
  const s=state.screen as Screen
  shape(s,'actions,timed,title')
  label(s.title)
  requireThat(typeof s.timed==='boolean'&&Array.isArray(s.actions)&&s.actions.length>=1&&s.actions.length<=6)
  const ids=new Set(['start','resume','tick'])
  for(const a of s.actions){
    shape(a,'fields,id,label')
    key(a.id)
    label(a.label)
    requireThat(!ids.has(a.id)&&Array.isArray(a.fields)&&a.fields.length<=5)
    ids.add(a.id)
    const keys=new Set<string>()
    for(const f of a.fields){
      shape(f,Object.hasOwn(f,'options')?'example,key,label,options':'example,key,label')
      label(f.label)
      key(f.key)
      requireThat(!keys.has(f.key))
      keys.add(f.key)
      if(f.options!==undefined){
        requireThat(typeof f.example==='string'&&Array.isArray(f.options)&&f.options.length>=2&&f.options.length<=20&&
          new Set(f.options).size===f.options.length)
        f.options.forEach(label)
      }
      value(f,f.example)
    }
  }
  return s
}

// The renderer never chooses the schema. Check the last committed screen again
// inside the execution boundary, including for non-browser callers.
export function eventInput(input:Inputs,state:State,internal?:'tick'|'resume'){
  shape(input,'action,values')
  const {action,values:raw}=input
  requireThat(typeof raw==='string'&&typeof action==='string')
  if(!Object.keys(state).length){
    requireThat(!internal&&action==='start'&&raw==='{}')
    return {action,values:{}}
  }
  const s=screen(state)
  if(internal){
    requireThat(internal===action&&raw==='{}'&&(internal==='resume'||s.timed))
    return {action,values:{}}
  }
  const button=s.actions.find(a=>a.id===action)
  requireThat(button,'That step changed. Reopen the app.')
  const values=JSON.parse(raw)
  requireThat(values&&typeof values==='object'&&!Array.isArray(values)&&Object.keys(values).length===button.fields.length)
  for(const f of button.fields){
    requireThat(Object.hasOwn(values,f.key))
    value(f,values[f.key])
  }
  return {action,values}
}
