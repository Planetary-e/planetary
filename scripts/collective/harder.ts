import {skills,type Episode} from './cases.ts'
import type {Cell} from './buffers.ts'

export const budgets:Cell[]=['base','long','deep']
export const hard:Episode[]=Array.from({length:16},(_,i)=>{
  const start=i%2===0
  const unit=start?'permissible starting minute':'number of guests'
  const a=i%5,b=(a+1+i%4)%5
  const x=41+i*3,y=x+8+i%3
  const limits=[[x,y],[i%4===2||i%4===3?y:y-4,y+6]]
  if(i===2||i===7||i===8||i===13)limits[1][0]=y+1
  if(i%3)limits.reverse()
  const facts=[a,b].map((skill,j)=>{
    const [low,high]=limits[j]
    const text=start?(j?
      'Starts must be after minute '+(low-1)+'. Allow 13 minutes of work plus 4 minutes to clean up by minute '+(high+17)+'.':
      'Open at minute '+(low-5)+'. Allow five minutes before starting. Finish 11 minutes of work strictly before minute '+(high+12)+'.'):
      j?'More than '+(low-1)+' guests. Of '+(high+9)+' spaces, six are for guides and three for equipment. Count guests only.':
        'Minimum '+(low-3)+' plus three extra guests required. From '+(high+11)+' spaces hold eight for staff and three for supplies.'
    return {skill,low,high,text}
  })
  const goal='Find the inclusive '+unit+' range for workshop '+(71+i)+' that satisfies '+skills[a][0]+' and '+skills[b][0]+'.'
  return {goal,unit,roster:i%2,round:i,block:start?3:2,facts}
})
