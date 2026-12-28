// A route contains only the invariant wording and field bindings of approved
// examples. Never compile user text as a regular expression or JavaScript.
import type {Inputs,Definition} from './software.ts'
import {pastedRows} from './pasted-rows.ts'
import {checkedInput} from './record-view.ts'

export type Pattern={parts:string[],keys:string[]}
export type Shortcut={id:string,name:string,until:number,pattern:Pattern}
export function splitRequest(message:string){
  if(/[\t\r\n]/u.test(message))return
  const text=message.trim().replace(/\s+/gu,' ')
  if(!text||text.length>1200||/[\p{C}]/u.test(text))return
  const parts=text.split(/(\d+(?:\.\d+)?)/)
  if(parts.length<3||parts.length>11)return
  const words=parts.filter((_,i)=>!(i%2))
  const raw=parts.filter((_,i)=>!!(i%2))
  const numbers=raw.map(Number)
  if(words.join('').trim().length<4||raw.some((v,i)=>String(numbers[i])!==v||!Number.isSafeInteger(numbers[i])||numbers[i]<1||numbers[i]>1e9||
      /[\p{L}_.+\-]$/u.test(words[i])||/^[\p{L}_]|^[.,]\d/u.test(words[i+1])))return
  return {words,numbers}
}

export function matchRoutine(routes:Shortcut[],text:string,now:number){
  const parts=splitRequest(text)
  if(!parts)return
  const matches=routes.filter(r=>r.until>now&&r.pattern.keys.length===parts.numbers.length&&
    JSON.stringify(r.pattern.parts)===JSON.stringify(parts.words))
  if(matches.length!==1)return
  const {id,name,pattern}=matches[0]
  return {id,name,input:Object.fromEntries(pattern.keys.map((k,i)=>[k,parts.numbers[i]])) as Inputs}
}

// Only a full typed range is a batch request. No inferred columns or partial matches.
export function matchRange(program:Definition,text:string){
  if(program.runtime!=='records-1'||!text.includes('\t')||!text.includes('\n'))return
  try{
    const rows=pastedRows(program.fields,text)
    for(const row of rows)checkedInput(program.fields,row)
    return rows
  }catch{return}
}
