import { isDeepStrictEqual } from 'node:util'
import { randomUUID } from 'node:crypto'
import { line,requireThat } from '../policy.ts'
import { shape } from '../tools/contract.ts'
import { countQuestion,type ObjectiveView } from './contract.ts'
import { canConsult,interestThreshold,conflictingInterest } from './planning.ts'

export type Side='owner'|'peer'
export type Channel={until:number,send:(from:Side,packet:object,expires?:number)=>Promise<unknown>,close:()=>void}
export type Connect=(run:(channel:Channel)=>Promise<void>,signal:AbortSignal)=>Promise<unknown>

type Phase='invitation'|'waiting'|'connecting'|'ready'|'sending'|'asked'|'clarification'|'clarified'|'answered'|'reviewed'|'declined'|'ended'|'failed'
type Assessment='supports'|'obstacle'|'unsure'
export type SessionView={
  assessment?:Assessment,focus?:string,allowClarification?:true,clarification?:string,response?:string,
  revision:string,phase:Phase,now:number,until:number,question?:string,answer?:string|number,
  decision?:string,countAvailable?:boolean,canAsk?:boolean
}
export type Choice={kind:'allow'|'review',approved:true}|{kind:'ask',question:string,approved:true,task?:number,allowClarification?:true}|
  {kind:'clarify'|'respond',text:string,approved:true}|
  {kind:'answer',answer:string|number,approved:true,assessment?:Assessment}|{kind:'decline'|'withdraw'}
export type Context={revision:string,view:ObjectiveView}
const terminal=(p:Phase)=>p==='ended'||p==='failed'||p==='declined'
function plain(value:unknown){
  const text=line(value,240)
  requireThat(value===text&&!/[\p{C}\u2028\u2029]/u.test(text))
  return text
}

// Trusted local rehearsal. The supervisor coordinates consent and lifetime.
// The receiving view uses only decoded application messages, never the sender's draft.
export function consultation(connect:Connect,clock=Date.now,onEnd?:()=>void){
  const start=clock(),controller=new AbortController()
  let until=start+600000,phase:Phase='invitation',revision=randomUUID()
  const approved=new Set<Side>()
  let endpoint:Channel|undefined,done:(()=>void)|undefined,session:Promise<unknown>|undefined
  let focus:string|undefined,assessment:Assessment|undefined
  let question:string|undefined,answer:string|number|undefined
  let allowClarification:true|undefined,clarification:string|undefined,response:string|undefined
  let link:string|undefined,request:string|undefined,minimum:number|undefined
  let timer:NodeJS.Timeout|undefined
  function move(next:Phase){phase=next;revision=randomUUID()}
  function end(status:'ended'|'failed'|'declined'='ended'){
    if(terminal(phase))return
    move(status)
    clearTimeout(timer)
    controller.abort()
    approved.clear()
    focus=assessment=undefined
    allowClarification=clarification=response=undefined
    link=request=question=answer=minimum=undefined
    done?.()
    endpoint?.close()
    endpoint=undefined
    onEnd?.()
  }
  function valid(){
    if(clock()<start||clock()>=until)end()
    return !terminal(phase)
  }
  function arm(){
    clearTimeout(timer)
    timer=setTimeout(()=>end(),Math.max(1,until-clock())).unref()
  }
  arm()
  function begin(){
    move('connecting')
    session=connect(async channel=>{
      if(!valid()){channel.close();return}
      endpoint=channel
      until=Math.min(until,channel.until)
      if(!valid())return
      arm()
      move('ready')
      await new Promise<void>(finish=>{done=finish})
    },controller.signal).then(()=>end('failed'),()=>end('failed'))
  }
  function current(ctx?:Context){
    if(ctx?.view.expires!==undefined&&clock()>=ctx.view.expires)return
    const c=ctx?.view.current
    return c&&!c.catchUp.conflicts.length&&c.dependency.owner!=='solo'&&!c.closed&&c.confirmed&&c.plan.mode!=='reconsider'&&!c.grounding?.blocked&&
      canConsult(c.goal+' '+c.criterion)?c:undefined
  }
  function view(side:Side,ctx?:Context):SessionView{
    valid()
    if(side==='owner'&&link&&(!current(ctx)||ctx?.revision!==link))end()
    const result:SessionView={revision,now:clock(),until,phase:phase==='invitation'&&approved.has(side)?'waiting':phase}
    if(terminal(phase))return result
    if(side==='owner')result.canAsk=!!current(ctx)
    if(side==='owner')result.countAvailable=!!interestThreshold(current(ctx)?.evidence??[])
    if(question)result.question=question
    if(focus&&side==='owner')result.focus=focus
    if(allowClarification)result.allowClarification=true
    if(clarification)result.clarification=clarification
    if(response)result.response=response
    if(assessment)result.assessment=assessment
    if(answer!==undefined)result.answer=answer
    if(side==='owner'&&phase==='reviewed'){
      if(typeof answer==='number'&&minimum!==undefined){
        const difference=minimum-answer
        result.decision=conflictingInterest(ctx!.view.current!.replies,answer)?
          'Counts conflict. Check the dates, groups and overlap before comparing interest with the minimum. Do not combine counts.':
          difference>0?
          'Hold the purchase. '+difference+' more expressions of interest would be needed to reach '+minimum+'.':
          'Interest meets the '+minimum+' household minimum. Verify actual orders, warranty and safety before considering a purchase.'
      }else if(assessment){
        const subject=focus?'“'+focus+'”':'your success criterion'
        result.decision=assessment==='obstacle'?
          'Reconsider '+subject+'. Check the reported obstacle and prepare a fallback before relying on this step.':
          assessment==='supports'?'Compare the supporting information with '+subject+'. Verify it independently before marking anything complete.':
          'Keep '+subject+' open. Identify what evidence is still missing.'
      }else result.decision='Check this contribution against your success criterion before acting. It is not a verified fact or a commitment.'
    }
    return result
  }
  async function send(side:Side,packet:object){
    requireThat(endpoint&&valid())
    move('sending')
    try{
      const data=await endpoint.send(side,packet,until)
      requireThat(valid()&&phase==='sending'&&isDeepStrictEqual(data,packet))
      return data as Record<string,unknown>
    }catch{
      end('failed')
      requireThat(false,'The session ended. Delivery is uncertain. No automatic retry.')
    }
  }
  async function act(side:Side,expected:string,action:Choice,ctx?:Context){
    // Either participant can always terminate, including during delivery.
    if(action.kind==='withdraw'){
      shape(action,'kind')
      end()
      return
    }
    requireThat(valid()&&expected===revision,'This exchange changed. Review it again.')
    if(action.kind==='decline'){
      shape(action,'kind')
      requireThat(side==='peer'&&(phase==='asked'||phase==='invitation'||phase==='clarified')||
        side==='owner'&&phase==='clarification'&&ctx&&link===ctx.revision&&current(ctx))
      if(phase!=='invitation')await send(side,{request,kind:'decline'})
      end('declined')
      return
    }
    requireThat('approved' in action&&action.approved===true)
    switch(action.kind){
      case 'allow':
        shape(action,'approved,kind')
        requireThat(phase==='invitation'&&!approved.has(side))
        if(side==='owner'){
          requireThat(current(ctx)&&ctx)
          link=ctx.revision
          if(ctx.view.expires)until=Math.min(until,ctx.view.expires)
          arm()
        }
        approved.add(side)
        // Both approvals apply to the same invitation. The set prevents replay.
        if(approved.size===2)begin()
        return
      case 'ask':{
        const more=action.allowClarification
        requireThat(more===undefined||more===true)
        shape(action,(more?'allowClarification,':'')+'approved,kind,question'+(action.task===undefined?'':',task'))
        const c=current(ctx)
        requireThat(side==='owner'&&phase==='ready'&&c&&ctx&&link===ctx.revision)
        const text=plain(action.question)
        requireThat(!more||text!==countQuestion)
        if(action.task!==undefined){
          requireThat(text!==countQuestion&&Number.isSafeInteger(action.task)&&c.tasks[action.task]&&!c.tasks[action.task].done)
          // Never send the task or its position to the contributor.
          focus=c.tasks[action.task].text
        }
        minimum=text===countQuestion?interestThreshold(c.evidence):undefined
        requireThat(text!==countQuestion||minimum!==undefined)
        if(ctx.view.expires)until=Math.min(until,ctx.view.expires)
        arm()
        request=randomUUID()
        const received=await send(side,{kind:'question',request,text,...(more?{allowClarification:true}:{})})
        if(received.allowClarification===true)allowClarification=true
        question=plain(received.text)
        move('asked')
        return
      }
      // A single, opt-in detour. The request id, project revision and expiry stay fixed.
      // Neither a partial answer nor a negotiated change can be reviewed as the final reply.
      case 'clarify':{
        shape(action,'approved,kind,text')
        requireThat(side==='peer'&&phase==='asked'&&allowClarification)
        const received=await send(side,{kind:'clarify',request,text:plain(action.text)})
        clarification=plain(received.text)
        move('clarification')
        return
      }
      case 'respond':{
        shape(action,'approved,kind,text')
        requireThat(side==='owner'&&phase==='clarification'&&ctx&&link===ctx.revision&&current(ctx))
        const received=await send(side,{kind:'respond',request,text:plain(action.text)})
        response=plain(received.text)
        move('clarified')
        return
      }
      case 'answer':{
        shape(action,action.assessment===undefined?'answer,approved,kind':'answer,approved,assessment,kind')
        requireThat(side==='peer'&&(phase==='asked'||phase==='clarified')&&question)
        const value=action.answer
        if(question===countQuestion)requireThat(typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=100000)
        else plain(value)
        const label=action.assessment
        if(label!==undefined)requireThat(question!==countQuestion&&['supports','obstacle','unsure'].includes(label))
        const received=await send(side,{kind:'answer',request,value,...(label?{assessment:label}:{})})
        assessment=received.assessment as Assessment|undefined
        answer=received.value as string|number
        move('answered')
        return
      }
      case 'review':
        shape(action,'approved,kind')
        requireThat(side==='owner'&&phase==='answered'&&ctx&&link===ctx.revision&&current(ctx))
        move('reviewed')
        return
      default:requireThat(false)
    }
  }
  return {view,act,edited(){if(link)end()},end,async close(){end();await session}}
}
export type Consultation=ReturnType<typeof consultation>
