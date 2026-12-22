import {useEffect,useRef,useState} from 'react'
import type {Assistance,AssistAction,Reply} from '../src/eight/assistant.ts'
import {resumeOrder,type ObjectiveAction,type ObjectiveView} from '../src/objective/contract.ts'
import {focus} from '../src/objective/selection.ts'
import type {ObjectiveProps} from './objective.tsx'
import {prompts,focusToday} from './personal.tsx'
import {Mark,SymbolIcon as Icon,type Glyph} from './mac-art.tsx'
import {MacPanel,Status,type Panel} from './mac-panels.tsx'
import './mac.css'

type Props=Omit<ObjectiveProps,'send'>&{
  info?:Assistance,reply?:Reply,connected:boolean,clearTemporary:()=>void,
  send:(action:ObjectiveAction|AssistAction)=>Promise<boolean|undefined>
}
type Work=NonNullable<ObjectiveView['current']>
type Page='today'|'new'|'project'
const icons:Glyph[]=['sun','leaf','box','flower','file']
const scene=new URL('./landscape.svg',import.meta.url).href
const portrait=new URL('./ines.svg',import.meta.url).href
const ideas=['Plan a workshop','Find a partner','Make a decision']
const oneLine=(s:string)=>s.trim().replace(/\s*\n\s*/g,' ')

function ProjectIcon({index}:{index:number}){
  return <span className={'project-icon tone'+index%icons.length}><Icon name={icons[index%icons.length]}/></span>
}

function Conversation({work:w,view,query,open,result,dismiss}:{result?:Reply["result"],dismiss:()=>void,work:Work,view:ObjectiveView,query:string,open:(p:Panel)=>void}){
  const scroll=useRef<HTMLDivElement>(null)
  // Always derive the thread from the node's current projection. No second
  // transcript of notes, guest replies, authorizations or model outputs.
  const updates=view.notes.filter(n=>n.project===w.id&&n.at&&n.state!=='outdated').reverse()
  const matches=query?focus(w.pool.filter(n=>n.project===w.id&&!n.claim),query,'',true):[]
  const next=w.tasks.find(t=>!t.done)
  const blocked=w.grounding?.blocked||w.plan.mode==='reconsider'||w.catchUp.conflicts.length>0
  useEffect(()=>{
    const node=scroll.current!
    node.scrollTop=node.scrollHeight
  },[w.id,w.criterion,updates.length,query,w.reason,next?.text,result?.at])
  return <div ref={scroll} className="scroll" id="thread">
    <div className="thread">
      <div className="when">Project objective</div>
      <div className="bubble">{w.goal}</div>
      <div className="answer"><Mark/><div className="grow">
        <p>{w.confirmed?'What would make this a success?':'What result would make this a success for you?'}</p>
        {!w.confirmed&&<button className="suggest" onClick={()=>open('plan')}>Review a suggested goal</button>}
      </div></div>
      {w.confirmed&&<div className="bubble">{w.criterion}</div>}
      {updates.map(n=><div key={n.id}>
        <div className="bubble">{n.text}</div>
        <div className="note-line"><small>{n.source} · {n.state} · Until {new Date(n.until).toLocaleDateString()}</small>
          <button className="quiet" onClick={()=>open('context')}>Review</button></div>
      </div>)}
      {(w.confirmed||!!updates.length)&&<div className="answer"><Mark/><div className="grow">
        <p>{w.closed?'Recorded outcome':w.reason==='tasks'&&next&&!blocked?'Here’s the next open step.':focusToday(w)}</p>
        {w.closed?<p>{w.closed.outcome}</p>:w.confirmed&&<div className="doc">
          <div className="docHead row"><Icon name="plan"/>{blocked?'Check before continuing':'Project plan'}
            <span className="end small">{w.tasks.filter(t=>t.done).length} of {w.tasks.length} done</span></div>
          <div className="docBody">
            <h3>{blocked?w.verdict:next?.text??w.verdict}</h3>
            {!blocked&&w.plan.gap&&<p>{w.plan.gap}</p>}
            <div className="btns">
              <button className="cta" onClick={()=>open(blocked?'context':next?'plan':'outcome')}>{blocked?'Check context':next?'Review plan':'Review outcome'}</button>
              {w.canAskGuest&&<button className="light" onClick={()=>open('email')}><Icon name="mail"/>Ask a guest</button>}
            </div>
          </div>
        </div>}
        {w.replies.map(r=><button key={r.id} className="suggest" onClick={()=>open('people')}>{r.name} · {r.status}</button>)}
        {w.answer&&<button className="suggest" onClick={()=>open('context')}>Review saved answer</button>}
      </div></div>}
      {result&&<div className="answer" role="status"><Mark/><div className="grow">
        <p className="small">Temporary suggestion · {{chatgpt:'ChatGPT',device:'This Mac',server:'Personal server'}[result.source]}</p>
        <p className="temporary">{result.text}</p>
        <p className="small">Check the facts. Only a step you choose to keep becomes a task.</p>
        <button className="suggest" onClick={()=>open('review')}>Review suggestion</button>
        <button className="quiet" onClick={dismiss}>Dismiss</button>
      </div></div>}
      {query&&<>
        <div className="bubble">{query}</div>
        <div className="answer" role="status"><Mark/><div className="grow">
          <p>{matches.length?'Matching confirmed project notes':'No matching confirmed notes in this project.'}</p>
          {matches.map(n=><p className="hint" key={n.id}>{n.text}<br/><small>{n.source}</small></p>)}
          <button className="suggest" onClick={()=>open('context')}>Check sources</button>
        </div></div>
      </>}
    </div>
  </div>
}

export function MacWorkspace(props:Props){
  const {view,send,busy,info,connected,clearTemporary}=props
  const {current:w,goals}=view
  const [page,go]=useState<Page>('today')
  const [panel,setPanel]=useState<Panel>()
  const [collapsed,collapse]=useState(false)
  const [menu,toggle]=useState(false)
  const [query,search]=useState('')
  const [drafts,setDrafts]=useState<Record<string,string>>({})
  const [choice,choose]=useState('')
  const field=useRef<HTMLTextAreaElement>(null)
  const first=!goals.length
  const work=page==='project'?w:undefined
  const today=!first&&page==='today'
  const projects=[...goals].reverse()
  const actions=[...view.otherProjects,...(w&&!w.closed?[{id:w.id,reason:w.reason}]:[])]
    .sort((a,b)=>resumeOrder.indexOf(a.reason)-resumeOrder.indexOf(b.reason))
  const pending=actions.filter(a=>a.reason!=='tasks')
  const updates=view.notes.filter(n=>n.project&&n.at&&n.state!=='outdated')
    .sort((a,b)=>b.at!-a.at!).slice(0,4)
  const roles=connected?[]:info?.roles.filter(r=>r.current?.usable&&r.selected)??[]
  const modes=work?[
    ...(!work.confirmed&&work.canChange?[['criterion','Define success','What result would count as success?']]:[]),
    ...roles.map(r=>['ask-'+r.role,'Ask · '+r.label,'Write a brief to review before sharing…']),
    ['note','Project note · 7 days','Add a private observation, kept out of AI…'],
    ['find','Find in notes','Search confirmed notes for this project…'],
    ...(!work.grounding?.blocked&&work.plan.mode!=='reconsider'?[['task','New task','Add a step to this plan…']]:[]),
  ]:[['new','New project',today?'What would you like to accomplish?':'Describe a goal in your own words…']]
  const [mode,label,placeholder]=modes.find(m=>m[0]===choice)??modes[0]
  const key=(work?.id??'home')+'/'+mode
  const text=drafts[key]??''
  const edit=(value:string)=>setDrafts(d=>({...d,[key]:value}))
  const ask=roles.find(r=>'ask-'+r.role===mode)
  const action=ask?'Review request':mode==='new'?'Start project':mode==='criterion'?'Confirm success criterion':
    mode==='task'?'Add task':mode==='find'?'Search notes':'Save private observation for seven days'

  function open(p:Panel){
    if(props.reply?.result&&p!=='review')clearTemporary()
    toggle(false)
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
    setPanel(undefined)
    choose('')
    search('')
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
  async function submit(){
    const value=oneLine(text)
    if(!value||busy)return
    if(mode==='find'){if(props.reply?.result)clearTemporary();search(value);edit('');return}
    if(ask?.current){
      if(await send({kind:'assist',request:{op:'preview',role:ask.role,id:ask.current.id,phase:'project',brief:text.trim()}})){
        search('')
        open('review')
        edit('')
      }
      return
    }
    const command:ObjectiveAction=mode==='new'?{kind:'new',goal:value,criterion:''}:
      mode==='criterion'?{kind:'confirm',criterion:value}:
      mode==='task'?{kind:'addTask',text:value}:
      {kind:'record',attached:true,text:value,topic:'project update',category:'observation',source:'Project conversation',days:7,replace:'',approved:true}
    if(await send(command)){
      edit('')
      search('')
      if(mode==='new')navigate('project')
      if(mode==='task')open('plan')
    }
  }

  const composer=<div className="compose">
    <textarea ref={field} rows={1} aria-label={work?label:'Start a new project'} placeholder={placeholder}
      value={text} onChange={e=>edit(e.target.value)} autoComplete="off" spellCheck={false}
      maxLength={ask?1200:work?200:600} onKeyDown={e=>{
        if(e.key==='Enter'&&!e.nativeEvent.isComposing&&!e.shiftKey){e.preventDefault();void submit()}
      }}/>
    <div className="row">
      <button className="icon" aria-label="Add context" title="Add context" onClick={()=>open(work?'context':'memory')}><Icon name="plus"/></button>
      {work&&<select aria-label="Message purpose" value={mode} onChange={e=>{choose(e.target.value);field.current?.focus()}}>
        {modes.map(([id,name])=><option key={id} value={id}>{name}</option>)}
      </select>}
      <button className="privacy" title="Assistance & privacy" aria-label="Assistance & privacy" onClick={()=>open('access')}>
        <Icon name="lock"/><span>{ask?'Review before sharing':'Private on this Mac'}</span>
      </button>
      <button className="send end" aria-label={action} title={action} disabled={!text.trim()} onClick={submit}><Icon name="up"/></button>
    </div>
    {ask&&<small>Only your brief goes to {ask.current?.name} after approval. No notes or messages are attached.</small>}
  </div>
  const brand=<button className="brand" onClick={()=>navigate('today')}><Mark/>Planetary</button>
  const now=new Date()
  const greeting=now.getHours()<12?'morning':now.getHours()<18?'afternoon':'evening'
  const rail=()=>matchMedia('(max-width:850px)').matches?toggle(!menu):collapse(!collapsed)
  const heading=first?'What would you like to accomplish?':today?'Good '+greeting+', Inés':'What’s your next goal?'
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
              <img alt="" className="avatar" src={portrait}/><span className="grow"><strong>Inés Vidal</strong><small>Fictional workspace</small></span><Icon name="sliders"/>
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
              <Conversation key={work.id} work={work} view={view} query={query} open={open} result={props.reply?.result} dismiss={clearTemporary}/>
              <div className="writer">{work.closed?<button className="light" onClick={()=>open('outcome')}>Review outcome</button>:composer}</div>
            </>:<div className="scroll" key={page}>
              {first&&<div className="welcomeTop">{brand}<button className="quiet" onClick={()=>open('settings')}>Settings <Icon name="gear"/></button></div>}
              <div className={'wrap '+(first?'empty first':today?'home':'empty')}>
                <div className="hero"><img className="scene" alt="" src={scene}/><div className="intro">
                  <div className="date">{first?'Welcome to Planetary':today?now.toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'}):'New project'}</div>
                  <h1>{heading}</h1>
                </div></div>
                {composer}
                {!today?<><div className="ideas">{ideas.map(i=><button key={i} className="suggest" onClick={()=>{edit(i+' ');field.current?.focus()}}>{i}</button>)}</div>
                  <p className="small">Start privately, without an account or AI. Use fictional details in this preview.</p></>:<>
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
                        <span className="sub">{g.closed?'Closed':prompts[actions.find(a=>a.id===g.id)?.reason??'tasks']}</span></span><Icon name="right"/>
                    </button>)}
                  </section>
                </>}
              </div>
            </div>}
          </main>
        </div>
      </fieldset>
    </div>
    {panel&&<MacPanel {...props} key={panel} panel={panel} open={open} close={close} select={select}/>}
  </>
}
