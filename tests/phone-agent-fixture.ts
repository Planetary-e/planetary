import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import {assistant,type Setup} from '../src/eight/assistant.ts'
import {conversationText} from '../src/eight/mac-roles.ts'
import type {firstStore} from '../src/first-store.ts'
import {display} from '../src/objective/workspace.ts'

// Only the provider and owner choices are scripted. Persist them through
// the same role qualification and continuing-conversation checks as the Mac.
export async function phoneFixture(book:ReturnType<typeof firstStore>){
  const view=display(book.workspace()!,Date.now())
  const work=view.current!
  work.thread=[]
  const checks=[
    '{"answer":"10:20","evidence":["A","B","C"]}','{"answer":"wording","evidence":["B"]}',
    '{"answer":"compare","evidence":["B"]}','{"answer":"contradicted","evidence":["A","C"]}'
  ]
  const calls:string[]=[]
  const responses=['Try the public guide first.','Review the guide with the install steps.'].flatMap(proposal=>[
    {mode:'delegate',reply:'Checking the wording.'},{route:'local',question:''},
    {action:'draft',proposal,evidence:'Owner request',question:'none',next:'none'},
    {decision:'accept',feedback:'none'}
  ])
  const setup:Setup={
    device:{os:'fixture',arch:'test',cpu:'fixture',ram:8,free:2,local:[],accelerator:'test'},
    chat:{status:()=>({state:'authorized',profile:'a',models:['mock'],displayNames:{mock:'Test'}}),
      async start(){throw Error()},async discover(){return ['mock']},async disconnect(){return true},close(){},
      async generate(input){
        assert(input.includedOnly)
        if(checks.length)return {text:checks.shift()!,input:20,output:12}
        calls.push(input.text)
        const reply=responses.shift()
        if(!reply)await wait(2500)
        return {text:JSON.stringify(reply??{mode:'chat',reply:'Cancelled reply.'}),input:20,output:12}
      }}
  }
  const router=assistant('fixture',book,setup)
  const signal=new AbortController().signal
  const screen=(await router.run({op:'macChatGPT',approved:true},view,signal)).preview!
  const id=screen.resource.id
  await router.run({op:'approve',ticket:screen.ticket,approved:true,allowance:true},view,signal)
  for(const role of ['understanding','classification','verification'] as const){
    const test=(await router.run({op:'checkRole',role,id},view,signal)).preview!
    await router.run({op:'approve',ticket:test.ticket,approved:true,allowance:true},view,signal)
  }
  router.authorizeChat({id,project:work.id,brief:work.goal,text:conversationText(work.goal,id,[]).text,
    mode:'enable',approved:true,own:true,allowance:true},view)
  router.close()
  return {setup,calls}
}
