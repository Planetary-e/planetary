import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {execution} from '../src/eight/execution.ts'
import {fingerprint} from '../src/eight/sheets.ts'
import type {SoftwareAction} from '../src/eight/software.ts'
import {preview,type Inputs,type Preview} from '../src/tools/software.ts'
import {screen,startInput} from '../src/tools/application.ts'
import {change,fresh} from '../src/objective/workspace.ts'
import {hour} from '../src/policy.ts'
import {discoveryBank} from '../scripts/twelve-discovery.ts'

const fixtures=[
  ['studio','45c0755fe0073192c34b4e44a3d77a3f9aa2db2e48091dcd9108e5ac6d99e518'],
  ['standings','c7ff8441c15c66d9428243e08eb877d78edd080bdaba2a25e16eab62395beed3'],
]

export function emergentApp(index:number):Preview{
  const [name,hash]=fixtures[index]
  const raw=readFileSync(new URL('./fixtures/alpha12-'+name+'.json',import.meta.url))
  assert.equal(createHash('sha256').update(raw).digest('hex'),hash)
  const {sources,...tool}=JSON.parse(raw.toString())
  assert.equal(sources,2)
  assert.equal(tool.program.runtime,'app-1')
  assert.deepEqual(tool.example,startInput)
  return tool
}

// Use new local source IDs. Neither the live conversations nor the acceptance
// sequence is restored into the generated app. All actions use the host ledger.
export async function replayEmergent(index:number,exercise:(press:(action:string,values:Inputs)=>Promise<string>,opening:string)=>Promise<void>){
  const tool=emergentApp(index)
  assert.deepEqual(await preview(tool.program.code,tool.program.name,startInput,undefined,'app-1'),tool)
  const time=Date.now(),messages=discoveryBank(true)[index]
  const state=await change(fresh(time,true),{kind:'new',goal:messages[0],criterion:''},time,new AbortController().signal)
  const project=state.selected!
  const thread=messages.map((message,i)=>({message,source:'chatgpt' as const,route:'research',answer:'Synthetic receipt '+i,at:time+i*24*hour}))
  state.goals[0].thread=thread
  let stored:ReturnType<Parameters<typeof execution>[0]['storage']['read']>
  const start=()=>execution({state:()=>state,roles:()=>undefined,available:()=>true,clock:()=>time+48*hour,
    storage:{read:()=>structuredClone(stored),save:value=>{stored=structuredClone(value)}}})
  let q=start()
  const send=async(software:SoftwareAction,approved=true)=>q.change({project,token:q.snapshot().token,op:'software',software,approved:approved?true:undefined})
  try{
    const last=Object.assign(thread[2],{work:{kind:'answer' as const,actions:['reviewed','built','reviewed'] as ('reviewed'|'built')[]}})
    q.proposeTool(project,last,{...tool,learnedFrom:thread.slice(0,2).map(fingerprint)})
    const {id,until}=q.snapshot().software!.offer!
    assert.equal(until,time+168*hour)
    assert(!q.snapshot().software!.active)
    const open={kind:'run',id,input:startInput} as const
    await assert.rejects(send(open))
    await assert.rejects(send({kind:'adopt',id},false))
    await send({kind:'adopt',id})
    await send(open)
    const result=()=>q.snapshot().software!.active!.result!
    const press=async(action:string,values:Inputs)=>{
      await send({kind:'run',id,input:{action,values:JSON.stringify(values)}})
      const before=result()
      await q.close()
      q=start()
      assert.deepEqual(result(),before)
      return result().text
    }
    await exercise(press,result().text)
    const saved=result()
    const button=screen(saved.state).actions[0]
    const values=JSON.stringify(Object.fromEntries(button.fields.map(f=>[f.key,f.example])))
    const step={kind:'run',id,input:{action:button.id,values}} as const
    await send({kind:'toggle',id})
    await assert.rejects(send(step))
    await send({kind:'toggle',id})
    assert.deepEqual(result(),saved)
    await send(step)
    thread.shift()
    q.reconcile()
    assert(!q.snapshot().software?.active)
  }finally{await q.close()}
}
