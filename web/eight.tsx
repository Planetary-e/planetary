import {computer} from './desktop.ts'
import {roleNames} from '../src/eight/mac-roles.ts'
import {useState} from 'react'
import type {Assistance,AssistAction,Command,Preferences,Reply} from '../src/eight/assistant.ts'
import type {ObjectiveView} from '../src/objective/contract.ts'
import type {Responsibility} from '../src/eight/qualification.ts'
import './eight.css'

const primary='button button-primary',secondary='button button-secondary'
type Send=(action:AssistAction|{kind:'addTask',text:string})=>void
type Props={personal?:boolean,compact?:boolean,info:Assistance,reply?:Reply,send:Send,work?:ObjectiveView['current'],connected:boolean}
const place={device:'This computer',server:'Personal server',chatgpt:'Using ChatGPT plan'}
export function Review({preview:p,ask,publicOnly,offerChat}:{offerChat?:boolean,preview:NonNullable<Reply['preview']>,ask:(c:Command)=>void,publicOnly:boolean}){
  const [rights,setRights]=useState(false),[limit,setLimit]=useState(false)
  const {source,name}=p.resource
  if(p.enableChat)return <section className="eight-review">
    <h3>Connect {name}</h3>
    <p>Check ChatGPT with one sample using your allowance. Your draft stays here.</p>
    <details><summary>See the sample</summary><pre>{p.text}</pre></details>
    {offerChat&&<p>For future messages on this computer, ChatGPT receives your own text and recent replies from the same project. Each message can use several requests. You can turn this off anytime.</p>}
    <label><input type="checkbox" checked={limit} onChange={e=>setLimit(e.target.checked)}/>
      I use a personal plan with app credits off and Planetary’s limit below 100%. <Usage/></label>
    <div className="eight-actions">
      {offerChat&&<button className={primary} disabled={!limit} onClick={()=>ask({op:'approve',ticket:p.ticket,
        approved:true,own:true,allowance:true,conversation:p.resource.id})}>Check and use ChatGPT</button>}
      <button className={offerChat?secondary:primary} disabled={!limit}
        onClick={()=>ask({op:'approve',ticket:p.ticket,approved:true,allowance:true})}>Approve once</button>
      <button className={secondary} onClick={()=>ask({op:'status'})}>Cancel</button>
    </div>
  </section>
  return <section className="eight-review">
    <h3>{p.agent?roleNames[p.agent]:p.roleCheck?'Fictional test for '+roleNames[p.roleCheck]:p.phase==='project'?'Your request':'Fictional test'} · {name}</h3>
    {p.roleCheck&&<p>Test this model with a fictional example before assigning it. This uses allowance and sends no project information.</p>}
    {source==='chatgpt'&&<small>Keep this window open until the reply arrives. Closing it can discard the answer and still use your allowance.</small>}
    <p>{place[source]} · One response. {source!=='device'?'The service receives the text below and connection metadata. Removing names may still leave clues.':'No text leaves this computer.'}</p>
    <pre>{p.text}</pre>
    {p.phase==='project'&&<label><input type="checkbox" checked={rights} onChange={e=>setRights(e.target.checked)}/> This is my own {publicOnly?'public ':''}information. It contains no other person’s data or contributions.</label>}
    {source!=='device'&&<label><input type="checkbox" checked={limit} onChange={e=>setLimit(e.target.checked)}/>
      {source==='server'?' I control this server and have checked that it cannot charge me.':
        ' I use a personal plan. I verified app credits are off and Planetary’s limit is below 100% in ChatGPT Settings → Usage.'}</label>}
    {source!=='device'&&<p>Planetary cannot check or lock that limit. If unsure, cancel. {source==='chatgpt'&&<Usage/>}</p>}
    <div className="eight-actions"><button className={primary} disabled={p.phase==='project'&&!rights||source!=='device'&&!limit}
      onClick={()=>ask({op:'approve',ticket:p.ticket,approved:true,...(rights&&{own:true,...(publicOnly&&{publicOnly:true as const})}),...(limit&&{allowance:true})})}>Approve once</button>
    <button className={secondary} onClick={()=>ask({op:'status'})}>Discard request</button></div>
  </section>
}
function Usage(){return <a target="_blank" rel="noopener noreferrer" href="https://chatgpt.com/settings/usage">Manage usage</a>}
function Proposal({result,send}:{result:NonNullable<Reply['result']>,send:Send}){
  const [text,edit]=useState(result.text.trim().split('\n').at(-1)!.slice(0,200))
  return <section className="eight-review">
    <h3>Suggestion · {place[result.source]}</h3>
    <pre>{result.text}</pre>
    <p>Check facts and commitments. Nothing has been sent to collaborators. This suggestion disappears when you leave.</p>
    <label>Next step to keep<input value={text} maxLength={200} onChange={e=>edit(e.target.value)}/></label>
    <div className="eight-actions"><button className={primary} disabled={!text.trim()} onClick={()=>send({kind:'addTask',text})}>Add to my tasks</button>
    {(['helped','wrong'] as const).map(outcome=><button key={outcome} className={secondary}
      onClick={()=>send({kind:'assist',request:{op:'feedback',at:result.at,outcome}})}>{outcome==='helped'?'Helpful':'Flag a mistake'} & dismiss</button>)}</div>
  </section>
}

export function Welcome({personal,compact,info,reply,work,send,connected}:Props){
  const {auth,roles,config,device,resources}=info
  const [settings,open]=useState(false)
  const [advanced,expand]=useState(false)
  const simple=personal&&!advanced
  const [service,choose]=useState((info.canAttach||auth.state!=='disconnected')?'chatgpt':'')
  const [prefs,set]=useState(config.prefs)
  const [role,pick]=useState<Responsibility>(roles.find(r=>r.selected)?.role??'planning')
  const [id,select]=useState('')
  const [brief,edit]=useState('')
  const ask=(request:Command)=>send({kind:'assist',request})
  const {current,selected,best,label,improvement,options,historical}=roles.find(r=>r.role===role)!
  const dirty=JSON.stringify(config.prefs)!==JSON.stringify(prefs)
  const choices=resources.filter(r=>!service||r.source===service)
  const target=choices.find(r=>r.id===id)??choices[0]
  const screened=options.find(x=>x.id===target?.id)
  const sharing=prefs.share!=='nothing'&&(prefs.share!=='categories'||prefs.categories.includes(role))
  const setup=compact||!config.ready||settings
  const manual=()=>{open(false);choose('');set({...config.prefs,share:'nothing',categories:[]});ask({op:'manual'})}
  if(connected)return <p>End the active connection before asking AI for help.</p>
  const selector=<label>What would you like help with?<select value={role} onChange={e=>pick(e.target.value as Responsibility)}>
    {roles.map(r=><option key={r.role} value={r.role}>{r.label}{r.selected?' · chosen':''}</option>)}</select></label>
  return <section className={'card eight'+(!compact&&!config.ready?' eight-start':'')}>
    {simple?null:compact?<strong>{current?.usable?label+' · '+current.name:'Assistance & privacy'}</strong>:!config.ready?<><span className="eyebrow">Welcome to Planetary</span>
      <h1>What could we accomplish together?</h1>
      <p>Make a plan, keep track of decisions and ask others for help. You keep the records here and decide what to share. Try fictional information only.</p>
      <p><strong>{device.local.length?'This computer has a local option to test.':'No compatible local model detected. You can start right away.'}</strong> No downloads or purchases needed.</p>
    </>:<div className="ob-line"><strong>{current?.usable?label+' · '+current.name:selected?'Assistance paused':'Personal workspace · Manual tools'}</strong>
      <button className={secondary} onClick={()=>{open(!settings);set(config.prefs);choose('');if(reply)ask({op:'status'})}}>{settings?'Back to my work':'Assistance & privacy'}</button></div>}
    {info.unavailable&&<p role="alert">Your saved assistance settings could not be opened. AI is off. Saving replaces these settings.</p>}
    {reply?.message&&<p role="status">{reply.message}</p>}
    {reply?.preview?<Review offerChat={personal&&config.prefs.share!=='public'&&config.prefs.share!=='categories'} key={reply.preview.ticket} preview={reply.preview} ask={ask} publicOnly={config.prefs.share==='public'&&reply.preview.resource.source!=='device'}/>:
    reply?.result?<Proposal key={reply.result.at} result={reply.result} send={send}/>:setup?<>
      {simple?<section>
        <h3>{config.custom?'Custom':config.macChat?'ChatGPT':(config.localAgent??!config.ready)&&device.local.includes('gemma')?'Local AI':'AI is off'}</h3>
        <p>Choose how to get replies beside your message. {device.os==='win32'?'Use an eligible ChatGPT plan or choose Set up local AI from the Planetary tray icon to download Gemma or Qwen.':`Local AI uses Gemma on this ${computer}. ChatGPT powers the same four roles with your subscription.`} Custom lets you choose a model for each role and review each external request.</p>
        <button className={secondary} onClick={manual}>Continue without AI</button>
      </section>:<div className="eight-actions">
        <button className={primary} onClick={manual}>Continue without AI</button>
        <button className={secondary} aria-pressed={service==='chatgpt'} onClick={()=>choose('chatgpt')}>I use ChatGPT</button>
        {!!device.local.length&&<button className={secondary} aria-pressed={service==='device'} onClick={()=>choose('device')}>On this computer</button>}
        {info.server&&<button className={secondary} aria-pressed={service==='server'} onClick={()=>choose('server')}>My personal server</button>}
        <button className={secondary} aria-pressed={service==='other'} onClick={()=>choose('other')}>Other services</button>
      </div>}
      {!simple&&service==='other'&&<p>Claude, Gemini, Antigravity, Grok and API keys are not connected in this preview. Keep using them separately or continue without AI.</p>}
      {(simple||service==='chatgpt'||auth.state!=='disconnected')&&<section>
        <h3>ChatGPT account</h3>
        <p>Eligible personal plans only. Sign-in and model discovery contact OpenAI. Your account identifier and encrypted credentials stay on this node. OpenAI receives connection details and any text you approve under its own data policies. Each use consumes allowance. <Usage/></p>
        <p role="status">{({
          disconnected:'No account connected.',
          pending:compact?'Complete sign-in in your browser and come back to Planetary. Your connection will update here.':'Finish signing in with OpenAI and return to this tab. It will update automatically. '+(reply?.link?'If no tab opened, use Continue with ChatGPT.':'If no tab opened, cancel and start again.'),
          identity:'Signed in. Model access still needs consent.',
          authorized:simple?'ChatGPT connected.':'ChatGPT connected. '+(auth.models.length
            ?auth.models.length+(auth.models.length===1?' model available.':' models available.')
            :'Choose Check available options to list models without sending a prompt.'),
          unavailable:'ChatGPT unavailable. Check the connection or continue locally.',
          exhausted:'Allowance exhausted. Continue manually. After the provider confirms a reset, disconnect and sign in again.'
        })[auth.state]}</p>
        {auth.diagnostic&&<div role="status">
          <p>{auth.diagnostic.http===403?'Access denied. Check plan and workspace permissions before trying again.':
            auth.diagnostic.http===503?'ChatGPT service or allowance check unavailable. Try later.':
            auth.diagnostic.http===400?'ChatGPT rejected this request. Check the model and request format.':
            'No verified response. No automatic retry.'}</p>
          <details><summary>Connection details</summary>
            <p>{[auth.diagnostic.stage,auth.diagnostic.http,auth.diagnostic.code,auth.diagnostic.param,auth.diagnostic.requestId].filter(Boolean).join(' · ')}</p>
          </details>
        </div>}
        {auth.state==='pending'&&<details className="eight-help">
          <summary>OpenAI showed an error or blocked access?</summary>
          <p>OpenAI can stop sign-in before Planetary receives a reply. Cancel the attempt here. No model request has been made by signing in.</p>
          <p>If your organization restricts access, its administrator controls which apps can use the plan. Retrying or buying credits cannot grant access. This preview supports personal plans only. You can continue without AI.</p>
        </details>}
        <div className="eight-actions">
          {info.canAttach&&<button className={primary} onClick={()=>ask({op:'attachMac',approved:true})}>Use my existing Planetary sign-in</button>}
          {config.macProfile&&<>
            <p>{info.macAttached?'Using the earlier Planetary sign-in on this Mac. Disconnect signs out both workspaces.':'The earlier sign-in is unavailable. Quit the other workspace and reconnect.'}</p>
            <button className={secondary} onClick={()=>ask({op:'detachMac',approved:true})}>Unlink this workspace</button>
          </>}
          {auth.state==='disconnected'&&!config.macProfile&&<>
            <button className={secondary} onClick={()=>ask({op:'connect'})}>Sign in with ChatGPT</button>
            {auth.accounts?.map(a=><button className={secondary} key={a.profile} onClick={()=>ask({op:'connect',profile:a.profile})}>Reconnect {a.label}</button>)}</>}
          {auth.state==='identity'&&<button className={secondary} onClick={()=>ask({op:'connect',profile:auth.profile})}>Request model access</button>}
          {reply?.link&&<a className={primary} target="_blank" rel="noopener noreferrer" href={reply.link}>Continue with ChatGPT</a>}
          {auth.state==='pending'&&<button className={secondary} onClick={()=>ask({op:'status'})}>Check sign-in</button>}
          {!simple&&auth.profile&&auth.state!=='identity'&&auth.state!=='exhausted'&&<button className={secondary} onClick={()=>ask({op:'models'})}>Check available options</button>}
          {auth.state!=='disconnected'&&<button className={secondary} onClick={()=>ask({op:'disconnect'})}>{auth.state==='pending'&&!auth.profile?'Cancel sign-in':'Disconnect ChatGPT'}</button>}
        </div></section>}
      {personal&&<button className={secondary} aria-expanded={advanced} onClick={()=>expand(!advanced)}>
        {advanced?'Hide advanced settings':'Advanced settings'}
      </button>}
      {!simple&&<>
      {service==='server'&&<button className={secondary} onClick={()=>ask({op:'server'})}>Check models at {info.server}</button>}
      {(service&&service!=='other'||settings||reply?.message)&&<>
        <div className="eight-pair"><label>What matters most?<select value={prefs.priority} onChange={e=>set({...prefs,priority:e.target.value as Preferences['priority']})}>
          <option value="balance">A balance</option><option value="quality">Best results</option><option value="private">Maximum privacy</option><option value="cost">Lowest extra cost</option></select></label>
        <label>{personal&&config.custom?'Sharing outside reviewed Custom requests':personal&&config.macChat?'Sharing outside reviewed ChatGPT planning':'What may leave this computer?'}<select value={prefs.share} onChange={e=>set({...prefs,share:e.target.value as Preferences['share']})}>
          <option value="nothing">Nothing</option><option value="each">Only what I approve each time</option><option value="public">Only my public information</option>
          <option value="categories">Only selected tasks</option></select></label></div>
        {prefs.share==='categories'&&roles.map(r=><label key={r.role}><input type="checkbox" checked={prefs.categories.includes(r.role)}
          onChange={e=>set({...prefs,categories:e.target.checked?[...prefs.categories,r.role]:prefs.categories.filter(x=>x!==r.role)})}/> {r.label}</label>)}
        <label>Monthly ceiling in euros<input type="number" min={0} max={10000} list="eight-money" value={prefs.euros} onChange={e=>set({...prefs,euros:Number(e.target.value)})}/></label>
        <datalist id="eight-money"><option value="0"/><option value="5"/><option value="20"/></datalist>
        <small>€0 additional spending enabled. A larger ceiling is a preference only. Provider controls must also prevent charges.</small>
        {dirty&&<button className={primary} onClick={()=>ask({op:'configure',prefs})}>Save preferences</button>}
        {selector}
        {!!choices.length&&<label>Test an option<select value={target?.id} onChange={e=>select(e.target.value)}>{choices.map(r=><option key={r.id} value={r.id}>{r.name}</option>)}</select></label>}
        {target&&<>{target.source==='device'&&role==='planning'&&<p>Both checks are required here. In an earlier test Gemma missed the first scheduling example and Qwen missed the second.</p>}{target.source!=='device'&&!sharing&&<p>Sharing is off for this task, including fictional tests.</p>}
          {target.source==='chatgpt'&&<p>Using ChatGPT plan · <Usage/></p>}
          <div className="eight-actions">
            <button className={secondary} disabled={dirty||target.source!=='device'&&!sharing} onClick={()=>ask({op:'preview',role,id:target.id,phase:'onboarding'})}>Preview a short test</button>
            {screened?.checked&&<button className={secondary} disabled={dirty||target.source!=='device'&&!sharing} onClick={()=>ask({op:'preview',role,id:target.id,phase:'heldout'})}>Check a second example</button>}
          </div></>}
        {best&&!dirty&&best.id!==current?.id&&(!current||improvement||!selected)?<section className="eight-review">
          <h3>{improvement?'Suggested change':'Recommended for this task'} · {best.name}</h3>
          <p>{label} · Version {(selected?.version??0)+1}. Passed {best.second?.grade?.pass?'both checks':'one short check'}. {current?.second?.grade&&!current.second.grade.pass?'Your previous choice missed the second check. ':''}
            {best.source==='device'?'Keeps tasks here.':'Shares only the request you approve. Requires a verified allowance.'} No paid API. Review suggestions and undo here anytime.</p>
          <button className={primary} onClick={()=>{open(false);choose('');ask({op:'select',role,id:best.id})}}>Accept recommendation</button>
        </section>:null}
        {target&&(target.id!==best?.id||!!current&&!improvement)&&target.id!==current?.id&&screened?.usable&&<button className={secondary} disabled={dirty} onClick={()=>{open(false);choose('');ask({op:'select',role,id:target.id})}}>Choose {target.name} for this task</button>}
        {selected&&<div className="eight-actions"><button className={secondary} onClick={()=>ask({op:'undo',role})}>Undo choice</button><button className={secondary} onClick={()=>ask({op:'remove',role})}>Use manual tools for this task</button></div>}
      </>}
      <details><summary>Device, tests & usage</summary>
        <p>{device.os} · {device.cpu} · {device.arch} · {device.accelerator} · {device.ram} GiB memory ({device.free} free) · {device.disk??'Unknown'} GiB free disk</p>
        <p>Optional Apple silicon models require about 3–5 GB each plus runtime, at least 12 GiB memory and several minutes to install. Files are checked before use. No automatic downloads.</p>
        {historical.length>0&&<details><summary>Earlier research for this task</summary>
          <p>These older configurations used different instructions. No account is authorized or assigned by this evidence.</p>
          {historical.map(h=><p key={h.model+h.effort}>{h.model} · {h.effort} · {h.passed}/{h.total} passed · {h.critical} critical flags</p>)}</details>}
        <p>{config.version} · Last 100 requests. Evidence expires after seven days. A failed check pauses the task.</p>
        {config.log.map(x=><p key={x.at}>{new Date(x.at).toLocaleString()} · {x.model} · {x.role} · {x.phase} · {x.failed?'failed':x.grade?x.grade.pass?'passed':'missed':x.feedback??'answered'} · {x.ms} ms · {x.input??'?'} in / {x.output??'?'} out</p>)}
      </details>
      </>}
    </>:work&&!work.closed&&Object.keys(config.routes).length>0?<>{selector}
      {current?.usable?<>{current.source==='chatgpt'&&<p>Using ChatGPT plan · <Usage/></p>}<label>Brief for this request<textarea value={brief} onChange={e=>edit(e.target.value)} maxLength={1200} spellCheck={false}/></label>
        <button className={secondary} onClick={()=>edit(work.goal)}>Copy my objective into the brief</button>
        <small>Remove names and private details. Write a short summary in your own words. No notes or messages are attached.</small>
        <button className={primary} disabled={!brief.trim()} onClick={()=>ask({op:'preview',role,id:current.id,phase:'project',brief})}>Review my request</button></>:<p>Use manual tools or check this task in Assistance & privacy.</p>}</>:null}
  </section>
}
