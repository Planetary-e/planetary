import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {dispatch,type Role} from '../src/dispatch.ts'
import {conversationText,type ProjectTurn} from '../src/eight/mac-roles.ts'
import {projectWork} from '../src/eight/work.ts'
import {candidate} from '../src/eight/conversation-update.ts'
import {modify,propose} from '../src/eight/software.ts'
import {preview,type Definition} from '../src/tools/software.ts'
import {projectRows,records} from '../src/tools/record-view.ts'
import {hour} from '../src/policy.ts'
import {meter} from './eleven-preserve.ts'
import type {Ask} from './eleven-discovery.ts'

export async function updates(ask:Ask,record:(r:object)=>void){
  const bytes=readFileSync(new URL('./eleven-updates.json',import.meta.url))
  assert.equal(createHash('sha256').update(bytes).digest('hex'),'c8d7ce8e36e044c7ba02ed41230f7e5f55c6cdf44c20712856eea9e3638ec4c2')
  const bank:{messages:string[],fields:Definition['fields']}[]=JSON.parse(bytes.toString())
  for(const [owner,{messages,fields}] of bank.entries()){
    const show=Object.keys(fields)
    const code=JSON.stringify({purpose:'Synthetic approved view',views:[{title:'Current',show,groupBy:show[1],where:{field:show[2],op:'is',value:true}}]})
    const example=Object.fromEntries(show.map(k=>[k,fields[k]==='boolean'?false:'Example']))
    const project='project'+owner
    const offered=propose(undefined,project,'synthetic',0,await preview(code,'Workspace',example,undefined,'records-1'),168*hour)
    const id=offered.software!.offer!.id
    let book=(await modify(offered,project,{kind:'adopt',id})).next!
    for(const arm of ['personal','direct']){
      const thread:ProjectTurn[]=[]
      const route='research'
      for(const [index,message] of messages.entries()){
        const {history}=JSON.parse(conversationText(message,route,thread).text)
        const m=meter(ask)
        const role=(name:Role)=>({choose:(job:unknown)=>m.choose(name,job,history)})
        let text='',feedback='',write=false
        if(arm==='direct'){
          text=JSON.parse(await m.send('direct','Answer the current message. Prior conversation is context only. '+JSON.stringify({history,message}))).answer
        }else{
          const answer=await dispatch({talker:role('talker'),judge:role('judge'),doer:role('doer'),reviewer:role('reviewer')},
            ()=>({objective:message,knowledge:[]}),m.signal,()=>{},undefined,undefined,
            {message,reply:()=>{},work:projectWork(message,()=>{},undefined,'off',true,true,undefined,
              {fields:()=>fields,receive:s=>{feedback=s}})})
          text=[answer.text,answer.question].filter(Boolean).join(' ')
          const suggestion=candidate(book.software!.active!,message,feedback)
          if(suggestion){
            const {input,index:i}=suggestion
            book=(await modify(book,project,i===undefined?{kind:'run',id,input}:{kind:'edit',id,input,index:i})).next!
            write=true
          }
        }
        thread.push({message,source:'chatgpt',route,at:index*24*hour,answer:text})
        const a=book.software!.active!,state=a.result?.state??{}
        record({owner,index,arm,...m.report(),text,...(arm==='personal'&&{write,offered:!!feedback,
          rows:records(a.program,state),visible:projectRows(a.program,state)[0].rows})})
      }
    }
  }
}
