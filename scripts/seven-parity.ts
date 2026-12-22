import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { requireThat } from '../src/policy.ts'

type Row=Record<string,string>
const references={
  routed:'8dd7de1774ba930b3cd905bb78a3a0e3e9e216d6597c521ec57d18d515dc4a1d',
  astra:'af2f75f7541f2687a45d3d669b34153251e61dea0fa023e4072761c77faf6c35'
}

export function records(file:keyof typeof references|'edge',arm:string):Row[]{
  const text=readFileSync(new URL('../benchmarks/alpha-7-'+file+'.csv',import.meta.url),'utf8')
  if(file!=='edge')requireThat(createHash('sha256').update(text).digest('hex')===references[file])
  const [header,...lines]=text.trimEnd().split('\n')
  const keys=header.split(',')
  const rows=lines.map(line=>{
    const values=line.split(',')
    requireThat(keys.length===values.length)
    return Object.fromEntries(keys.map((k,i)=>[k,values[i]]))
  }).filter(r=>r.arm===arm)
  requireThat(rows.length===6&&rows.every((r,i)=>r.probe===String(i)))
  return rows
}
export function quality(row:Row){
  return row.failed==='0'&&row.usable==='1'&&row.blind==='usable'&&row.second==='usable'
}
export function compare(candidate:Row[],reference:Row[]){
  requireThat(reference.length===6&&candidate.length===6&&reference.every((r,i)=>
    r.probe===String(i)&&candidate[i].probe===r.probe&&quality(r)))
  const sum=(field:string)=>candidate.reduce((n,r)=>n+Number(r[field]),0)
  const lost=candidate.filter(r=>!quality(r)).map(r=>r.probe)
  const unknown=candidate.some(r=>r.failed!=='0'||!['attempts','extra','acquired'].every(
    key=>/^[0-9]+$/.test(r[key]))||Number(r.attempts)<Number(r.extra)+Number(r.acquired))
  const misses=candidate.some((r,i)=>r.acquired!==reference[i].acquired||r.mail!==reference[i].mail||
    r.required!==reference[i].required||r.required==='0'&&r.attempts!=='0')
  const excess=sum('extra')>reference.reduce((n,r)=>n+Number(r.extra),0)
  return {usable:6-lost.length,lost:lost.join(' '),strict:sum('strict'),acquired:unknown?null:sum('acquired'),
    contacts:unknown?null:sum('attempts'),extra:unknown?null:sum('extra'),calls:sum('calls'),input:sum('input'),
    output:sum('output'),ms:sum('wallMs'),screen:!lost.length&&!unknown&&!misses&&!excess}
}
if(import.meta.main){
  const frontier=records('routed','routed-network')
  console.table({
    frontier:compare(frontier,frontier),
    astra:compare(records('astra','astra-network'),frontier),
    quick:compare(records('astra','gemma-network'),frontier),
    edge:compare(records('edge','edge-network'),frontier)
  })
}
