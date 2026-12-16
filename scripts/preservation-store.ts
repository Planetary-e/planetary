import { lstatSync,readFileSync,writeFileSync,existsSync } from 'node:fs'
import { join } from 'node:path'
import { requireThat } from '../src/policy.ts'
import { hash } from './preservation-bank.ts'
import { screen } from './study-owners.ts'
export const root=process.argv[2]
requireThat(/^\/private\/tmp\/planetary-preservation-[A-Za-z0-9]{6}$/.test(root))
const d=lstatSync(root)
requireThat(d.isDirectory() && d.uid===process.getuid!() && (d.mode&0o077)===0)
function path(key:string){
  requireThat(/^[a-zA-Z0-9-]+$/.test(key))
  return join(root,key+'.json')
}
export function ready(key:string){return existsSync(path(key))}
export function save(key:string,value:unknown){
  writeFileSync(path(key),JSON.stringify(screen({hash,value})),{flag:'wx',mode:0o600})
}
export function read(key:string){
  const file=path(key),stat=lstatSync(file)
  requireThat(stat.isFile() && stat.uid===d.uid && (stat.mode&0o077)===0 && stat.size<1000000)
  const data=JSON.parse(readFileSync(file,'utf8'))
  requireThat(data.hash===hash)
  return screen(key==='local'?data:data.value)
}
