import {requireThat} from '../policy.ts'
import type {Definition} from '../tools/software.ts'
import {layout,projectRows} from '../tools/record-view.ts'
import type {Instance} from './software.ts'

// One projection feeds one compatible filter. The downstream tool contributes
// a query only. Its state is never passed across this boundary.
export type Link={query:string,fingerprint:string,first:number,second:number}
export function composed(source:Instance,query:Instance,link:Link){
  requireThat(source.id!==query.id&&!source.disabled&&!query.disabled&&!query.link&&
    query.id===link.query&&query.fingerprint===link.fingerprint&&
    Number.isSafeInteger(link.first)&&Number.isSafeInteger(link.second))
  const output=projectRows(source.program,source.result?.state??{})[link.first]
  const view=layout(query.program).views[link.second]
  const first=layout(source.program).views[link.first]
  requireThat(output&&view&&first.show.length===Object.keys(query.program.fields).length&&
    first.show.every(k=>query.program.fields[k]===source.program.fields[k]),
    'Choose a view that returns the same fields and types as the second tool.')
  return projectRows(query.program,{rows:output.rows})[link.second]
}

export function blankProgram(program:Definition){
  const {purpose,views}=layout(program)
  return {...program,code:JSON.stringify({purpose,views})}
}
