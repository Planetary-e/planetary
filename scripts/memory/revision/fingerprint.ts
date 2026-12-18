import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {protocol} from '../dialogue/report.ts'

export function fingerprint(mode:'effort'|'live'){
  const hash=createHash('sha256').update(protocol())
  const files=['fingerprint.ts','inference.ts','fresh.ts','../../../src/effort.ts',mode+'.ts']
  if(mode==='live')files.push('revision.ts')
  for(const name of files)hash.update(readFileSync(new URL(name,import.meta.url)))
  return hash.digest('hex')
}
