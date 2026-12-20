// Run unchanged against the Alpha 4 workspace and the integrated product.
import {fresh,change,display} from '../src/objective/workspace.ts'
import type {ObjectiveAction} from '../src/objective/contract.ts'
const start=Date.UTC(2027,0,1)
const objective="I want to develop Planetary into a sustainable European open-source project. Help me understand the opportunities, identify research and commercial partners, prepare a funding strategy and organize the work without exceeding my available time and resources."
let s=fresh(start)
const signal=new AbortController().signal
const act=async(cmd:ObjectiveAction)=>{s=await change(s,cmd,start,signal)}
await act({kind:'new',goal:objective,criterion:'A working brief for a European open-source research pilot with partners and funding.'})
const id=s.selected!
await act({kind:'addNote',text:'Research funding for the Planetary pilot requires 3 independent institutions under the revised Cedar Commons terms.'})
await act({kind:'new',goal:'Restore my family archive offline.',criterion:''})
await act({kind:'open',id})
const v=display(s,start+6*86400000).current!
console.log({resumed:v.goal===objective,openTasks:v.tasks.length,context:v.context.length,
  prior:v.context.some(t=>t.includes('two independent EU')),update:v.context.some(t=>t.includes('3 independent')),
  calls:v.usage?.calls??0})
