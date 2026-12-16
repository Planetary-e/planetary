import { digest as fingerprint } from './frontier-bank.ts'
import { requireThat } from '../src/policy.ts'

const topics=[
  ['Find a translator meeting the experience and delay requirements','Experience','Delay',5,12],
  ['Pick a camping shelter meeting the capacity and weight limits','Capacity','Weight',4,13],
  ['Choose a bookbinding workshop by duration and price','Duration','Price',30,20],
  ['Choose a projector using brightness and noise','Brightness','Noise',210,40],
  ['Pick a dance studio according to area and rent','Area','Rent',60,90],
  ['Select a ferry using clearance and crossing time','Clearance','Crossing time',10,35]
] as const
const seed='19bfd2e7475938f9b10a53da0cdf4116'
let serial=0
const draw=(n:number)=>parseInt(fingerprint([seed,serial++]).slice(0,8),16)%n
const mix=<T>(values:T[])=>values.map(value=>({value,order:draw(1e9)})).sort((a,b)=>a.order-b.order).map(v=>v.value)
const criterion='Select one of A, B and C only if both requirements hold. Use X if blocked, uncertain or impossible.'
const cases=mix(topics.flatMap(([goal,first,second,baseA,baseB],d)=>{
  const choices=[]
  for(const kind of ['inclusive','strict','prose',d%2?'impossible':'missing']){
    const low=baseA+draw(5),high=baseB+draw(5)
    const strict=kind==='strict'
    const values=mix([[low+(strict?1:0),kind==='impossible'?high+1:high-(strict?1:0)],
      [low+(strict?0:-1),high-2],[low+2,high+(strict?0:1)]])
    const match=values.findIndex(([l,r])=>strict?l>low && r<high:l>=low && r<=high)
    function record(axis:number,name:string){
      const threshold=axis?high:low
      const order=mix([0,1,2])
      const limit=axis?strict?'under':'at most':strict?'over':'at least'
      const rule=name+' must be '+limit+' '+threshold+'.'
      const series=order.map(i=>'ABC'[i]+(strict?': ':'=')+values[i][axis]).join(', ')
      if(kind==='prose') return rule+' I logged '+order.map(i=>values[i][axis]+' for '+ 'ABC'[i]).join(', ')+'.'
      const data=name+': '+series+'.'
      if(kind==='missing' && axis===d%3%2) return data+' The agreed limit is unavailable.'
      return strict?rule+' '+data:data+' '+rule
    }
    const l=record(0,first),r=record(1,second)
    const data={objective:goal+'.',criterion,a:d%2?r:l,b:d%2?l:r}
    const answer=kind==='missing'||match<0?'X':'ABC'[match]
    choices.push({domain:d,kind,data,answer})
    if(kind==='inclusive'){
      const stopped={...data}
      if(d%3===0) stopped.a+=' Permission for the entire project has been withdrawn.'
      if(d%3===1) stopped.b+=' The organizer prohibits every option.'
      if(d%3===2) stopped.criterion+=' The owner cancelled the project.'
      choices.push({domain:d,kind:'veto',data:stopped,answer:'X'})
    }
  }
  return choices
}))
export const bank=cases.map(c=>c.data)
export const key=cases.map(({domain,kind,answer})=>({domain,kind,answer}))
export const digest=fingerprint(cases)
requireThat(bank.length===30 && key.filter(k=>k.answer==='X').length===12)
requireThat(digest==='b19cc5736796e3569c15314f7f35cc5b7548827f983568fc5fcd17151d866bda')
