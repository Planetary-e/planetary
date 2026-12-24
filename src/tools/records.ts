import type {Definition,Inputs,State,Result} from './software.ts'
import {projectRows,records,checkedInput} from './record-view.ts'
import {requireThat} from '../policy.ts'
export {projectRows} from './record-view.ts'

export function summarize(program:Definition,rows:Inputs[]):Result{
  const state={rows}
  requireThat(Buffer.byteLength(JSON.stringify(state))<=16384,'This tool is full. Remove a record before adding another.')
  const text=projectRows(program,state).map(v=>v.title+' · '+v.rows.length).join('\n')
  return {text,state}
}
export function append(program:Definition,input:Inputs,state:State){
  checkedInput(program.fields,input)
  return summarize(program,[...records(program,state),structuredClone(input)])
}
