// Reviewed, point-to-point exchange only. The channel binds both approvals
// to the exact packet. No names, arbitrary text, grants, links or records.
import {shape} from './contract.ts'
import {requireThat} from '../policy.ts'
import {layout} from './record-view.ts'
import {preview,type Definition,type Inputs} from './software.ts'

type Rule={version:1,types:string[],show:number[],column:number,op:'is'|'before'|'atLeast',value:number|boolean}
function validate(rule:Rule){
  shape(rule,'column,op,show,types,value,version')
  const {version,types,show,column,op,value}=rule
  requireThat(version===1&&Array.isArray(types)&&types.length>=1&&types.length<=5&&
    types.every(t=>['boolean','number','string'].includes(t)))
  const valid=(i:number)=>Number.isInteger(i)&&i>=0&&i<types.length
  requireThat(valid(column)&&Array.isArray(show)&&show.length>0&&show.length<=types.length&&
    show.every(valid)&&show.length===new Set(show).size&&typeof value===types[column])
  requireThat(typeof value==='boolean'?op==='is':typeof value==='number'&&Number.isSafeInteger(value)&&
    Math.abs(value)<=365&&['is','before','atLeast'].includes(op))
  return rule
}

// Thresholds and column positions still reveal information. Inspect before release.
export function blankView(program:Definition,index:number){
  const fields=Object.keys(program.fields)
  const view=layout(program).views[index]
  requireThat(view&&!view.groupBy&&view.where&&view.where.op!=='contains'&&typeof view.where.value!=='string')
  return validate({version:1,types:Object.values(program.fields),show:view.show.map(k=>fields.indexOf(k)),
    column:fields.indexOf(view.where.field),op:view.where.op,value:view.where.value})
}

export async function inspectView(rule:Rule,example:Inputs){
  const {types,show,column,op,value}=validate(rule)
  const keys=Object.keys(example)
  requireThat(keys.length===types.length&&keys.every((k,i)=>typeof example[k]===types[i]))
  const code=JSON.stringify({purpose:'Check this filter against your own examples before use.',views:[
    {title:'Matches',show:show.map(i=>keys[i]),where:{field:keys[column],op,value}}
  ]})
  return preview(code,'Received filter',example,undefined,'records-1')
}
