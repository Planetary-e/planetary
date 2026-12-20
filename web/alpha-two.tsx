import { useRef, useState, type ReactNode } from 'react'
import type { TrialView } from '../src/shared-goal.ts'
import type { Work } from '../src/collaboration.ts'
import type { ChannelView } from '../src/contracts.ts'
import { Action, Card, type Perform } from './shared.tsx'
import { Icon } from './art.tsx'
import { ChannelStatus } from './channel.tsx'
import { GoalMemory } from './goal-memory.tsx'
import { PersonalAgent } from './personal-agent.tsx'
import './alpha-two.css'

export type Owner={peer:string,scope:string,token:string}
const pages=['Home','My assistant','My network','Shared goal','My sovereignty'] as const
type Page=typeof pages[number]
const icons=['globe','book','people','check','lock']
type Props={owner:Owner,trial:TrialView,work?:Work,organizer:boolean,channel:ChannelView,perform:Perform,
  draft:[string,(text:string)=>void],until:number,children:ReactNode}

function progress(a:boolean,w:Work|undefined,t:TrialView,c:ChannelView,ended:boolean) {
  if(ended)return 'This round has closed'
  if(c.paused||c.pending||c.unavailable||c.queued)return 'Check the connection'
  if(w?.declined||w?.decision==='declined'||w?.clarification?.answer===null)return 'Declined · no agreement'
  if(w?.selection)return t.receipt?.status==='ready'?'Review the requested email':'Review the recommendation'
  if(!w)return a?'Start a shared goal':'Offer your help'
  if(c.stage==='review')return 'Review a connection request'
  if(c.stage==='matched')return 'Check the match'
  if(!a&&!w.invitation)return 'Waiting for an invitation'
  if(c.stage==='requested')return 'Waiting for channel approval'
  if(c.stage==='listing')return 'Waiting for a match'
  if(!w.decision)return a?'Find and invite a reviewer':'Review the invitation'
  if(!w.response)return a?(w.request?'Waiting for Lee':'Review your question'):'Check the alternatives'
  if(t.uncertain)return 'Delivery uncertain · stop here'
  if(t.choice?.overlap==='')return 'No common alternative'
  if(t.review)return 'Review the email response'
  if(w.clarification||t.choice?.suggestion)return 'Check the revised proposal'
  return a?(t.invitation?'Review the email to Sam':'Check for a reply'):'Waiting for Alex'
}

export function AlphaTwo({owner,trial,work:w,organizer:a,channel:c,perform,draft,until,children}:Props){
  const [page,show]=useState<Page>(trial.alpha?.project?'Shared goal':'Home')
  const [warning,warn]=useState(false)
  const [minutes,setMinutes]=useState(10)
  const offer=useRef<HTMLTextAreaElement>(null)
  const heading=useRef<HTMLHeadingElement>(null)
  const {edition,reviewer}=trial.alpha!
  const returning=edition==='return'
  const ended=!!w?.closed||Date.now()>=until||c.stage==='stopped'
  const prepare=!ended&&!w
  const name=a?'Alex':'Lee'
  const other=a?'Lee':'Alex'
  const current=progress(a,w,trial,c,ended)
  const title=page==='Home'?'Hello, '+name+'.':page
  const expiry=new Date(until).toLocaleTimeString()
  const ready=(!c.resumeAt||c.resumeAt<=Date.now())&&c.verified&&!c.unavailable&&!c.paused&&!c.pending&&!c.queued&&!c.closing
  const note=(choice:'show'|'save'|'forget')=>perform({action:'reviewerNote',choice})
  const go=(next:Page)=>{
    show(next)
    requestAnimationFrame(()=>heading.current?.focus())
  }
  const link=(target:Page,label:string,secondary=false)=><Action secondary={secondary} onClick={()=>go(target)}>{label}</Action>
  const connection=<ChannelStatus channel={c} organizer={a} perform={perform}/>
  return <main className="planetary-main alpha-two">
    {trial.alpha?.project&&<p><a className="button button-secondary" href="/projects">Return to my project</a> Inés is using the organizer name Alex for this exercise.</p>}
    <nav aria-label="My workspace">{pages.map((item,i)=><button type="button" key={item}
      onClick={()=>go(item)} aria-current={item===page?'page':undefined}><Icon name={icons[i]} size={18}/>{item}</button>)}</nav>
    <div className="alpha-heading">
      <div><p className="eyebrow">{a?'Organizer':'Contributor'} · {returning?'Second goal':'First goal'}</p>
        <h1 ref={heading} tabIndex={-1}>{title}</h1></div>
      <p className="small">Fictional exercise · {ended?'Closed':'Until '+expiry}</p>
    </div>
    <div className="alpha-grid">
      <div className="main-column">
        {page==='Home'&&<>
          <section className="alpha-next">
            <p className="eyebrow">Next step</p>
            <h2>{current}</h2>
            <p>{prepare?(a?'Bring two people into one decision. Offer a few options, check what works and share a recommendation.':
              'Say what you can review and for how long. You decide whether to accept a request.') :
              ended?'Past recipients may still have copies.':trial.choice?.proposal?.goal??'Open the shared goal to check what needs your attention.'}</p>
            {link('Shared goal',prepare?(a?'Create a proposal':'Prepare an offer'):'Open shared goal')}
          </section>
          <Card title="How this works">
            <ol className="alpha-path">
              <li><strong>Prepare privately</strong>Work on your own or ask your assistant before starting.</li>
              <li><strong>Agree to collaborate</strong>Alex and Lee decide separately whether to connect and what to share.</li>
              <li><strong>Check with Sam</strong>Sam can reply by test email. Only one option supported by all three can be recommended.</li>
            </ol>
          </Card>
        </>}
        {page==='My assistant'&&<Card title="Think it through privately" icon="book">
          {prepare?<><p>Use fictional details of your own. No assistant is needed to work together. Start with a message, saved notes or a capability. Local Gemma runs only when you ask.</p>
            <p>Saving a goal or publishing an offer ends preparation. Shared messages and mail stay outside the assistant. Saved notes and skills can last into the second exercise. Close the private agent to discard the conversation.</p>
            <PersonalAgent {...owner} preparation offer={a?undefined:offer} copyGoal={a?text=>{
              if(draft[0])return false
              draft[1](text)
              go('Shared goal')
              return true
            }:undefined}/>
            {!a&&<p>Copy a confirmed capability into your empty offer, then open the shared goal to review it.</p>}</>:
            <p>Preparation has ended. The assistant cannot consult this exchange. You can still check a requirement privately while the goal is open.</p>}
          <div className="actions">{link('Shared goal','Open shared goal',true)}</div>
        </Card>}
        {page==='My network'&&<>
          <Card title={other+' · enrolled participant'} icon="people">
            <p>This rehearsal uses one previously enrolled pair. Resonance matches general availability. Check the actual offer after both people allow the channel.</p>
            {w?.offer&&<blockquote>{w.offer.text}</blockquote>}
            {connection}
            {link('Shared goal','Open shared goal',true)}
          </Card>
          <Card title="Sam · test email" icon="mail">
            <p>Sam needs no account or assistant. Alex reviews each email before sending. Sam can decline, propose a change when allowed, or withdraw before confirmation.</p>
          </Card>
        </>}
        <div hidden={page!=='Shared goal'}>
          <div className="main-column">
            {!ended&&<p className="alpha-status" role="status">{current} · Nonbinding only</p>}
            {trial.memory&&!ended&&<GoalMemory key={trial.memory.version} memory={trial.memory} perform={perform} finished={!!w?.outcome}/>}
            {prepare&&!a&&<Card title="What can you check?">
              <label>Offer for Alex<textarea onChange={()=>warn(false)} ref={offer} maxLength={240} autoComplete="off" spellCheck={false}
                placeholder="I can check room access and volunteer schedules."/></label>
              <label>Available for<select value={minutes} onChange={e=>setMinutes(Number(e.target.value))}>
                {[5,10,20].map(n=><option key={n} value={n}>{n} minutes</option>)}</select></label>
              <p>Publish general availability until this limit or the session ends. Alex can read the exact offer after you allow the channel. The whole task expires with this offer. You can still decline.</p>
              {warning&&<p role="alert">Describe what you can check first.</p>}
              <Action onClick={()=>{
                const field=offer.current!
                if(!field.value.trim()){warn(true);field.focus();return}
                warn(false)
                perform({action:'offerReview',minutes,wording:field.value.trim(),approved:true})
              }}>Publish availability</Action>
            </Card>}
            {a&&w?.criteria&&!w.clarification&&!ended&&<p>My private choices · {w.criteria}</p>}
            {a&&w?.mutual&&!ended&&<div className="alpha-role">
              {reviewer?<p>{reviewer}</p>:returning&&!w.request?
                <Action secondary disabled={!ready} onClick={()=>note('show')}>Check earlier reviewer note</Action>:
                !returning&&w.selection?<Action secondary disabled={!ready} onClick={()=>note('save')}>Remember Lee reviewed alternatives</Action>:null}
            </div>}
            {ended?<p>This goal has ended. Past recipients may still have copies.</p>:children}
          </div>
        </div>
        {page==='My sovereignty'&&<>
          <Card title="What you control" icon="lock">
            <p><strong>Private.</strong> Preparation, requirements and personal observations stay on your node. Only your selected private inputs can go to offline Gemma. No cloud provider or scheduled review is enabled here.</p>
            <p><strong>Shared.</strong> {a?'You review the question for Lee and the email for Sam separately. Your own choices stay private.':'You control your offer, invitation and reply. Alex sees the choices you send. Sam does not see your list.'}</p>
            <p><strong>Retention.</strong> Private notes can carry into one more exercise. A reviewer note requires mutual permission again. Withdrawing stops this task. It cannot recall delivered copies. The supervisor removes the temporary workspaces when the rehearsal ends.</p>
            {a&&<Action secondary onClick={()=>note('forget')}>Forget any reviewer note</Action>}
          </Card>
          {connection}
        </>}
      </div>
      <aside className="side-column">
        <section className="alpha-people">
          <h2>People involved</h2>
          {[[name,'You'],[other,w?.decision==='accepted'?'Accepted':w?.decision==='declined'?'Declined':'Enrolled peer'],['Sam','By test email']].map(([person,role])=>
            <div key={person}><span aria-hidden="true" className={'avatar avatar-'+(person==='Alex'?'a':person==='Lee'?'b':'c')}>{person[0]}</span>
              <strong>{person}</strong><span>{role}</span></div>)}
        </section>
        {page!=='My network'&&page!=='My sovereignty'&&connection}
        {w&&!w.closed&&<div className="alpha-exit">
          <p>Stop this task for everyone. Delivered copies may remain.</p>
          <Action danger onClick={()=>perform({action:'closeWork'})}>Withdraw and close</Action>
        </div>}
        {prepare&&page!=='My assistant'&&link('My assistant','Prepare with my assistant',true)}
      </aside>
    </div>
  </main>
}
