import {createHash} from 'node:crypto'
import {requireThat} from '../policy.ts'
import {shape} from './contract.ts'

export function applicationPackage(code:string){
  requireThat(typeof code==='string'&&code.trim()&&Buffer.byteLength(code)<=6144)
  const runtime='app-1'
  const hash=createHash('sha256').update(JSON.stringify([runtime,code])).digest('hex')
  return {runtime,code,hash}
}

// Inspection must work without running generated code. A hash binds the
// approval to a specific copy. It makes no claim about who wrote the code.
export function inspectPackage(raw:string){
  requireThat(Buffer.byteLength(raw)<=40960)
  const obj=JSON.parse(raw)
  shape(obj,'code,hash,runtime')
  const copy=applicationPackage(obj.code)
  requireThat(obj.hash===copy.hash&&obj.runtime===copy.runtime)
  return copy
}
