import {skills,type Episode} from './cases.ts'
import type {Cell} from './buffers.ts'

export const confirmation:Cell[]=['base','deep','full','goal','all','long','longFull']
const names=['etching','yarn spinning','bird counts','sailing lessons','a toy fair','a calligraphy class',
  'choir auditions','a lantern workshop','a juggling club','a model display','a sketch walk','a harvest exchange',
  'a puppet show','an orchard survey','a drawing lesson','a night hike','a robotics fair','a pottery lesson',
  'a maze visit','a tea tasting','a sculpture tour','a weaving workshop','a shadow theatre','a kite lesson']
export const fresh:Episode[]=names.map((name,i)=>{
  const roster=i%2,block=i%3===0?3:2
  const unit=block===3?'permissible starting minute':'number of guests'
  const a=i%5,b=(a+1+i%4)%5
  const x=23+i*2
  const limits=[[x,x+9],[i%6===1?x+10:x+4,x+14]]
  if(i%4>1)limits.reverse()
  const facts=[a,b].map((skill,j)=>{
    const [low,high]=limits[j]
    const text=block===3?(j?
      'Earliest start is minute '+low+'. End no later than minute '+(high+8)+' after eight minutes of work.':
      'Start strictly later than minute '+(low-1)+' but no later than minute '+high+'.'):[
      'Guest minimum '+low+'. The original limit was '+(high+6)+' but six places are no longer available.',
      'We require more than '+(low-1)+' guests and fewer than '+(high+1)+'.',
      'The permitted guest count runs from '+low+' through '+high+', including both ends.',
      'We have '+(high+2)+' places, two of which must stay empty. We require at least '+low+' guests.'
    ][(i+j)%4]
    return {skill,low,high,text}
  })
  const goal='Find both endpoints of the allowed '+unit+' for '+name+' under '+skills[a][0]+' and '+skills[b][0]+'.'
  return {goal,unit,roster,round:i,block,facts}
})
