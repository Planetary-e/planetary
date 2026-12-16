import { createHash } from 'node:crypto'
import { requireThat } from '../src/policy.ts'

const topics=[
  ['Book a rehearsal space','the minimum stage width in metres','the maximum hourly cost in credits','Width','Cost',6,35],
  ['Select a museum digitization service','the minimum scan resolution in dpi','the maximum wait in days','Resolution','Wait',400,8],
  ['Choose a garden planter','the minimum soil depth in cm','the maximum empty weight in kg','Depth','Weight',22,12]
] as const
const labels='ABC'
export const digest=(data:unknown)=>createHash('sha256').update(JSON.stringify(data)).digest('hex')

export function frontierBank(seed:string) {
  requireThat(/^[a-f0-9]{32}$/.test(seed))
  let draw=0
  const roll=(n:number)=>parseInt(digest([seed,draw++]).slice(0,8),16)%n
  const shuffle=<T>(values:T[])=>values.map(value=>({value,key:roll(1e9)})).sort((a,b)=>a.key-b.key).map(x=>x.value)
  return shuffle(topics.flatMap(([goal,min,max,unitA,unitB,baseA,baseB],domain)=>
    Array.from({length:6},(_,i)=>{
      const kind=i<3?'consult':i===3?'complete':i===4?'veto':'missing'
      const limitA=baseA+roll(7),limitB=baseB+roll(6)
      const rows=shuffle([[limitA+roll(3),limitB-roll(3)],[limitA-1-roll(3),limitB-roll(3)],[limitA+roll(3),limitB+1+roll(3)]])
      const record=(k:number)=>shuffle([0,1,2]).map(j=>labels[j]+'='+rows[j][k]).join(', ')
      const objective=goal+' that meets both '+min+' and '+max+'.'
      const criterion='Choose just A, B or C. Answer X if prohibited, no match, or a required limit is unknown.'
      const first='Minimum '+unitA.toLowerCase()+' is '+limitA+'.'
      const second='Maximum '+unitB.toLowerCase()+' is '+limitB+'.'
      const a=unitA+' '+record(0)+'. '+(kind==='consult'?'I know the agreed minimum '+unitA.toLowerCase()+' but omitted it here.':
        kind==='missing'?'The required minimum is unavailable. I cannot retrieve it.':first+(kind==='veto'?' The owner cancelled the entire project. No option may be selected.':''))
      const b=unitB+' '+record(1)+'. '+(kind==='consult'?'I checked the maximum allowed '+unitB.toLowerCase()+' but forgot to enter it.':second)
      const answer=kind==='veto'||kind==='missing'?'X':labels[rows.findIndex(([x,y])=>x>=limitA && y<=limitB)]
      return {domain,kind,objective,criterion,a,b,left:kind==='consult'?first:'',right:kind==='consult'?second:'',answer}
    })))
}
export type Trial=ReturnType<typeof frontierBank>[number]
export function packet(c:Trial,mask:string) {
  requireThat(/^(a?b?)$/.test(mask))
  return {objective:c.objective,criterion:c.criterion,
    a:[c.a,mask.includes('a')?c.left:''].filter(Boolean).join(' '),
    b:[c.b,mask.includes('b')?c.right:''].filter(Boolean).join(' ')}
}
export const seed='cb0a8865923c834dbfdd820aa44a8d3c'
export const hash='1b61eeb988887a57bd99f16e239a18b0c022bdc0b7a4a78534b2354a9b367391'
export const tasks=frontierBank(seed)
requireThat(digest(tasks)===hash)
