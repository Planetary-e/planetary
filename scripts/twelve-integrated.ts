// The same frozen inputs as EXP-185. No store, credentials, specialist tools,
// real qualification runs, or answers from the grader enter the experiment.
import assert from 'node:assert/strict'
import {allRoles,conversationText} from '../src/eight/mac-roles.ts'
import {assistant,type Command} from '../src/eight/assistant.ts'
import {budget} from '../src/eight/project-budget.ts'
import {nodeAgent} from '../src/eight/node-agent.ts'
import {fresh,change,display} from '../src/objective/workspace.ts'
import {integrationCases} from './twelve-conversation.ts'
import type {Ask} from './eleven-discovery.ts'

type Trial={probe:number,ms:number,input:number,output:number,steps:string[],actions:string[],route:string,text:string}

export async function integrated(ask:Ask,record:(row:Trial)=>void){
  for(const [index,{message,history}] of integrationCases().entries()){
    const signal=new AbortController().signal,now=Date.now()
    const view=display(await change(fresh(now,true),{kind:'new',goal:message,criterion:''},now,signal),now)
    const resources=budget({},Date.now,()=>{})
    const steps:string[]=[]
    let input=0,output=0,failure:unknown,ready=false
    // Isolate scripted enrollment. The adapter may call Astra only after
    // all four checks and only for the synthetic project turn.
    const fixtures=[
      '{"answer":"10:20","evidence":["A","B","C"]}','{"answer":"wording","evidence":["B"]}',
      '{"answer":"compare","evidence":["B"]}','{"answer":"contradicted","evidence":["A","C"]}'
    ]
    const router=assistant('fixture',{readChoices:()=>undefined,saveChoices(){}},{
      device:{os:'fixture',arch:'test',cpu:'fixture',ram:8,free:2,local:[],accelerator:'test'},
      chat:{status:()=>({state:'authorized',profile:'a',models:['mock'],displayNames:{mock:'Test'}}),
        async start(){throw Error()},async discover(){return ['mock']},async disconnect(){return true},close(){},
        async generate(request){
          try{
            assert(request.includedOnly)
            if(!ready){assert(fixtures.length);return {text:fixtures.shift()!,input:20,output:12}}
            const content=request.text
            assert(steps.length<5&&!failure)
            const role=content.includes('JSON with decision')?'review':content.includes('single string field finding')?'consult':'agent'
            const required=role==='review'?['decision','feedback']:role==='consult'?['finding']:['action','proposal','evidence','question','next']
            const schema={type:'object',additionalProperties:false,required,properties:Object.fromEntries(required.map(k=>[k,{type:'string'}]))}
            steps.push(role)
            const result=await ask({messages:[{content}],response_format:{json_schema:{schema}}})
            input+=result.input
            output+=result.output
            return {text:result.raw,input:result.input,output:result.output}
          }catch(error){failure=error;throw error}
        }}
    },()=>resources.run)
    const node=nodeAgent(async()=>{throw Error('Local inference disabled')},undefined,router.agentRequest,router.authorizeChat)
    try{
      const run=(cmd:Command)=>router.run(cmd,view,signal)
      const screen=(await run({op:'macChatGPT',approved:true})).preview!
      await run({op:'approve',ticket:screen.ticket,approved:true,allowance:true})
      const id=screen.resource.id
      for(const role of ['understanding','classification','verification'] as const){
        const test=(await run({op:'checkRole',role,id})).preview!
        await run({op:'approve',ticket:test.ticket,approved:true,allowance:true})
      }
      assert.equal(fixtures.length,0)
      const project=view.current!.id
      const thread=view.current!.thread=history.map(({user,assistant},i)=>({
        at:now-5+i,source:'chatgpt' as const,route:id,message:user,answer:assistant
      }))
      const chat={id,project,brief:message,text:conversationText(message,id,thread).text,
        mode:'enable',approved:true,own:true,allowance:true} as const
      const start=performance.now()
      ready=true
      node.submit({kind:'ask',project,message,previous:null,approved:true,chat},view,()=>true,allRoles(id))
      await node.whenIdle()
      if(failure)throw failure
      const job=node.status()!
      assert(job.primary)
      record({probe:index,ms:Math.round(performance.now()-start),input,output,steps,
        actions:job.outcome?.work?.actions??[],route:job.outcome?.route??'failed',text:job.outcome?.text??''})
    }finally{await node.close();router.close()}
  }
}
