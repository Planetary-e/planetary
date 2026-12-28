// The owner connects one approved view to one approved program. Programs
// never receive the scheduler, grant, source definition, unshown fields,
// previous service results, or their own interactive state.
import {hour,requireThat} from '../policy.ts'
import {digest} from '../tools/runner.ts'
import {projectRows} from '../tools/record-view.ts'
import {execute} from '../tools/software.ts'
import {slots,type Instance,type SoftwareBook} from './software.ts'

export type Service={source:string,view:number,seal:string,until:number,runs:number,
  last?:{input:string,text:string,at:number},failed?:true}
function resolve(book:SoftwareBook,target:Instance,source:string,view:number){
  const origin=slots(book).find(slot=>slot.active?.id===source)?.active
  const fields=Object.entries(target.program.fields)
  requireThat(origin&&origin.id!==target.id&&!origin.disabled&&!origin.restored&&!target.disabled&&!target.restored&&
    target.program.runtime!=='records-1'&&fields.length===1&&fields[0][1]==='string'&&
    Number.isSafeInteger(view)&&origin.fingerprint===digest(origin.program)&&target.fingerprint===digest(target.program))
  const projection=projectRows(origin.program,origin.result?.state??{})[view]
  requireThat(projection)
  return {origin,seal:digest([origin.id,origin.fingerprint,view,target.id,target.fingerprint]),
    input:{[fields[0][0]]:JSON.stringify(projection.rows)}}
}
export function connectService(book:SoftwareBook,target:Instance,source:string,view:number,time:number,until:number){
  const result=resolve(book,target,source,view)
  requireThat(!target.service&&Buffer.byteLength(JSON.stringify(result.input))<=8192)
  target.service={source,view,seal:result.seal,runs:0,until:Math.min(time+168*hour,until,target.until,result.origin.until)}
}

// Invalidate the result as part of the same ledger change that updates or
// removes source rows. An expired or replaced dependency ends the grant.
export function checkServices(book:SoftwareBook,time:number){
  let changed=false
  for(const {active:t} of slots(book)){
    const service=t?.service
    if(!service||!t)continue
    try{
      const data=resolve(book,t,service.source,service.view)
      requireThat(service.until>time&&service.seal===data.seal&&time<Math.min(t.until,data.origin.until))
      if(service.last&&service.last.input!==digest(data.input)){
        delete service.last
        changed=true
      }
    }catch{delete t.service;changed=true}
  }
  return changed
}

export function pendingService(book:SoftwareBook){
  return slots(book).find(({active:t})=>t?.service&&!t.service.last&&!t.service.failed&&t.service.runs<100)?.active
}
export async function refreshService(book:SoftwareBook,target:Instance,signal:AbortSignal){
  const service=target.service!
  const {input,seal}=resolve(book,target,service.source,service.view)
  requireThat(seal===service.seal)
  const result=await execute(target.program,input,{},signal)
  requireThat(!Object.keys(result.state).length)
  return {input:digest(input),text:result.text}
}
