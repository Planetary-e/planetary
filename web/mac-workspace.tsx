import {useNodeAgent,AgentThread,type NodeSession} from './mac-agent.tsx'
import {useEffect,useRef,useState} from 'react'
import type {Assistance,AssistAction,Reply} from '../src/eight/assistant.ts'
import {resumeOrder,type ObjectiveAction} from '../src/objective/contract.ts'
import {Conversation,onHold} from './mac-conversation.tsx'
import type {ObjectiveProps} from './objective.tsx'
import {prompts} from './personal.tsx'
import {Mark,SymbolIcon as Icon,type Glyph} from './mac-art.tsx'
import {MacPanel,Status,type Panel} from './mac-panels.tsx'
import './mac.css'

type Props=Omit<ObjectiveProps,'send'>&{
  node?:NodeSession,info?:Assistance,reply?:Reply,connected:boolean,clearTemporary:()=>void,
  send:(action:ObjectiveAction|AssistAction)=>Promise<boolean|undefined>
}
type Page='today'|'new'|'project'
const icons:Glyph[]=['sun','leaf','box','flower','file']
const scene=new URL('./landscape.svg',import.meta.url).href
const portrait=new URL('./ines.svg',import.meta.url).href
const oneLine=(s:string)=>s.trim().replace(/\s*\n\s*/g,' ')

function ProjectIcon({index}:{index:number}){
  return <span className={'project-icon tone'+index%icons.length}><Icon name={icons[index%icons.length]}/></span>
}

export function MacWorkspace(props:Props){
  const {view,send,busy,info,connected,clearTemporary,node}=props
  const {current:w,goals}=view
  const [page,go]=useState<Page>(node?.job?'project':'today')
  const [panel,setPanel]=useState<Panel>()
  const [collapsed,collapse]=useState(false)
  const [menu,toggle]=useState(false)
  const [query,search]=useState('')
  const [drafts,setDrafts]=useState<Record<string,string>>({})
  const [choice,choose]=useState('')
  const [extras,more]=useState(false)
  const field=useRef<HTMLTextAreaElement>(null)
  const first=!goals.length
  const work=page==='project'?w:undefined
  const today=!first&&page==='today'
  const projects=[...goals].reverse()
  const actions=[...view.otherProjects,...(w&&!w.closed?[{id:w.id,reason:w.reason}]:[])]
    .sort((a,b)=>resumeOrder.indexOf(a.reason)-resumeOrder.indexOf(b.reason))
  const pending=actions.filter(a=>a.reason!=='tasks'&&a.reason!=='criterion')
  const updates=view.notes.filter(n=>n.project&&n.at&&n.state!=='outdated')
    .sort((a,b)=>b.at!-a.at!).slice(0,4)
  const roles=connected||!work||onHold(work)?[]:info?.roles.filter(r=>r.current?.usable&&r.selected)??[]
  // No cross-role fallback. Only suggest planning for an open objective.
  const local=useNodeAgent(node)
  const available=!!node&&!!info?.device.local.includes('gemma')&&!connected&&!info.unavailable
  const [cloud,setCloud]=useState(false)
  const [plans,listPlans]=useState(false)
  const plan=info?.roles.find(r=>r.role==='planning')?.current
  const usingPlan=!!node&&cloud&&plan?.source==='chatgpt'&&plan.usable&&!connected
  const useLocal=!cloud&&available&&node.enabled&&(!work||!onHold(work)&&!work.answer?.held)
  const [submitted,setSubmitted]=useState<{goal:string,cloud:boolean}>()
  const job=work&&work.id===local.job?.project?local.job:undefined
  useEffect(()=>{
    if(!submitted||busy)return
    setSubmitted(undefined)
    if(work?.goal!==submitted.goal)return
    if(submitted.cloud&&usingPlan)void request(submitted.goal)
    else if(!submitted.cloud&&useLocal)void local.ask(work.id,submitted.goal)
  },[submitted,busy,work?.id])
  const ask=cloud?usingPlan?roles.find(r=>r.role==='planning'):undefined:useLocal?undefined:
    roles.find(r=>r.role===(choice||'planning')&&(!node||choice||r.current?.source!=='chatgpt'))
  const key=work?.id??'home'
  const text=drafts[key]??''
  const edit=(value:string)=>setDrafts(d=>({...d,[key]:value}))
  const chatting=!!job&&local.canTalk
  const action=usingPlan?'Review ChatGPT request':chatting?'Ask the Talker':useLocal?'Ask Gemma on this Mac':!work?'Start project':ask?'Review request':'Continue'
  const placeholder=chatting?'Ask about progress or a term…':!work?'What would you like to accomplish?':useLocal?'Message Planetary…':ask?'What would you like help with?':'Ask about your records or add a next step…'

  async function chatGPT(){
    if(cloud){setCloud(false);listPlans(false);choose('');return}
    if(info?.auth.state!=='authorized'){open('access');return}
    if(plans){listPlans(false);return}
    if(!info.auth.models.length){
      if(!await send({kind:'assist',request:{op:'models'}})){open('access');return}
    }
    listPlans(true)
  }
  function open(p:Panel){
    listPlans(false)
    if(props.reply?.result&&p!=='review')clearTemporary()
    toggle(false)
    more(false)
    setPanel(p)
  }
  function close(){
    if(props.reply?.preview)void send({kind:'assist',request:{op:'status'}})
    else clearTemporary()
    setPanel(undefined)
  }
  function navigate(to:Page){
    if(props.reply?.result)clearTemporary()
    toggle(false)
    more(false)
    setPanel(undefined)
    choose('')
    search('')
    listPlans(false)
    go(to)
  }
  async function select(id:string){
    if(w?.id===id||await send({kind:'open',id}))navigate('project')
  }
  useEffect(()=>{
    // Show an approved reply in this project, never the settings screen.
    if(props.reply?.result)setPanel(undefined)
  },[props.reply?.result?.at])
  useEffect(()=>{
    if(first){setDrafts({});navigate('today')}
  },[first])
  useEffect(()=>{
    if(panel==='context')navigate('project')
    search('')
    choose('')
  },[w?.id])
  useEffect(()=>{
    const shortcuts=(event:Event)=>{
      if(busy||panel)return
      switch((event as CustomEvent).detail){
        case 'new':navigate('new');requestAnimationFrame(()=>field.current?.focus());break
        case 'today':navigate('today');break
        case 'search':open('search');break
        case 'settings':open('settings');break
      }
    }
    const keys=(event:KeyboardEvent)=>{
      if(busy||panel)return
      if(event.key==='Escape')toggle(false)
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
    if(!ask?.current||busy)return
    if(await send({kind:'assist',request:{op:'preview',role:ask.role,id:ask.current.id,phase:'project',brief}})){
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
  async function submit(){
    const value=oneLine(text)
    if(!value||busy)return
    if(chatting){
      if(await local.talk(value))edit('')
      return
    }
    if(local.running)return
    more(false)
    if(cloud&&!usingPlan){open('access');return}
    if(useLocal||usingPlan&&!work){
      search('')
      clearTemporary()
      if(!work){
        if(await send({kind:'new',goal:value,criterion:''})){
          edit('')
          navigate('project')
          setSubmitted({goal:value,cloud:!!usingPlan})
        }
      }else if(await local.ask(work.id,value))edit('')
      return
    }
    if(!work)return act({kind:'new',goal:value,criterion:''})
    if(ask)return request(text.trim())
    if(props.reply?.result)clearTemporary()
    search(value)
    edit('')
  }
  const composer=<div className="compose">
    <textarea ref={field} rows={1} aria-label={work?'Project message':'Start a new project'} placeholder={placeholder}
      value={text} onFocus={useLocal?local.prepare:undefined} onChange={e=>edit(e.target.value)} autoComplete="off" spellCheck={false}
      maxLength={chatting?400:work?1200:600} onKeyDown={e=>{
        if(e.key==='Enter'&&!e.nativeEvent.isComposing&&!e.shiftKey){e.preventDefault();void submit()}
      }}/>
    <div className="row">
      <button className="icon" aria-label="Add context" title="Add context" onClick={()=>open(work?'context':'memory')}><Icon name="plus"/></button>
      {node&&!connected&&<button className="node-mode" aria-pressed={cloud} disabled={local.running}
        title={cloud?'Return to my previous mode':'ChatGPT · Check models or review a request'} onClick={chatGPT}>ChatGPT{cloud?' ✓':''}</button>}
      {available&&!cloud&&<button className="node-mode" disabled={local.running} aria-pressed={useLocal} title={useLocal?'Turn off local replies':'Enable local replies'}
        onClick={()=>send({kind:'assist',request:{op:'nodeAgent',enabled:!useLocal}})}>{useLocal?'Gemma · This Mac':'Use Gemma'}</button>}
      {!cloud&&!useLocal&&roles.length>0&&<button className="quiet" aria-expanded={extras} onClick={()=>more(!extras)}>{ask?.label??'My records'}</button>}
      <button className="privacy" title="Assistance & privacy" aria-label="Assistance & privacy" onClick={()=>open('access')}>
        <Icon name="lock"/><span>{cloud||ask?'Review before sharing':'Private on this Mac'}</span>
      </button>
      <button className="send end"  aria-label={action} title={action} disabled={!text.trim()||local.running&&!chatting} onClick={submit}><Icon name="up"/></button>
    </div>
    {!useLocal&&extras&&roles.length>0&&<div className="btns">
      <button className="quiet" onClick={()=>{choose('records');more(false)}}>My records</button>
      {roles.map(r=><button key={r.role} className="quiet" onClick={()=>{choose(r.role);more(false)}}>{r.label}</button>)}
    </div>}
    {plans&&<div className="plan-picker">
      <strong>Use ChatGPT for planning</strong>
      {info?.checkedPlans.length?<><small>Choose a tested model. Only the message you review and approve will leave this Mac.
        {info.config.prefs.share==='nothing'?' This enables reviewed sharing for planning only.':''}</small>
        {info.resources.filter(r=>info.checkedPlans.includes(r.id)).map(r=><button key={r.id} className="suggest" onClick={async()=>{
          if((plan?.id===r.id&&plan.usable)||await send({kind:'assist',request:{op:'reviewPlanning',id:r.id,approved:true}})){
            setCloud(true);listPlans(false)
          }
        }}>Use {r.name}</button>)}</>:<small>Check your connection and test a model in Assistance & privacy first.</small>}
      <button className="quiet" onClick={()=>open('access')}>Assistance & privacy</button>
      <button className="quiet" onClick={()=>listPlans(false)}>Cancel</button>
    </div>}
    {local.error&&<small role="alert">{local.error}</small>}
    {chatting?<small>Quick replies leave the current task unchanged. Stop to change the request.</small>:useLocal&&work&&<small>Uses this goal, {work.localDraft?'your saved draft, ':''}the last exchange and up to three confirmed project notes.</small>}
    {cloud&&!usingPlan&&<small>ChatGPT unavailable. Check your connection or switch off ChatGPT.</small>}
    {usingPlan&&!work&&<small>Review your message before sending it to {plan.name}.</small>}
    {ask&&<small>Only this message goes to {ask.current?.name} after approval.</small>}
  </div>
  const brand=<button className="brand" onClick={()=>navigate('today')}><Mark/>Planetary</button>
  const now=new Date()
  const greeting=now.getHours()<12?'morning':now.getHours()<18?'afternoon':'evening'
  const rail=()=>matchMedia('(max-width:850px)').matches?toggle(!menu):collapse(!collapsed)
  const heading=first?'What would you like to accomplish?':today?'Good '+greeting+(node?'':', Inés'):'What’s your next goal?'
  return <>
    <div className="mac-ui">
      {!panel&&<Status {...props}/>}
      <fieldset disabled={busy} className="interaction">
        <div id="shell" className={first?'start':menu?'menu':collapsed?'closed':''}>
          <div id="shield" onClick={rail}/>
          <aside id="rail">
            <div className="top">{brand}<button className="icon end" aria-label="Hide sidebar" onClick={rail}><Icon name="rail"/></button></div>
            <nav aria-label="Workspace">
              <button className="create" onClick={()=>{navigate('new');requestAnimationFrame(()=>field.current?.focus())}}><Icon name="plus"/>New project</button>
              <button onClick={()=>open('search')}><Icon name="search"/>Search <kbd className="end">⌘ K</kbd></button>
              <button className={today?'active':''} onClick={()=>navigate('today')}><Icon name="home"/>Today
                {!!pending.length&&<span className="count end">{pending.length}</span>}</button>
              <button onClick={()=>open('people')}><Icon name="people"/>People</button>
              <button onClick={()=>open('memory')}><Icon name="book"/>Memory</button>
              <div className="navhead">Projects</div>
              {projects.map((g,i)=><button key={g.id} title={g.goal} onClick={()=>select(g.id)}
                className={'project'+(g.id===work?.id?' active':'')}>
                <ProjectIcon index={projects.length-i-1}/><span className="ell">{g.closed?'Closed · ':''}{g.goal}</span>
                {pending.some(p=>p.id===g.id)&&g.id!==work?.id&&<span className="dot"/>}
              </button>)}
            </nav>
            <button className="user" aria-label="Settings" onClick={()=>open('settings')}>
              {node?<><Mark/><span className="grow"><strong>Personal node</strong><small>On this Mac</small></span></>:<><img alt="" className="avatar" src={portrait}/><span className="grow"><strong>Inés Vidal</strong><small>Fictional workspace</small></span></>}<Icon name="sliders"/>
            </button>
          </aside>
          <main id="main">
            <button className="icon" id="railOpen" aria-label="Show sidebar" onClick={rail}><Icon name="rail"/></button>
            <div id="mobile"><button className="icon" aria-label="Show projects" onClick={rail}><Icon name="menu"/></button>
              {brand}<button className="icon" aria-label="Settings" onClick={()=>open('settings')}><Icon name="gear"/></button></div>
            {connected&&<button className="session" onClick={()=>open('people')}>Active collaboration · Review or end session <Icon name="right"/></button>}
            {work?<><header className="bar">
              <ProjectIcon index={goals.findIndex(g=>g.id===work.id)}/><h2 className="grow ell" title={work.goal}>{work.goal}</h2>
              <button className="icon" aria-label="Project people" onClick={()=>open('people')}><Icon name="people"/></button>
              <button className="light" onClick={()=>open('plan')}><Icon name="plan"/>Plan</button>
            </header>
              <Conversation local={useLocal} agent={job&&<AgentThread key={job.id} job={job} hasDraft={!!work.localDraft} goal={work.goal} edit={resume} dismiss={local.dismiss} people={()=>open('people')} act={act}/>} activity={[job?.id,job?.talker,job?.aside?.message,job?.aside?.ms,job?.ms].join('/')} key={work.id} work={work} view={view} query={query} open={open} result={props.reply?.result} act={act}
                edit={resume} dismiss={()=>{search('');clearTemporary()}} request={ask?request:undefined} provider={ask?.current?.name}/>
              <div className="writer">{work.closed?<button className="light" onClick={()=>open('outcome')}>Review outcome</button>:
                onHold(work)?<p className="small">This project is on hold. Review it before continuing.</p>:composer}</div>
            </>:<div className="scroll" key={page}>
              {first&&<div className="welcomeTop">{brand}<button className="quiet" onClick={()=>open('settings')}>Settings <Icon name="gear"/></button></div>}
              <div className={'wrap '+(first?'empty first':today?'home':'empty')}>
                <div className="hero"><img className="scene" alt="" src={scene}/><div className="intro">
                  <div className="date">{first?'Welcome to Planetary':today?now.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'}):'New project'}</div>
                  <h1>{heading}</h1>
                </div></div>
                {composer}
                {!today?<>
                  <p className="small">{node?(usingPlan?'Your project stays here. You choose what goes to ChatGPT.':useLocal?'Send to start a project and get a local reply. Click Gemma to work without AI.':'Your projects stay on this Mac. No local agent is running.'):'Start privately, without an account or AI. Use fictional details in this preview.'}</p></>:<>
                  <section className="group"><h2>Needs your attention</h2>
                    {pending.map(({id,reason},i)=><button key={id} className="list" onClick={()=>select(id)}>
                      <span className={'tile tone'+(i%2)}><Icon name={reason==='commitment'?'people':reason==='source'?'cal':'plan'}/></span>
                      <span className="grow"><span className="headline">{prompts[reason]}</span><span className="sub ell">{goals.find(g=>g.id===id)?.goal}</span></span>
                      <span className={i?'light':'cta'}>Review</span></button>)}
                    {!pending.length&&<p className="small">You’re caught up. No decisions waiting.</p>}
                  </section>
                  {!!updates.length&&<section className="group feed">
                    <h2>Recent updates</h2>
                    {updates.map(n=><button key={n.id} className="list" onClick={()=>select(n.project!)}>
                      <span className="tile tone1"><Icon name="note"/></span>
                      <span className="grow"><span className="headline ell">{n.source} · {n.state}</span>
                        <span className="sub ell">{goals.find(g=>g.id===n.project)?.goal}</span></span>
                      <time>{new Date(n.at!).toLocaleDateString(undefined,{month:'short',day:'numeric'})}</time>
                    </button>)}
                  </section>}
                  <section className="group feed">
                    <div className="row"><h2>Recent projects</h2><button className="quiet end" onClick={()=>open('search')}>View all</button></div>
                    {projects.slice(0,5).map((g,i)=><button key={g.id} className="list" onClick={()=>select(g.id)}>
                      <ProjectIcon index={projects.length-i-1}/><span className="grow"><span className="headline ell">{g.goal}</span>
                        <span className="sub">{g.closed?'Closed':prompts[actions.find(a=>a.id===g.id&&a.reason!=='criterion')?.reason??'tasks']}</span></span><Icon name="right"/>
                    </button>)}
                  </section>
                </>}
              </div>
            </div>}
          </main>
        </div>
      </fieldset>
    </div>
    {panel&&<MacPanel personal={!!node} {...props} key={panel} panel={panel} open={open} close={close} select={select}/>}
  </>
}
