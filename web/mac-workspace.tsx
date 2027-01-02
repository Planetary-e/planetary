import {computer,windows} from './desktop.ts'
import {stepCommand,stepDraft} from '../src/eight/project-plan.ts'
import {candidateReport} from '../src/tools/skill-query.ts'
import {useRepeat,localChoice} from './mac-repeat.tsx'
import {ToolLibrary} from './mac-library.tsx'
import {followIntent,type FollowOpen} from './mac-follow.tsx'
import {ProjectActions,type ToolEntry,type TableOpen,type Wording} from './mac-actions.tsx'
import {useVoice} from './mac-voice.tsx'
import {usePhotos} from './mac-media.tsx'
import {useMacChat} from './mac-chat.tsx'
import {ModelChoices} from './mac-models.tsx'
import {hybrid,conversationText} from '../src/eight/mac-roles.ts'
import {useNodeAgent,AgentThread,type NodeSession} from './mac-agent.tsx'
import {useEffect,useRef,useState} from 'react'
import type {Assistance,AssistAction,ChatSend,Reply} from '../src/eight/assistant.ts'
import {PublicBrief} from './public-brief.tsx'
import {resumeOrder,type ObjectiveAction} from '../src/objective/contract.ts'
import {Conversation,onHold} from './mac-conversation.tsx'
import type {ObjectiveProps} from './objective.tsx'
import {prompts} from './personal.tsx'
import {SymbolIcon as Icon} from './mac-art.tsx'
import {MacPanel,Status,type Panel} from './mac-panels.tsx'
import './mac.css'

function ReplyChoice({label,children}:{label:string,children:React.ReactNode}){
  const [expanded,show]=useState(false)
  const picker=useRef<HTMLDivElement>(null)
  const toggle=useRef<HTMLButtonElement>(null)
  useEffect(()=>{
    if(!expanded)return
    function outside(e:Event){if(!picker.current?.contains(e.target as Node))show(false)}
    document.addEventListener('pointerdown',outside)
    document.addEventListener('focusin',outside)
    return ()=>{
      document.removeEventListener('pointerdown',outside)
      document.removeEventListener('focusin',outside)
    }
  },[expanded])
  return <div ref={picker} className="reply-choice" onKeyDown={e=>{
    if(e.key==='Escape'){e.stopPropagation();show(false);toggle.current?.focus()}
  }}>
    <button ref={toggle} aria-label="Choose AI" aria-expanded={expanded} onClick={()=>show(!expanded)}>
      {label}<Icon name="down"/>
    </button>
    {expanded&&<div role="group" aria-label="Use for replies" className="provider-choice"
      onClick={e=>{if((e.target as Element).closest('button'))show(false)}}>{children}</div>}
  </div>
}

type Props=Omit<ObjectiveProps,'send'>&{
  simulator?:{codes?:{phone:string,mac:string},until:number,grant?:string,agentReady?:true,send:(action:import('../src/objective/connections.ts').ConnectionAction)=>void}
  node?:NodeSession,info?:Assistance,reply?:Reply,connected:boolean,clearTemporary:()=>void,
  send:(action?:ObjectiveAction|AssistAction)=>Promise<boolean|undefined>
}
type Page='tools'|'createTool'|'today'|'new'|'project'
const portrait=new URL('./ines.svg',import.meta.url).href
// Reserve bare numeric tables for local use even if the last tool
// expired or the view is refreshing. Only a separate question uses chat.
const numericTable=(s:string)=>/^[a-zA-Z]\w*(?: *, *[a-zA-Z]\w*)+ *\r?\n[\d+.-]/.test(s.trim())
const oneLine=(s:string)=>s.trim().replace(/\s*\n\s*/g,' ')

function ProjectIcon({closed}:{closed:boolean}){
  return <span className="project-icon"><Icon name={closed?'check':'file'}/></span>
}

export function MacWorkspace(props:Props){
  const {view,send,busy,info,connected,clearTemporary,node,simulator}=props
  const {current:w,goals}=view
  const [page,go]=useState<Page>(node&&w&&(!node.daily||simulator?.codes)?'project':'today')
  const [entry,showTool]=useState<ToolEntry>()
  const [panel,setPanel]=useState<Panel>()
  const [collapsed,collapse]=useState(false)
  const [menu,toggle]=useState(false)
  const [stepStatus,showStepStatus]=useState('')
  const [chosenStep,chooseStep]=useState<{project:string,text:string}>()
  const [query,search]=useState('')
  const [drafts,setDrafts]=useState<Record<string,string>>({})
  const [handoff,handingOff]=useState(false)
  const [choice,choose]=useState('')
  const [extras,more]=useState(false)
  const [wording,showWording]=useState<Wording>()
  const table=useRef<TableOpen>(null)
  const [pasteWarning,showWarning]=useState(false)
  const follow=useRef<FollowOpen>(null)
  const field=useRef<HTMLTextAreaElement>(null)
  const first=!goals.length
  const local=useNodeAgent(node)
  const work=page==='project'&&w?local.thread?{...w,thread:local.thread}:w:undefined
  const welcome=first&&page==='today'
  const today=!first&&page==='today'
  // Number only identical objectives in creation order. Keep the actual
  // objective and every provider request unchanged.
  const counts=new Map<string,number>()
  const projects=goals.map(g=>{
    const ordinal=(counts.get(g.goal)??0)+1
    counts.set(g.goal,ordinal)
    return {...g,ordinal}
  }).reverse()
  const labels=new Map(projects.map(g=>[g.id,(counts.get(g.goal)??0)>1?'#'+g.ordinal+' · '+g.goal:g.goal]))
  const label=(g:{id:string,goal:string})=>labels.get(g.id)??g.goal
  const actions=[...view.otherProjects,...(w&&!w.closed?[{id:w.id,reason:w.reason}]:[])]
    .sort((a,b)=>resumeOrder.indexOf(a.reason)-resumeOrder.indexOf(b.reason))
  const pending=actions.filter(a=>a.reason!=='tasks'&&a.reason!=='criterion')
  const steps=projects.flatMap(p=>(p.steps??[]).filter(s=>!s.done).map(s=>({project:p,text:s.text})))
  const selectedSteps=goals.find(p=>p.id===w?.id)?.steps
  const updates=view.notes.filter(n=>n.project&&n.at&&n.state!=='outdated')
    .sort((a,b)=>b.at!-a.at!).slice(0,4)
  const roles=connected||!work||onHold(work)?[]:info?.roles.filter(r=>r.current?.usable&&r.selected)??[]
  // No cross-role fallback. Only suggest planning for an open objective.
  const available=!!node&&!!info?.device.local.includes('gemma')&&!connected&&!info.unavailable
  const [linking,link]=useState(false)
  const cloud=!!node&&!!info?.config.macChat
  const custom=!!node&&!!info?.config.custom
  const assigned=custom?info?.config.assignments:undefined
  const mixed=assigned&&hybrid(assigned)
  const planning=info?.roles.find(r=>r.role==='planning')
  const usingPlan=cloud&&!connected&&info?.auth.state==='authorized'&&!!planning?.selected&&
    (!info.auth.models.length||planning.current?.source==='chatgpt'&&planning.current.usable)
  // The agent endpoint updates the continuing conversation choice without
  // reloading the desktop. The Mac rechecks the route on every grant.
  const phoneReady=simulator?.agentReady||!!(simulator?.codes&&usingPlan&&local.agentModel&&
    local.agentModel===planning?.selected?.id&&!local.running&&!local.error)
  const useLocal=!cloud&&!connected&&!!node?.enabled&&(!work||!onHold(work)&&!work.answer?.held)
  const [submitted,setSubmitted]=useState<{goal:string,chat?:{id:string,mode:ChatSend['mode'],images?:string[]}}>()
  const job=work&&work.id===local.job?.project?local.job:undefined
  const refreshed=useRef<string>(undefined)
  useEffect(()=>{
    if(local.job?.outcome?.work?.planSaved&&local.job.ms!==undefined&&!busy&&refreshed.current!==local.job.id){
      refreshed.current=local.job.id
      void send()
    }
  },[local.job?.id,local.job?.ms,busy])
  const ask=node?usingPlan?planning:undefined:roles.find(r=>r.role===(choice||'planning'))
  const key=work?.id??(page==='createTool'?'createTool':'home')
  const text=drafts[key]??''
  const edit=(value:string)=>setDrafts(d=>({...d,[key]:value}))
  const media=usePhotos(node&&!node.daily&&!simulator&&!connected&&page!=='createTool'?
    JSON.stringify([key,usingPlan?planning?.selected?.id:'offline']):'',usingPlan,
    busy||local.running||!!submitted,text,edit,work?1200:600)
  const visual=!!media.items.length
  const prompt=text.trim()|| (visual?'Describe the attached images and highlight important details.':'')
  const direct=useMacChat({id:usingPlan?planning?.selected?.id:undefined,project:work?.id,
    name:planning?.current?.name??info?.config.log.find(x=>x.id===planning?.selected?.id)?.name,
    ask:local.ask,model:local.agentModel??info?.config.agentModel,thread:work?.thread,publicOnly:info?.config.prefs.share==='public',
    text:prompt,reply:panel||simulator?undefined:props.reply,send,busy:busy||local.running||!!local.error,
    confirm:mode=>void submit(mode),cancel:()=>{clearTemporary();field.current?.focus()},settings:()=>open('access')})
  // Create the project only after the owner has chosen to send. Bind the
  // first turn to that choice. Never retry a write on a changed route.
  useEffect(()=>{
    if(!submitted||busy)return
    setSubmitted(undefined)
    if(work?.goal!==submitted.goal)return
    const {goal,chat}=submitted
    async function start(){
      const accepted=!document.hidden&&(chat?
        usingPlan&&chat.id===planning?.selected?.id&&await direct.submit(goal,chat.mode,chat.images):
        useLocal&&await local.ask(key,goal))
      if(!accepted)setDrafts(d=>({...d,[key]:d[key]||goal}))
    }
    void start()
  },[submitted,busy,work?.id])
  useEffect(()=>{
    if(props.reply?.conversationReady&&!busy){
      setPanel(undefined)
      clearTemporary()
    }
  },[props.reply?.conversationReady,busy])
  useEffect(()=>{
    if(!panel&&!menu&&node&&document.activeElement===document.body)field.current?.focus()
  },[key,page,panel,usingPlan,busy])
  const chatting=!!job&&local.canTalk&&(!job.subscription||usingPlan&&direct.ready)
  function foreground(value:string):ChatSend{
    const id=planning!.selected!.id
    return {project:work!.id,id,mode:'continue',brief:value,text:conversationText(value,id,work!.thread??[]).text,own:true,approved:true}
  }
  const change=prompt||(job?.aside?.redirect?job.aside.message:'')
  const amendment=!node?.daily&&!simulator&&chatting&&job.subscription&&change&&!visual&&!busy&&
    job.message+' — Updated instructions: '+change.replace(/\s+/gu,' ').trim()
  async function redirect(){
    if(!amendment||amendment.length>1200||document.hidden)return
    if(await local.redirect(foreground(amendment)))setDrafts(d=>d[key]===text?{...d,[key]:''}:d)
  }
  const stop=job&&job.ms===undefined&&!job.waiting?
    <button className="stop" type="button" onClick={local.dismiss} title="Stop work on this project">Stop</button>:null
  const [normal,setNormal]=useState<{project:string,text:string}>()
  useEffect(()=>setNormal(undefined),[key,text])
  const bypass=visual||normal?.project===key&&normal.text===text
  const intent=node&&work&&!connected&&!work.closed&&!bypass?followIntent(text,wording?.project===work.id?wording.frames:[]):undefined
  const repeat=useRepeat(node,key)
  const shortcut=work&&node&&!connected&&!work.closed&&!onHold(work)&&!intent&&!bypass&&!simulator&&!direct.reviewing&&!local.running?
    localChoice(repeat.choices,key,text):undefined
  const suggested=!shortcut&&!intent&&!bypass&&!connected&&!simulator&&work&&!work.closed&&!onHold(work)&&
    !direct.reviewing&&!local.running&&repeat.choices?.project===key?candidateReport(repeat.choices.software,text,Date.now()):undefined
  const privateTable=node&&work&&!connected&&!work.closed&&numericTable(text)
  // Never reinterpret a failed or ambiguous spreadsheet match as a chat send.
  const heldRange=(work||visual)&&node&&!connected&&!simulator&&(!bypass||visual)&&!shortcut&&!privateTable&&text.includes('\t')&&text.includes('\n')
  const offlineUpdate=node?.daily&&work&&!custom&&!cloud&&!useLocal&&!ask&&!intent&&!privateTable
  const saveUpdate=offlineUpdate&&!text.trim().endsWith('?')
  const stepIntent=!visual&&node&&work&&!simulator&&!connected&&!work.closed&&!local.running&&!onHold(work)?stepCommand(oneLine(text)):undefined
  const action=visual&&usingPlan&&direct.ready?'Send images to ChatGPT':stepIntent?`Manage plan on this ${computer}`:shortcut?`Run on this ${computer}`:saveUpdate?'Save update':offlineUpdate?'Search this project':privateTable?`Run table on this ${computer}`:intent?`Review follow-ups on this ${computer}`:usingPlan?direct.ready?'Send to ChatGPT':'Review sharing':chatting?'Ask about progress':useLocal?custom?'Ask with Custom':`Ask Gemma on this ${computer}`:!work?'Start project':ask?'Review request':'Continue'
  const placeholder=visual?'Ask about these images…':offlineUpdate?'Add a short update or ask about project records…':chatting?job.subscription?'Ask a question or update the task…':'Ask about progress or a term…':!work||useLocal||usingPlan?'Message Planetary…':ask?'What would you like help with?':'Ask about your records or add a next step…'

  async function chatGPT(){
    if(!info||local.running||busy||connected)return
    if(info.auth.state!=='authorized'&&!(info.auth.state==='unavailable'&&info.auth.profile)){
      link(true)
      open('access')
      return
    }
    await send({kind:'assist',request:{op:'macChatGPT',approved:true}})
  }
  useEffect(()=>{
    if(!linking||busy||info?.auth.state!=='authorized')return
    link(false)
    setPanel(undefined)
    void chatGPT()
  },[linking,busy,info?.auth.state])
  useEffect(()=>{
    if(props.reply?.preview?.enableChat)setPanel('access')
  },[props.reply?.preview?.ticket])
  function open(p:Panel){
    if(props.reply?.result&&p!=='review')clearTemporary()
    toggle(false)
    more(false)
    setPanel(p)
  }
  function close(){
    link(false)
    if(props.reply?.preview)void send({kind:'assist',request:{op:'status'}})
    else clearTemporary()
    setPanel(undefined)
  }
  function navigate(to:Page){
    showStepStatus('')
    chooseStep(undefined)
    showTool(undefined)
    if(props.reply?.result)clearTemporary()
    toggle(false)
    more(false)
    setPanel(undefined)
    choose('')
    search('')
    link(false)
    go(to)
  }
  async function launch(tool:ToolEntry){
    if(w?.id===tool.project||await send({kind:'open',id:tool.project}))showTool(tool)
  }
  function createTool(){
    navigate('createTool')
    setDrafts(d=>({...d,createTool:d.createTool||'Build a reusable tool that '}))
    requestAnimationFrame(()=>field.current?.focus())
  }
  async function select(id:string,step?:string){
    if(w?.id===id||await send({kind:'open',id})){
      navigate('project')
      if(step)chooseStep({project:id,text:step})
    }
  }
  useEffect(()=>{
    // Show an approved reply in this project, never the settings screen.
    if(props.reply?.result){
      setPanel(undefined)
      if(usingPlan&&!busy)field.current?.focus()
    }
  },[props.reply?.result?.at,busy])
  useEffect(()=>{
    if(first){setDrafts({});navigate('today')}
  },[first])
  useEffect(()=>{
    if(panel==='context')navigate('project')
    search('')
    choose('')
  },[w?.id])
  function rail(){
    if(matchMedia('(max-width:850px)').matches)toggle(open=>!open)
    else collapse(hidden=>!hidden)
  }
  useEffect(()=>{
    const narrow=matchMedia('(max-width:850px)')
    const resetDrawer=()=>toggle(false)
    narrow.addEventListener('change',resetDrawer)
    return ()=>narrow.removeEventListener('change',resetDrawer)
  },[])
  useEffect(()=>{
    const shortcuts=(event:Event)=>{
      if(busy||panel)return
      switch((event as CustomEvent).detail){
        case 'new':navigate('new');requestAnimationFrame(()=>field.current?.focus());break
        case 'today':navigate('today');break
        case 'sidebar':rail();break
        case 'search':open('search');break
        case 'settings':open('settings');break
      }
    }
    const keys=(event:KeyboardEvent)=>{
      if(busy||panel)return
      if(event.key==='Escape')toggle(false)
      if(windows&&event.ctrlKey&&!event.altKey&&!event.shiftKey){
        const action=({'n':'new',',':'settings','t':'today'} as Record<string,string>)[event.key.toLowerCase()]
        if(action){
          event.preventDefault()
          window.dispatchEvent(new CustomEvent('planetary-menu',{detail:action}))
        }
      }
      if(windows&&event.ctrlKey&&event.shiftKey&&event.key.toLowerCase()==='s'){
        event.preventDefault()
        rail()
      }
      if((event.metaKey||event.ctrlKey)&&event.key.toLowerCase()==='k'){
        event.preventDefault()
        open('search')
      }
    }
    window.addEventListener('keydown',keys)
    window.addEventListener('planetary-menu',shortcuts)
    return ()=>{
      window.removeEventListener('keydown',keys)
      window.removeEventListener('planetary-menu',shortcuts)
    }
  },[busy,panel,props.reply])
  async function request(brief:string){
    if(!ask?.selected||busy)return
    if(await send({kind:'assist',request:{op:'preview',role:ask.role,id:ask.selected.id,phase:'project',brief}})){
      search('')
      open('review')
      if(text.trim()===brief)edit('')
    }
  }
  async function act(command:ObjectiveAction){
    if(await send(command)){
      search('')
      if(command.kind==='new'){edit('');navigate('project')}
    }
  }
  function resume(value:string){
    search('')
    edit(value)
    field.current?.focus()
  }
  async function keep(kind:'step'|'decision'){
    const value=oneLine(text)
    if(!node?.daily||!work||onHold(work)||work.closed||!value||value.length>200||local.running||busy)return
    if(await send(kind==='step'?{kind:'addTask',text:value}:
      {kind:'record',attached:true,text:value,topic:'decision',category:'observation',source:'My decision',days:365,replace:'',approved:true})){
      search('')
      setDrafts(d=>d[key]===text?{...d,[key]:''}:d)
    }
  }
  async function submit(mode:ChatSend['mode']='continue'){
    const value=oneLine(prompt)
    if(media.busy||visual&&(!usingPlan||local.running||privateTable)||!value||busy||submitted||document.hidden||page==='createTool'&&value==='Build a reusable tool that')return
    if(repeat.pending||heldRange)return
    showStepStatus('')
    chooseStep(undefined)
    if(stepIntent&&work){
      if(stepIntent.kind==='list'||stepIntent.kind==='drafts'){edit('');open(stepIntent.kind==='list'?'plan':'drafts');return}
      const expected=stepIntent.index==='next'?selectedSteps?.find(t=>!t.done)?.text:selectedSteps?.[stepIntent.index]?.text
      if(!expected){open('plan');return}
      if(stepIntent.kind==='work'){
        resume(stepDraft(expected))
        return
      }
      if(await send({kind:'editStep',project:work.id,message:value,expected})){
        edit('')
        showStepStatus(stepIntent.kind==='rename'?'Task renamed':stepIntent.done?'Task completed':'Task reopened')
      }
      return
    }
    if(shortcut){
      await repeat.run(shortcut,text,()=>setDrafts(d=>d[key]===text?{...d,[key]:''}:d))
      return
    }
    if(privateTable){
      table.current?.(text,()=>setDrafts(d=>d[key]===text?{...d,[key]:''}:d))
      return
    }
    if(intent){
      follow.current?.(intent,()=>setDrafts(d=>d[key]===text?{...d,[key]:''}:d))
      return
    }
    if(chatting){
      const accepted=await local.talk(value,job.subscription?foreground(value):undefined)
      if(accepted)setDrafts(d=>d[key]===text?{...d,[key]:''}:d)
      return accepted
    }
    if(local.running||local.error)return
    more(false)
    if(custom&&!node?.enabled&&!connected){open('custom');return}
    if(cloud&&!usingPlan&&!connected){await chatGPT();return}
    if(usingPlan&&mode==='continue'&&!direct.ready){direct.request();return}
    if(useLocal||usingPlan){
      search('')
      clearTemporary()
      if(!work){
        if(await send({kind:'new',goal:value,criterion:''})){
          edit('')
          navigate('project')
          setSubmitted({goal:value,chat:usingPlan?{id:planning!.selected!.id,mode,images:media.items}:undefined})
          return true
        }
      }else{
        const accepted=usingPlan?await direct.submit(value,mode,media.items):await local.ask(work.id,value)
        if(accepted){
          media.clear()
          setDrafts(d=>d[key]===text?{...d,[key]:''}:d)
          if(document.activeElement===document.body)field.current?.focus()
        }
        return accepted
      }
      return
    }
    if(!work)return act({kind:'new',goal:value,criterion:''})
    if(ask)return request(text.trim())
    if(saveUpdate){
      if(value.length>200){
        if(await send({kind:'saveDocument',project:work.id,name:'Update '+new Date().toISOString().replace(/[:.]/g,'-')+'.md',text})){
          edit('')
          open('context')
        }
        return
      }
      if(await send({kind:'record',attached:true,text:value,topic:'project update',category:'observation',
        source:'Project conversation',days:30,replace:'',approved:true})){
        search('')
        edit('')
      }
      return
    }
    if(props.reply?.result)clearTemporary()
    search(value)
    edit('')
  }
  const voice=useVoice({
    enabled:!!node&&!node.daily&&!simulator&&!connected&&!visual&&!panel&&!menu&&!direct.reviewing&&!media.busy&&
      page!=='tools'&&page!=='createTool'&&(!work||!work.closed&&!onHold(work)&&!work.answer?.held),
    scope:key+'/'+page,goal:work?.goal,creating:submitted?.goal,
    route:JSON.stringify([cloud,custom,usingPlan,planning?.selected?.id,direct.ready,useLocal]),
    provider:usingPlan&&direct.ready?'ChatGPT':useLocal&&!custom?'Local AI':'',
    text,limit:work?1200:600,edit,submit,busy:!!(busy||submitted||local.running&&!chatting||local.error),chatting:chatting&&!!job.subscription,
    review:!!(stepIntent||intent||shortcut||privateTable||heldRange||chatting&&!job.subscription||repeat.pending||suggested),
    job,error:local.error
  })
  const composer=<div className={'compose'+(media.drag?' photo-drag':'')}
    onDragOver={e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();media.hover(true)}}}
    onDragLeave={()=>media.hover(false)}
    onDrop={e=>{
      if(!e.dataTransfer.types.includes('Files'))return
      e.preventDefault();media.hover(false)
      void media.add(Array.from(e.dataTransfer.files))
    }}>
    {voice.bar}
    {media.tray}
    {visual&&privateTable&&<small>Remove the images to use this private table.</small>}
    {repeat.result}
    <textarea ref={field} rows={1} aria-label={work?'Project message':'Start a new project'} placeholder={placeholder}
      value={voice.recording?voice.caption:text} onFocus={useLocal?local.prepare:undefined} onChange={e=>{showWarning(false);edit(e.target.value)}}
      readOnly={media.busy||voice.recording}
      onPaste={e=>{
        if(e.clipboardData.files.length){
          e.preventDefault()
          void media.add(Array.from(e.clipboardData.files))
          return
        }
        const area=e.currentTarget
        const value=e.clipboardData.getData('text/plain').replace(/\r\n/g,'\n')
        if(value.length+text.length-(area.selectionEnd-area.selectionStart)>area.maxLength){
          e.preventDefault()
          showWarning(true)
        }
      }} autoComplete="off" spellCheck={false}
      maxLength={chatting&&!job.subscription?400:work?1200:600} onKeyDown={e=>{
        if(voice.recording)return
        if(e.key==='Enter'&&!e.nativeEvent.isComposing&&!e.shiftKey){e.preventDefault();if(!e.repeat)void submit()}
      }}/>
    <div className="row">
      <button className="icon" aria-label="Add context" title="Add context" onClick={()=>open(work?'context':'memory')}><Icon name="plus"/></button>
      {media.button}
      {simulator?.codes&&!connected&&!usingPlan&&<button disabled={busy||info?.auth.state!=='authorized'} onClick={chatGPT}>Use this {computer}’s ChatGPT plan</button>}
      {node&&!connected&&!simulator&&<ReplyChoice label={cloud?'ChatGPT':custom?'Custom':useLocal?'Local AI':'AI is off.'}>
        <button aria-pressed={useLocal&&!custom} disabled={local.running||!available}
          title={info?.device.os==='win32'?available?'Keep messages on this PC':'Choose Set up local AI from the Planetary tray icon':available?`Keep messages on this ${computer}`:`Gemma is unavailable on this ${computer}`}
          onClick={()=>!(useLocal&&!custom)&&send({kind:'assist',request:{op:'nodeAgent',enabled:true}})}>Local AI</button>
        <button aria-pressed={cloud} disabled={local.running||info?.unavailable}
          title="Use your ChatGPT subscription"
          onClick={()=>!usingPlan&&chatGPT()}>ChatGPT</button>
        <button aria-pressed={custom} disabled={local.running} title="Choose a model for each role" onClick={()=>open('custom')}>Custom</button>
      </ReplyChoice>}
      {!node&&roles.length>0&&<button className="quiet" aria-expanded={extras} onClick={()=>more(!extras)}>{ask?.label??'My records'}</button>}
      {usingPlan&&!shortcut&&!heldRange&&!privateTable&&!intent?direct.details:
        <button className="privacy" title="Assistance & privacy" aria-label="Assistance & privacy" onClick={()=>open('access')}>
          <Icon name="lock"/>{!node&&<span>{ask?'Review before sharing':`Private on this ${computer}`}</span>}
        </button>}
      <div className="end send-actions">
        {amendment&&amendment.length<=1200&&!voice.recording&&!intent&&!privateTable&&!stepIntent&&
          <button type="button" className="quiet" title="Stop the original run and restart it with these instructions" onClick={()=>void redirect()}>{prompt?'Update task':'Apply change'}</button>}
        {voice.button}
        {stop}
        {!voice.recording&&(!stop||chatting||intent)&&<button className="send" aria-label={action} title={action} disabled={media.busy||visual&&(!usingPlan||!!privateTable)||!!heldRange||repeat.pending||!!local.error&&!intent&&!shortcut&&!privateTable||!prompt||!intent&&(direct.reviewing||local.running&&!chatting)} onClick={()=>void submit()}><Icon name="up"/></button>}
      </div>
    </div>
    {!node&&extras&&roles.length>0&&<div className="btns">
      <button className="quiet" onClick={()=>{choose('records');more(false)}}>My records</button>
      {roles.map(r=><button key={r.role} className="quiet" onClick={()=>{choose(r.role);more(false)}}>{r.label}</button>)}
    </div>}
    {node?.daily&&page==='createTool'&&!usingPlan&&!useLocal&&<small>Choose an available AI option to build a new tool. With AI off, Return saves the idea as a project. Saved tools can still run.</small>}
    {node?.daily&&work&&!busy&&!local.running&&!direct.reviewing&&!intent&&!privateTable&&oneLine(text).length>0&&oneLine(text).length<=200&&
      <div className="local-keep" role="group" aria-label={`Save on this ${computer} without sending`}>
        <small>Keep on this {computer}</small>
        <button className="quiet" type="button" disabled={work.tasks.some(t=>t.text===oneLine(text))||(selectedSteps?.length??0)>=12}
          onClick={()=>keep('step')}>Add next step</button>
        <button className="quiet" type="button" onClick={()=>keep('decision')}>Save decision · 1 year</button>
      </div>}
    {suggested&&<small><button type="button" className="quiet" disabled={repeat.pending} onClick={()=>{
      const phrase=suggested.questions![0]
      const choice=localChoice(repeat.choices,key,phrase)
      if(choice?.tool.id===suggested.id)void repeat.run(choice,phrase,()=>{})
    }}>Read {suggested.program.name} on this {computer}</button></small>}
    {offlineUpdate&&!shortcut&&<small>{saveUpdate?oneLine(text).length>200?'Return saves this as a project document.':'Return saves a project note for 30 days. End with ? to search.':
      'Return searches your records.'}</small>}
    {local.error&&<small role="alert">{local.error} <button type="button" className="quiet"
      onClick={async()=>{if(await send())local.reset()}}>Refresh conversation</button></small>}
    {pasteWarning&&<small role="alert">That paste would be cut off. Nothing was pasted. Use a smaller sample or run an approved tool in Actions.</small>}
    {heldRange?<small>No single active tool matches this range. Check the columns or open Tools &amp; apps. Nothing was sent.
      {(usingPlan||useLocal)&&<button className="quiet" onClick={()=>setNormal({project:key,text})}>{usingPlan?'Use ChatGPT instead':'Use chat instead'}</button>}
    </small>:shortcut?<small>On this {computer} · {shortcut.tool.program.name}
      <button className="quiet" onClick={()=>setNormal({project:key,text})}>{usingPlan?'Use ChatGPT instead':'Skip tool'}</button>
    </small>:privateTable?<small>Only on this {computer} · Use the approved project tool</small>:intent?.kind==='read'&&(intent.reviewOnly||intent.tested)?<small>
      {intent.tested?`Tested shortcut · Private on this ${computer}.`:'Private preview only · Check the details yourself.'}
      {(usingPlan||useLocal)&&!local.running&&<button className="quiet" onClick={()=>setNormal({project:key,text})}>
        {usingPlan?'Use ChatGPT instead':'Use chat instead'}</button>}
    </small>:stepIntent?<small>Project plan · On this {computer}</small>:intent?<small>Follow-ups · Private on this {computer}. No AI or messages to others.</small>:usingPlan?<>{direct.footer}{chatting&&<small>Send to ask a question. Update task restarts the work with your changes.</small>}</>:chatting?<small>Quick replies leave the current task unchanged. Stop to change the request.</small>:
      node&&!connected&&(cloud?<small>ChatGPT paused. Select it to reconnect.</small>:
        custom&&assigned&&!node.enabled?<small>Custom paused. Check your choices.</small>:
        custom&&mixed?<small>You’ll review each request before it leaves this {computer}.</small>:null)}
    {!node&&ask&&<small>Only this message goes to {ask.current?.name} after approval.</small>}
  </div>
  const brand=<button className="brand" onClick={()=>navigate('today')}>Planetary</button>
  const now=new Date()
  const greeting=now.getHours()<12?'morning':now.getHours()<18?'afternoon':'evening'
  const heading=page==='createTool'?'What should your tool do?':today?'Good '+greeting+(node?'':', Inés'):'What are we working on?'
  return <>
    <div className="mac-ui">
      {!panel&&<Status {...props}/>}
      <fieldset disabled={busy} className="interaction">
        <div id="shell" className={menu?'menu':collapsed?'closed':''}
          data-unfinished={node?.daily&&(busy||local.running||handoff||Object.entries(drafts).some(([name,value])=>
            value.trim()&&!(name==='createTool'&&value.trim()==='Build a reusable tool that')))?'yes':undefined}>
          <div id="shield" onClick={rail}/>
          <aside id="rail">
            <div className="top">{brand}<button className="icon end" aria-label="Hide sidebar" title={windows?'Hide sidebar (Ctrl+Shift+S)':'Hide sidebar (⌃⌘S)'} onClick={rail}><Icon name="rail"/></button></div>
            <nav aria-label="Workspace">
              <button className="create" onClick={()=>{navigate('new');requestAnimationFrame(()=>field.current?.focus())}}><Icon name="note"/>New project</button>
              <button onClick={()=>open('search')}><Icon name="search"/>Search <kbd className="end">{windows?'Ctrl K':'⌘ K'}</kbd></button>
              <button className={page==='today'?'active':''} onClick={()=>navigate('today')}><Icon name="home"/>Today
                {!!(pending.length+steps.length)&&<span className="count end">{pending.length+steps.length}</span>}</button>
              {node&&!connected&&!simulator&&<button className={page==='tools'?'active':''} onClick={()=>navigate('tools')}><Icon name="apps"/>Tools &amp; apps</button>}
              <button onClick={()=>open('people')}><Icon name="people"/>People</button>
              {node?.daily&&!simulator&&<button onClick={()=>open('backup')}><Icon name="lock"/>Backup & recovery</button>}
              <button onClick={()=>open('memory')}><Icon name="book"/>Memory</button>
              <div className="navhead">Projects</div>
              {first&&<span className="no-projects">Your projects will appear here.</span>}
              {projects.map(g=><button key={g.id} title={label(g)} onClick={()=>select(g.id)}
                aria-current={g.id===work?.id?'page':undefined} className={'project'+(g.id===work?.id?' active':'')}>
                <ProjectIcon closed={!!g.closed}/><span className="ell">{g.closed?'Closed · ':''}{label(g)}</span>
                {pending.some(p=>p.id===g.id)&&g.id!==work?.id&&<span className="dot"/>}
              </button>)}
            </nav>
            <button className="user" aria-label="Settings" onClick={()=>open('settings')}>
              {node?<><Icon name="gear"/><span className="grow"><strong>Settings</strong>{node.daily&&<small>Public workspace</small>}</span></>:<><img alt="" className="avatar" src={portrait}/><span className="grow"><strong>Inés Vidal</strong><small>Fictional workspace</small></span></>}{node?<span className="online" title={`Running on this ${computer}`} aria-label={`Running on this ${computer}`} role="img"/>:<Icon name="sliders"/>}
            </button>
          </aside>
          <main id="main" inert={menu}>
            <button className="icon" id="railOpen" aria-label="Show sidebar" title={windows?'Show sidebar (Ctrl+Shift+S)':'Show sidebar (⌃⌘S)'} aria-controls="rail" onClick={rail}><Icon name="rail"/></button>
            <div id="mobile"><button className="icon" aria-label="Show sidebar" title={windows?'Show sidebar (Ctrl+Shift+S)':'Show sidebar (⌃⌘S)'} aria-controls="rail" onClick={rail}><Icon name="menu"/></button>
              {brand}<button className="icon" aria-label="Settings" onClick={()=>open('settings')}><Icon name="gear"/></button></div>
            {simulator&&w?<section className="session phone-trial" aria-label="iPhone control">
              <div className="grow">
                <strong>{connected?'iPhone controls “'+w.goal+'”':'Connect your iPhone'} · ends at {new Date(simulator.until).toLocaleTimeString()}</strong>
                <div>{simulator.codes?<div>
                  <div className="pair-codes">
                    <span>iPhone <code>{simulator.codes.phone}</code></span>
                    <span>Mac <code>{simulator.codes.mac}</code></span>
                  </div>
                  {connected?'Check the Mac code on your iPhone and open the project. Editing here ends control.':
                    phoneReady?'Check the iPhone code here before allowing control. Only use fictional messages on trusted Wi-Fi.':
                    'Choose ChatGPT and send a fictional message here with continuing conversation enabled. Finish that reply first.'}
                </div>:connected?'Open Mac project on the simulator. Editing here ends control.':
                  work&&!work.closed?'Allow the simulator to edit this goal’s outcome and steps, add updates and test a disposable public source copy.':
                  'Choose an open project in the sidebar. Use fictional information only.'}</div>
                {connected&&!!selectedSteps?.length&&<div role="status">{selectedSteps.filter(s=>s.done).length} of {selectedSteps.length} {selectedSteps.length===1?'step':'steps'} complete</div>}
              </div>
              {!connected&&!phoneReady&&info?.config.macChat&&info.config.agentModel&&info.auth.state==='authorized'&&
                <div>
                  <p>Check that your approved model is available. This sends no project text.</p>
                  <button disabled={busy} onClick={()=>send({kind:'assist',request:{op:'models'}})}>Check ChatGPT on this {computer}</button>
                </div>}
              {!connected&&work&&!work.closed&&phoneReady&&<div>
                <p>{simulator.codes?'The phone can see the goal, request replies and stop work. ChatGPT receives messages and eligible recent conversation. Uses your included allowance. Confirm app credits are off and the app limit is below 100%.':'Simulator test with scripted replies. The agent can read this project’s eligible conversation and answer requests. No ChatGPT usage.'}</p>
                <button onClick={()=>simulator.send({kind:'connect',project:w.id,approved:true,via:'macAgent',chatGPT:true})}>Allow Mac agent with ChatGPT</button>
              </div>}
              {connected&&simulator.grant?<button className="light" onClick={()=>simulator.send({kind:'disconnect',project:w.id,grant:simulator.grant!})}>End control</button>:
                !simulator.codes&&work&&!work.closed&&<button onClick={()=>simulator.send({kind:'connect',project:w.id,approved:true,via:'simulator'})}>Allow iPhone control</button>}
            </section>:connected&&<button className="session" onClick={()=>open('people')}>Active collaboration · Review or end session <Icon name="right"/></button>}
            {page==='tools'&&node&&!connected?<><ToolLibrary key={node.revision} node={node} goals={goals} create={createTool} open={launch} opened={entry?.id}/>
              {entry&&entry.project===w?.id&&!w.closed&&<ProjectActions key={entry.id} entry={entry} closeTool={()=>showTool(undefined)}
                openTable={table} openFollow={follow} showWording={showWording} node={node} project={w.id} seed=""
                insert={!drafts[w.id]&&!local.running&&!onHold(w)?value=>{
                  navigate('project')
                  setDrafts(d=>({...d,[w.id]:d[w.id]||value}))
                  requestAnimationFrame(()=>field.current?.focus())
                }:undefined}/>}
            </>:work?<><header className="bar">
              <h2 className="grow ell" title={work.goal}>{label(work)}</h2>
              {node&&!connected&&!simulator&&!work.closed&&<ProjectActions showChoices={repeat.show} openTable={table} showWording={showWording} openFollow={follow} key={work.id} node={node} project={work.id} goal={work.goal}
                seed={work.thread?.at(-1)?.answer??''} insert={!text&&!local.running?resume:undefined}/>}
              <button className="icon" aria-label="Project people"  onClick={()=>open('people')}><Icon name="people"/></button>
              <button className="light" onClick={()=>open('plan')}><Icon name="plan"/>Plan</button>
            </header>
              <Conversation canEditSteps={!local.running&&!connected&&!busy} daily={node?.daily} local={useLocal||usingPlan} agent={query?undefined:job&&<AgentThread key={job.id} job={job} search={local.search} plan={()=>open('plan')} hasDraft={!!work.localDraft} goal={work.goal} edit={resume} dismiss={local.dismiss} approve={local.approve} people={()=>open('people')} act={act}/>} activity={[job?.id,job?.talker,job?.aside?.message,job?.aside?.ms,job?.waiting?.preview.ticket,job?.searchOffer?.ticket,job?.ms].join('/')} key={work.id} work={work} view={view} query={query} activeTurn={job?.started} open={open} result={props.reply?.result} act={act}
                edit={resume} chosen={chosenStep?.project===work.id?chosenStep.text:undefined} canStartStep={!text.trim()&&(usingPlan||useLocal)} dismiss={()=>{search('');clearTemporary()}} request={ask&&!node?request:undefined} provider={usingPlan?'ChatGPT':ask?.current?.name}/>
              <div className="writer">{stepStatus&&!text&&<small role="status">{stepStatus}</small>}{(work.closed||onHold(work))&&stop}{work.closed?<button className="light" onClick={()=>open('outcome')}>Review outcome</button>:
                onHold(work)?<p className="small">This project is on hold. Review it before continuing.</p>:composer}</div>
            </>:<div className="scroll" key={page}>
              <div className={'wrap '+(welcome?'empty first':today?'home':'empty')}>
                <header className="greeting">
                  {today?<div>{now.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</div>:null}
                  <h1>{heading}</h1>
                </header>
                {composer}
                {node?.daily&&<p className="scope-note"><Icon name="lock"/>Public or fictional only · Saved on this {computer} · Outreach off</p>}
                {today&&steps.length>0&&<section className="group feed" aria-label="Your next steps">
                  <h2>Next steps</h2>
                  {steps.map(({project,text})=><button type="button" key={project.id+':'+text} className="list" onClick={()=>select(project.id,text)}>
                    <span className="tile tone1"><Icon name="plan"/></span>
                    <span className="grow"><span className="headline ell" title={text}>{text.replace(/^(Review Planetary #(\d+)) · https:\/\/github\.com\/Planetary-e\/planetary\/pull\/\2$/, '$1')}</span>
                      <span className="sub ell">{label(project)}</span></span><Icon name="right"/>
                  </button>)}
                </section>}
                {today&&<section className="group feed">
                    <div className="row"><h2>Recent projects</h2><button className="quiet end" onClick={()=>open('search')}>View all</button></div>
                    {projects.slice(0,5).map(g=><button key={g.id} className="list" onClick={()=>select(g.id)}>
                      <ProjectIcon closed={!!g.closed}/><span className="grow"><span className="headline ell">{label(g)}</span>
                        <span className="sub">{g.closed?'Closed':g.steps?.length?
                          g.steps.filter(s=>s.done).length+' of '+g.steps.length+' complete':
                          prompts[pending.find(a=>a.id===g.id)?.reason??'tasks']}</span></span><Icon name="right"/>
                    </button>)}
                  </section>}
                {node?.daily&&!simulator&&!connected&&(today||welcome)&&<PublicBrief key={w?.id} node={node} handingOff={handingOff}
                  save={w&&!w.closed?{project:w.id,goal:w.goal,documents:w.documents,steps:selectedSteps,
                    draft:!local.running&&!drafts[w.id]&&!onHold(w)?value=>{
                      navigate('project')
                      setDrafts(d=>({...d,[w.id]:d[w.id]||value}))
                      requestAnimationFrame(()=>field.current?.focus())
                    }:undefined,
                    track:!local.running&&!onHold(w)&&(selectedSteps?.length??0)<12?
                      async text=>!!await send({kind:'addTask',text}):undefined,
                    write:async(text,name)=>!!await send({kind:'saveDocument',project:w.id,name,text})}:undefined}
                  insert={!text&&!local.running?resume:undefined}/>}
                {!today?<>
                  {!node&&<p className="small">Fictional details only.</p>}</>:<>
                  {!!pending.length&&<section className="group"><h2>Needs your attention</h2>
                    {pending.map(({id,reason},i)=><button key={id} className="list" onClick={()=>select(id)}>
                      <span className={'tile tone'+(i%2)}><Icon name={reason==='commitment'?'people':reason==='source'?'cal':'plan'}/></span>
                      <span className="grow"><span className="headline">{prompts[reason]}</span><span className="sub ell">{labels.get(id)}</span></span>
                      <span className={i?'light':'cta'}>Review</span></button>)}
                  </section>}
                  {!!updates.length&&<section className="group feed">
                    <h2>Recent updates</h2>
                    {updates.map(n=><button key={n.id} className="list" onClick={()=>select(n.project!)}>
                      <span className="tile tone1"><Icon name="note"/></span>
                      <span className="grow"><span className="headline ell">{node?.daily?n.text:n.source+' · '+n.state}</span>
                        <span className="sub ell">{node?.daily&&n.source+' · '+n.state+' · '}{labels.get(n.project!)}</span></span>
                      <time>{new Date(n.at!).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</time>
                    </button>)}
                  </section>}
                </>}
              </div>
            </div>}
          </main>
        </div>
      </fieldset>
    </div>
    {panel&&<MacPanel label={label} emailActions={node&&!node.daily&&work&&!connected&&!work.closed?()=>{
      close()
      window.dispatchEvent(new CustomEvent('planetary-inbox',{detail:work.id}))
    }:undefined} insert={work&&!work.closed&&!connected&&!local.running&&!onHold(work)?value=>{
      setPanel(undefined)
      edit([text,value].filter(Boolean).join(' '))
      requestAnimationFrame(()=>field.current?.focus())
    }:undefined} room={1200-text.length-(text?1:0)} current={work} suggest={work&&!work.closed&&!connected&&!onHold(work)&&!local.running&&(usingPlan||useLocal)&&!text.trim()?(message)=>{
      setPanel(undefined)
      edit(message)
      field.current?.focus()
    }:undefined} custom={node&&info&&<ModelChoices info={info} send={send} welcome={props.welcome} reply={props.reply} close={close} access={()=>open('access')}/>} personal={!!node} daily={node?.daily} {...props} connections={node?.daily?undefined:props.connections} key={panel} panel={panel} open={open} close={close} select={select}/>}
  </>
}
