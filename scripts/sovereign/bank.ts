import {skills,type Episode} from '../collective/cases.ts'

// Source assignment is fixed before scoring. The alternative occupancy
// expert lacks a current record. The remaining published offers are current.
export const available=(offer:number)=>offer!==1
export const tasks:Episode[]=[
  [0,2,36,47,41,51],
  [1,3,18,29,30,37],
  [0,4,22,32,28,40],
  [2,4,24,33,33,43],
  [0,2,14,25,26,32],
  [1,3,31,42,37,48],
  [0,4,18,26,21,30],
  [2,4,27,43,32,41]
].map(([a,b,x,y,z,w],round)=>{
  const facts=[{skill:a,low:x,high:y,text:'More than '+(x-1)+' guests. Of '+(y+9)+' spaces, six are for guides and three for equipment. Count guests only.'},
    {skill:b,low:z,high:w,text:'Minimum '+(z-3)+' plus three extra guests required. From '+(w+11)+' spaces hold eight for staff and three for supplies.'}]
  const goal='Find the inclusive guest range that satisfies '+skills[a][0]+' and '+skills[b][0]+'.'
  return {roster:0,round,block:0,goal,unit:'number of guests',facts}
})
