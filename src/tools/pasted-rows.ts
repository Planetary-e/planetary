import {requireThat} from '../policy.ts'
import type {Definition,Inputs} from './software.ts'
import {checkedInput} from './record-view.ts'

// A plain clipboard range, never a workbook, CSV dialect or formula evaluator.
// Reject the entire paste if any part is incomplete or ambiguous.
export function pastedRows(fields:Definition['fields'],text:string):Inputs[]{
  requireThat(text.length<=16384&&new TextEncoder().encode(text).length<=16384)
  const [header,...lines]=text.replace(/\r\n/g,'\n').replace(/\n$/,'').split('\n')
  const keys=header.split('\t')
  requireThat(lines.length>=1&&lines.length<=100&&keys.length===Object.keys(fields).length&&
    new Set(keys).size===keys.length&&keys.every(k=>Object.hasOwn(fields,k)))
  return lines.map(line=>{
    const cells=line.split('\t')
    requireThat(cells.length===keys.length)
    const row=Object.fromEntries(keys.map((key,i)=>{
      const cell=cells[i]
      requireThat(cell.trim()===cell&&cell.length>0&&!cell.startsWith('"'))
      if(fields[key]==='string')return [key,cell]
      if(fields[key]==='number'){
        requireThat(/^-?\d+(?:\.\d+)?$/.test(cell)&&Math.abs(Number(cell))<=Number.MAX_SAFE_INTEGER)
        return [key,Number(cell)]
      }
      requireThat(/^(true|false|yes|no)$/i.test(cell))
      return [key,/^(true|yes)$/i.test(cell)]
    }))
    checkedInput(fields,row)
    return row
  })
}
