import {hybrid,localModel,macRoles,roleTasks,reviewedBrief,type Assignments,type RoleTask} from './mac-roles.ts'
import {shape} from '../tools/contract.ts'
import {createHash,randomUUID} from 'node:crypto'
import {requireThat} from '../policy.ts'
import {mentionsParticipant} from '../objective/owner.ts'
import {localAssistance} from '../qwen.ts'
import type {ObjectiveView} from '../objective/contract.ts'
import {inspectDevice,personalServer,type Device} from './device.ts'
import {chatgpt} from './chatgpt.ts'
import {archive,grade,probe,qualificationVersion,responsibilities,roleLabels,type Grade,type Responsibility,type Phase} from './qualification.ts'

type Source='device'|'server'|'chatgpt'
type Resource={id:string,source:Source,model:string,name:string}
type Trial=Resource&{role:Responsibility,at:number,phase:Phase|'project',ms:number,input?:number,output?:number,
  grade?:Grade,failed?:boolean,feedback?:'helped'|'wrong'}
export type Preferences={priority:'quality'|'private'|'cost'|'balance',share:'nothing'|'public'|'each'|'categories',categories:Responsibility[],euros:number}
type Choice={id:string,previous?:string,version:number}
type Choices={custom?:true,assignments?:Assignments,macChat?:true,macProfile?:string,localAgent?:boolean,version:string,ready:boolean,prefs:Preferences,routes:Partial<Record<Responsibility,Choice>>,log:Trial[]}
const initial=():Choices=>({version:qualificationVersion,ready:false,prefs:{priority:'balance',share:'nothing',categories:[],euros:0},routes:{},log:[]})
type Store={readChoices():Choices|undefined,saveChoices(value:Choices):void}
type Plan=ReturnType<typeof chatgpt>
export type Setup={macConnection?:()=>Plan,device?:Device,chat?:Omit<Plan,'forget'>&{forget?:()=>void},server?:ReturnType<typeof personalServer>,local?:typeof localAssistance}
export type Command=
  | {op:'manual'|'disconnect'|'models'|'server'|'status'}
  | {op:'connect',profile?:string}
  | {op:'attachMac'|'detachMac',approved:true}
  | {op:'nodeAgent',enabled:boolean}
  | {op:'configure',prefs:Preferences}
  | {op:'custom',assignments:Assignments,approved:true}
  | {op:'checkRole',role:RoleTask,id:string}
  | {op:'macChatGPT',approved:true}
  | {op:'select',role:Responsibility,id:string}
  | {op:'undo'|'remove',role:Responsibility}
  | {op:'preview',role:Responsibility,id:string,phase:Phase|'project',brief?:string}
  | {op:'approve',ticket:string,approved:true,own?:true,publicOnly?:true,allowance?:true,rememberPlan?:true}
  | {op:'sendChat',id:string,project:string,receipt:string,brief:string,text:string,approved:true,own:true}
  | {op:'feedback',at:number,outcome:'helped'|'wrong'}
export type AssistAction={kind:'assist',request:Command}
export type Preview={project?:string,agent?:keyof typeof roleTasks,roleCheck?:keyof typeof roleTasks,enableChat?:true,resource:Resource,role:Responsibility,phase:Trial['phase'],text:string,ticket:string,until:number}
export type Approval=Extract<Command,{op:'approve'}>
export type PlanCheck={receipt:string,project:string,id:string,until:number}
export type Reply={planCheck?:PlanCheck,message?:string,link?:string,preview?:Preview,result?:{text:string,at:number,source:Source}}
const duration=120000
function resource(source:Source,model:string,scope:string,name:string):Resource{
  const id=createHash('sha256').update(JSON.stringify([qualificationVersion,source,model,scope])).digest('hex')
  return {source,model,name,id}
}
function check(p:Preferences){
  requireThat(p&&['quality','private','cost','balance'].includes(p.priority)&&['nothing','each','categories','public'].includes(p.share)&&
    Array.isArray(p.categories)&&p.categories.length<=responsibilities.length&&p.categories.every(r=>responsibilities.includes(r))&&
    Number.isInteger(p.euros)&&p.euros>=0&&p.euros<=10000)
  return {priority:p.priority,share:p.share,categories:[...new Set(p.categories)],euros:p.euros}
}
function eligible(p:Preferences,r:Resource,role:Responsibility){
  return r.source==='device'||p.share!=='nothing'&&(p.share!=='categories'||p.categories.includes(role))
}
function task(role:Responsibility,brief?:string){
  requireThat(typeof brief==='string'&&brief.trim()&&brief.length<=1200&&!/[\x00-\x08\x0b-\x1f\x7f]/.test(brief))
  requireThat(!mentionsParticipant(brief),'Remove participant names and contributions. Only your own information can be used.')
  return reviewedBrief(roleLabels[role],brief)
}
export function assistant(root:string,store:Store,setup:Setup={}){
  const device=setup.device??inspectDevice(root)
  const own=setup.chat??chatgpt(root)
  let chat=own
  const server=setup.server??personalServer(process.env.PLANETARY_PERSONAL_SERVER)
  const local=setup.local??localAssistance
  let models:string[]=[]
  let config=initial()
  let unavailable=false
  try{config=store.readChoices()??initial()}catch{unavailable=true}
  if(config.version!==qualificationVersion)config=initial()
  function attach(profile?:string){
    requireThat(setup.macConnection&&chat===own&&own.status().state==='disconnected'&&
      !own.status().accounts?.length&&!unavailable)
    let prior:Plan|undefined
    try{
      prior=setup.macConnection()
      const status=prior.status()
      requireThat(status.profile&&(!profile||profile===status.profile)&&['authorized','exhausted'].includes(status.state))
      if(!profile)save({...config,macProfile:status.profile})
      chat=prior
    }catch{
      prior?.close()
      requireThat(false,'Sign-in unavailable. Quit the previous workspace and check the connection.')
    }
  }
  if(config.macProfile){try{attach(config.macProfile)}catch{/* No access until the same profile is available. */}}
  function detach(){
    if(chat!==own)chat.close()
    chat=own
  }
  function unlinked(){
    const pause=config.custom&&config.assignments&&Object.values(config.assignments).some(id=>
      config.log.some(entry=>entry.id===id&&entry.source==='chatgpt'))
    return {...config,macProfile:undefined,macChat:undefined,...(pause&&{custom:undefined,localAgent:false})}
  }
  function save(next:Choices){
    store.saveChoices(next)
    config=next
    unavailable=false
  }
  let issued=0,deadline=0
  let pending:Preview|undefined,timer:NodeJS.Timeout|undefined
  // Remembers a plan settings check only. No prompt or reusable
  // authorization to execute a request is stored in the workspace.
  type Check=PlanCheck&{issued:number,deadline:number}
  let checked:Check|undefined
  function discard(){clearTimeout(timer);pending=undefined;checked=undefined}
  function remember(reply:Reply,check:Omit<Check,'receipt'>){
    if(!reply.result||Date.now()<check.issued||Date.now()>=check.until||performance.now()>=check.deadline)return reply
    const {id,project,until}=check
    reply.planCheck={id,project,until,receipt:randomUUID()}
    checked={...check,...reply.planCheck}
    return reply
  }
  function resources(){
    const auth=chat.status()
    return [
      ...device.local.map(id=>resource('device',id,'b13331-quick-8192-v1',id==='gemma'?'Gemma on this computer':'Qwen on this computer')),
      ...models.map(id=>resource('server',id,server!.address,'Personal server · '+id)),
      ...(auth.state==='authorized'&&auth.profile?auth.models.map(id=>resource('chatgpt',id,auth.profile!,'ChatGPT · '+auth.displayNames[id])):[])
    ]
  }
  // A composer choice applies only to its reviewed ChatGPT route. It
  // cannot enable disclosure to another model, account, role or server.
  function policy(r:Resource,role:Responsibility){
    return config.macChat&&role==='planning'&&r.source==='chatgpt'&&config.routes.planning?.id===r.id
      ?planningPreferences():config.prefs
  }
  function evidence(r:Resource,role:Responsibility,prefs=policy(r,role)){
    const runs=config.log.filter(x=>x.id===r.id&&x.role===role&&x.at<=Date.now()&&Date.now()-x.at<7*86400000)
    const screen=runs.find(x=>x.phase==='onboarding'),second=runs.find(x=>x.phase==='heldout')
    const last=runs.find(x=>x.phase==='project'&&x.feedback)
    const passes=!!screen?.grade?.pass&&(!second||!!second.grade?.pass)&&
      !(last?.feedback==='wrong'&&last.at>=screen.at)&&!runs[0]?.failed
    // EXP-139 found a false positive on the short planning screen.
    const extra=r.source==='device'&&role==='planning'
    const usable=passes&&(!extra||!!second?.grade?.pass)&&eligible(prefs,r,role)
    const quality=Number(passes)+Number(!!second?.grade?.pass)+Number(last?.feedback==='helped')
    return {...r,screen,second,usable,quality}
  }
  function planningPreferences():Preferences{
    const p=config.prefs
    if(p.share==='nothing')return {...p,share:'categories',categories:['planning']}
    return p
  }
  function rolePolicy(role:Responsibility):Preferences{
    const p=config.prefs
    return p.share==='nothing'?{...p,share:'categories',categories:[role]}:p
  }
  function status(){
    const auth=chat.status()
    const all=resources()
    const {priority}=config.prefs
    const roles=responsibilities.map(role=>{
      const choices=all.map(r=>evidence(r,role))
      const selected=config.routes[role]
      const current=choices.find(x=>x.id===selected?.id)
      const ranked=choices.filter(x=>x.usable).sort((a,b)=>{
        const local=Number(b.source==='device')-Number(a.source==='device')
        return (priority==='private'||priority==='cost'?local:0)||b.quality-a.quality||local||a.screen!.ms-b.screen!.ms
      })
      const best=ranked[0]
      const improvement=!!(current&&best&&best.id!==current.id&&best.second?.grade?.pass&&current.second?.grade&&
        (!current.second.grade.pass||best.quality>current.quality||best.source==='device'&&current.source!=='device'&&best.quality===current.quality))
      return {role,label:roleLabels[role],historical:archive(role),current,selected,best,improvement,options:choices.map(x=>({id:x.id,usable:x.usable,checked:!!x.screen?.grade?.pass}))}
    })
    const candidates=all.filter(r=>r.source!=='device').map(r=>({
      ...r,checks:Object.values(roleTasks).map(role=>({
        role,allowed:eligible(rolePolicy(role),r,role),usable:evidence(r,role,rolePolicy(role)).usable
      }))
    }))
    return {config,candidates,unavailable,macAttached:chat!==own,
      canAttach:!!setup.macConnection&&chat===own&&auth.state==='disconnected'&&!auth.accounts?.length,
      device,server:server?.address,auth,resources:all,roles}
  }
  function enableChat(r:Resource){
    const prefs=planningPreferences()
    requireThat(r.source==='chatgpt'&&evidence(r,'planning',prefs).usable)
    const before=config.routes.planning
    const planning=before?.id===r.id?before:{id:r.id,previous:before?.id,version:(before?.version??0)+1}
    save({...config,localAgent:false,custom:undefined,macChat:true,ready:true,routes:{...config.routes,planning}})
  }
  function preview(resource:Resource,role:Responsibility,phase:Trial['phase'],text:string,view:ObjectiveView,enableChat?:true){
    requireThat(Buffer.byteLength(text)<=4096)
    issued=Date.now()
    deadline=performance.now()+duration
    pending={resource,role,phase,text,project:phase==='project'?view.current?.id:undefined,ticket:randomUUID(),until:Math.min(Date.now()+duration,view.expires??Infinity),enableChat}
    timer=setTimeout(discard,duration)
    return {preview:pending}
  }
  function reset(erase=false){
    discard()
    models=[]
    detach()
    save({...initial(),localAgent:false})
    if(erase)chat.forget?.()
  }
  function checkAssignments(roles:Assignments){
    shape(roles,'doer,judge,reviewer,talker')
    for(const key of macRoles){
      const id=roles[key]
      if(localModel(id))requireThat(device.local.includes(id),'That local model is unavailable.')
      else{
        const r=resources().find(r=>r.id===id)
        const task=roleTasks[key]
        requireThat(r&&r.source!=='device'&&evidence(r,task,rolePolicy(task)).usable,'Check this model for its assigned role first.')
      }
    }
  }
  // Only the dispatcher can prepare a structured agent request. The
  // browser can approve the exact ticket or cancel, never supply the job.
  async function agentRequest(key:keyof typeof roleTasks,id:string,input:unknown,message:string,view:ObjectiveView,
    signal:AbortSignal,review:(p:Preview,publicOnly:boolean)=>Promise<Approval>){
    const role=roleTasks[key]
    const configAtStart=config
    requireThat(config.custom&&config.assignments?.[key]===id&&view.current&&!view.current.closed)
    const {data,instructions}=input as {data:string,instructions:string}
    const fields=JSON.parse(data)
    // Never forward the Talker's output to the Judge. Both see only the
    // current owner message, even when the remaining engines run locally.
    if(key==='talker'){
      shape(fields,'message')
      requireThat(fields.message===message)
    }else{
      requireThat(fields.objective===message&&Array.isArray(fields.knowledge)&&!fields.knowledge.length)
      if(key==='judge')shape(fields,'knowledge,objective')
      else requireThat(Object.keys(fields).every(k=>['objective','knowledge','candidate','feedback'].includes(k)))
    }
    const schema={
      talker:'Return only JSON with exactly two string fields mode (chat or delegate) and reply (at most 240 characters).',
      judge:'Return only JSON with exactly two string fields route (local, memory, owner, peer, compute, permission or stop) and question (at most 240 characters).',
      doer:'Return only JSON with string fields proposal, evidence and question (none if absent). Each field must be under 600 UTF-8 bytes.',
      reviewer:'Return only JSON with decision (accept, revise or ask) and feedback (a short string under 280 UTF-8 bytes, or none).'
    }
    const text=[instructions,schema[key],data].join('\n')
    requireThat(Buffer.byteLength(text)<=4096&&!mentionsParticipant(text)&&!view.current.replies.some(x=>x.contribution&&
      text.normalize('NFKC').toLowerCase().includes(x.contribution.normalize('NFKC').toLowerCase())),
      'This request contains participant information or is too long.')
    if(!resources().some(r=>r.id===id)){
      const source=config.log.find(x=>x.id===id&&x.role===role)?.source
      if(source==='chatgpt'&&chat.status().state==='authorized'&&!chat.status().models.length)await chat.discover()
      if(source==='server'&&server&&!models.length)models=await server.discover(signal)
      signal.throwIfAborted()
    }
    const r=resources().find(r=>r.id===id)
    requireThat(config===configAtStart&&r&&r.source!=='device'&&evidence(r,role,rolePolicy(role)).usable,
      'The selected model is unavailable or needs a new check. Open Custom.')
    signal.throwIfAborted()
    const {preview:p}=preview(r,role,'project',text,view)
    p.agent=key
    try{
      const approval=await review(p,config.prefs.share==='public')
      signal.throwIfAborted()
      requireThat(pending===p&&config===configAtStart)
      const answer=await run(approval,view,signal,p)
      requireThat(answer.result,'No verified reply. Check your connection and allowance.')
      return {text:answer.result.text,usage:config.log[0]}
    }finally{if(pending===p)discard()}
  }
  async function run(cmd:Command,view:ObjectiveView,signal:AbortSignal,agent?:Preview):Promise<Reply>{
    signal.throwIfAborted()
    const prior=pending,plan=checked
    discard()
    const {prefs,routes,log}=config
    if('role' in cmd)requireThat(responsibilities.includes(cmd.role))
    switch(cmd.op){
      case 'status':return {}
      case 'configure':{
        const next=check(cmd.prefs)
        const paused=next.share==='nothing'||next.share==='categories'&&!next.categories.includes('planning')
        const customPaused=config.custom&&config.assignments&&hybrid(config.assignments)&&
          Object.entries(roleTasks).some(([key,role])=>!localModel(config.assignments![key as keyof typeof roleTasks])&&
            (next.share==='nothing'||next.share==='categories'&&!next.categories.includes(role)))
        save({...config,prefs:next,macChat:paused?undefined:config.macChat,
          ...(customPaused&&{custom:undefined,localAgent:false})})
        return {}
      }
      case 'attachMac':
        requireThat(cmd.approved===true)
        attach(config.macProfile)
        return {}
      case 'detachMac':
        requireThat(cmd.approved===true&&!!config.macProfile)
        detach()
        save(unlinked())
        return {}
      case 'nodeAgent':{
        requireThat(typeof cmd.enabled==='boolean'&&device.local.includes('gemma'))
        save({...config,localAgent:cmd.enabled,custom:undefined,macChat:undefined})
        return {}
      }
      case 'manual':save({...config,custom:undefined,assignments:undefined,macChat:undefined,localAgent:false,ready:true,routes:{},prefs:{...prefs,share:'nothing',categories:[]}});return {}
      case 'connect':{
        requireThat(!config.macProfile,'Unlink the earlier Mac connection first.')
        const link=await chat.start(cmd.profile)
        requireThat(new URL(link).origin==='https://auth.openai.com')
        return {link}
      }
      case 'disconnect':{
        const ok=await chat.disconnect()
        if(chat!==own){detach();save(unlinked())}
        else if(!config.macProfile)save(unlinked())
        return {message:ok?'Disconnected.':'Credentials removed here. Check revocation in ChatGPT settings.'}
      }
      case 'models':await chat.discover();return {}
      case 'server':{
        requireThat(server)
        models=[]
        models=await server.discover(signal)
        return {message:models.length?'Server responded. Test a task before using it.':'No compatible models found.'}
      }
      case 'feedback':{
        const item=log.find(x=>x.at===cmd.at&&x.phase==='project'&&!x.failed)
        requireThat(item&&['wrong','helped'].includes(cmd.outcome))
        save({...config,log:log.map(x=>x===item?{...x,feedback:cmd.outcome}:x)})
        return {message:'Feedback recorded on this computer.'}
      }
      case 'custom':{
        requireThat(!unavailable&&cmd.approved===true)
        checkAssignments(cmd.assignments)
        save({...config,ready:true,custom:true,macChat:undefined,localAgent:true,assignments:{...cmd.assignments}})
        return {}
      }
      case 'checkRole':{
        const r=resources().find(x=>x.id===cmd.id)
        const key=macRoles.find(key=>roleTasks[key]===cmd.role)
        requireThat(key&&r&&r.source!=='device'&&eligible(rolePolicy(cmd.role),r,cmd.role))
        const previous=evidence(r,cmd.role,rolePolicy(cmd.role))
        const phase=previous.screen?.grade?.pass&&previous.second&&!previous.second.grade?.pass?'heldout':'onboarding'
        const test=preview(r,cmd.role,phase,probe(cmd.role,phase),view)
        test.preview.roleCheck=key
        return test
      }
      case 'macChatGPT':{
        requireThat(cmd.approved===true&&!unavailable)
        const next=planningPreferences()
        requireThat(next.share!=='categories'||next.categories.includes('planning'),'Planning is disabled in sharing preferences.')
        const auth=chat.status()
        requireThat(auth.state==='authorized'||auth.state==='unavailable'&&auth.profile,'Connect ChatGPT before using your subscription.')
        if(!auth.models.length)await chat.discover()
        signal.throwIfAborted()
        const plans=resources().filter(r=>r.source==='chatgpt')
        const checked=plans.map(r=>evidence(r,'planning',next)).filter(r=>r.usable)
          .sort((a,b)=>b.quality-a.quality||a.screen!.ms-b.screen!.ms)
        const best=checked.find(r=>r.id===routes.planning?.id)??checked[0]
        if(best){
          enableChat(best)
          return {}
        }
        // Never run a qualification request on selection. Show a single
        // fictional check with the same one-use approval as a project brief.
        const candidate=plans.find(r=>r.id===routes.planning?.id)??plans[0]
        requireThat(candidate,'No ChatGPT model is available for this account.')
        return preview(candidate,'planning','onboarding',probe('planning'),view,true)
      }
      case 'select':
      case 'remove':
      case 'undo':{
        const before=routes[cmd.role]
        const id=cmd.op==='select'?cmd.id:cmd.op==='undo'?before?.previous:undefined
        if(cmd.op==='select'){
          const r=resources().find(r=>r.id===id)
          requireThat(r&&evidence(r,cmd.role).usable&&id!==before?.id)
        }
        // Reversal can restore an unavailable preference. It cannot grant access.
        const next=id?{id,previous:cmd.op==='select'?before?.id:undefined,version:(before?.version??0)+1}:undefined
        save({...config,macChat:cmd.role==='planning'?undefined:config.macChat,ready:true,routes:{...routes,[cmd.role]:next}})
        return {}
      }
      case 'sendChat':{
        // A foreground Send is approval of exactly one owner-authored message.
        // Consume the receipt even on rejection. Recheck all normal guards.
        const {id,project,brief}=cmd
        const work=view.current
        requireThat(plan&&cmd.receipt===plan.receipt&&cmd.own===true&&cmd.approved===true&&
          config.macChat&&prefs.share!=='public'&&routes.planning?.id===id&&id===plan.id&&
          project===plan.project&&work?.id===project&&!work.closed&&!work.grounding?.blocked&&
          !work.answer?.held&&work.plan.mode!=='reconsider'&&!work.catchUp.conflicts.length&&
          Date.now()>=plan.issued&&Date.now()<plan.until&&performance.now()<plan.deadline,
          'Check your ChatGPT settings again before sending.')
        const {preview:p}=await run({op:'preview',role:'planning',phase:'project',id,brief},view,signal)
        try{
          requireThat(p&&p.resource.source==='chatgpt'&&p.text===cmd.text&&
            Date.now()>=plan.issued&&Date.now()<plan.until&&performance.now()<plan.deadline)
          const reply=await run({op:'approve',ticket:p.ticket,approved:true,own:true,allowance:true},view,signal)
          signal.throwIfAborted()
          return remember(reply,plan)
        }finally{if(pending===p)discard()}
      }
      case 'preview':{
        const {id,role,phase}=cmd
        // On restart the catalog is empty. Refresh only for an owner-
        // initiated review, then require exactly the saved model/account.
        if(config.macChat&&role==='planning'&&phase==='project'&&routes.planning?.id===id&&
          chat.status().state==='authorized'&&!chat.status().models.length){
          await chat.discover()
          signal.throwIfAborted()
        }
        const resource=resources().find(x=>x.id===id)
        requireThat(resource&&eligible(policy(resource,role),resource,role),'Check your sharing preferences and connection.')
        if(phase==='project'){
          const w=view.current
          requireThat(config.ready&&routes[role]?.id===id&&evidence(resource,role).usable&&w&&!w.closed)
          requireThat(typeof cmd.brief==='string'&&!w.replies.some(x=>x.contribution&&
            cmd.brief!.normalize('NFKC').toLowerCase().includes(x.contribution.normalize('NFKC').toLowerCase())),
            'Write a summary of your own work without anyone else’s reply.')
        }else requireThat(phase==='onboarding'||phase==='heldout'&&evidence(resource,role).screen?.grade?.pass)
        const text=phase==='project'?task(role,cmd.brief):probe(role,phase)
        return preview(resource,role,phase,text,view)
      }
      case 'approve':{
        requireThat(prior&&prior.ticket===cmd.ticket&&cmd.approved===true&&Date.now()>=issued&&performance.now()<deadline&&Date.now()<prior.until,'Review this request again.')
        const {resource:r,role,phase,text}=prior
        if(cmd.rememberPlan!==undefined)requireThat(cmd.rememberPlan===true&&config.macChat&&
          r.source==='chatgpt'&&role==='planning'&&phase==='project'&&!prior.agent&&
          prefs.share!=='public'&&view.current&&!view.current.closed&&prior.project===view.current.id)
        const active=resources().find(x=>x.id===r.id)
        requireThat(!prior.agent||agent===prior)
        const selectedPolicy=prior.agent||prior.roleCheck?rolePolicy(role):prior.enableChat?planningPreferences():policy(r,role)
        requireThat(active&&eligible(selectedPolicy,r,role)&&(r.source==='device'||cmd.allowance===true))
        if(phase==='project')requireThat(cmd.own===true&&(r.source==='device'||prefs.share!=='public'||cmd.publicOnly===true)&&(prior.agent||routes[role]?.id===r.id)&&evidence(r,role,selectedPolicy).usable)
        const planStarted=performance.now(),at=Date.now(),limited=AbortSignal.any([signal,AbortSignal.timeout(prior.until-at)])
        const item:Trial={...r,role,at,phase,ms:0}
        let result:Reply['result']
        try{
          const answer=r.source==='device'?await local(r.model,text,limited):
            r.source==='server'?await server!.generate(r.model,text,limited):
            await chat.generate({model:r.model,text,profile:chat.status().profile!,signal:limited,includedOnly:true})
          limited.throwIfAborted()
          requireThat(Date.now()>=at&&performance.now()<deadline&&Date.now()<prior.until&&resources().some(x=>x.id===r.id)&&typeof answer.text==='string'&&
            answer.text.trim()&&answer.text.length<=8000&&[answer.input,answer.output].every(n=>n===undefined||Number.isSafeInteger(n)&&n>=0))
          item.input=answer.input
          item.output=answer.output
          if(phase!=='project')item.grade=grade(role,answer.text,phase)
          else result={text:answer.text,at,source:r.source}
        }catch{item.failed=true}
        if(prior.agent)signal.throwIfAborted()
        item.ms=Date.now()-at
        save({...config,log:[item,...log].slice(0,100)})
        if(cmd.rememberPlan&&result){
          const lifetime=15*60000
          return remember({result},{id:r.id,project:view.current!.id,issued:at,
            until:Math.min(at+lifetime,view.expires??Infinity),deadline:planStarted+lifetime})
        }
        if(prior.enableChat&&item.grade?.pass&&evidence(r,role,planningPreferences()).usable){
          enableChat(r)
          return {message:'ChatGPT subscription is ready.'}
        }
        if(prior.enableChat&&!item.failed)return {message:'ChatGPT did not pass the required checks. Your previous choice is unchanged.'}
        return {result,message:item.failed?'No usable reply. Check access and allowance, retry or continue manually. No other service was tried.':
          item.grade?.pass?'Passed one fictional example. Review every suggestion.':item.grade?'This example failed. Keep this task manual or test another option.':undefined}
      }
      default:requireThat(false)
    }
  }
  return {status,run,agentRequest,reset,discard,close(){discard();detach();own.close()}}
}
export type Assistance=ReturnType<ReturnType<typeof assistant>['status']>
export type AgentRequest=ReturnType<typeof assistant>['agentRequest']
