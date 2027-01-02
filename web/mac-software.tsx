import {computer} from './desktop.ts'
import {Application} from './mac-application.tsx'
import {startInput} from '../src/tools/application.ts'
import {useRef,useState} from 'react'
import {blankPurpose,layout,sameFields} from '../src/tools/record-view.ts'
import {CopyTool,RelatedTools} from './mac-related.tsx'
import {ComputedResult,Records,RecordPreview,type Guest} from './mac-records.tsx'
import type {SoftwareBook,SoftwareAction} from '../src/eight/software.ts'
import type {PersonalSummary} from '../src/eight/personal.ts'
import type {Definition,Inputs} from '../src/tools/software.ts'

function language(runtime:string){
  return runtime==='app-1'?'Interactive app':runtime==='records-1'?'Interactive view':runtime==='monty-1'?'Python · Monty':runtime==='quickjs-1'?'JavaScript · QuickJS':'Unavailable runtime'
}

function ToolForm({active,act}:{active:NonNullable<SoftwareBook['active']>,act:(action:SoftwareAction)=>void}){
  const [notice,setNotice]=useState('')
  const [loading,setLoading]=useState(false)
  const form=useRef<HTMLFormElement>(null)
  async function load(key:string,file:File){
    setLoading(true)
    setNotice('')
    try{
      if(file.size>8192||!/[.](csv|txt)$/i.test(file.name))throw Error()
      const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())
      const field=form.current?.elements.namedItem(key)
      if(!text.trim()||text.includes('\u0000')||!(field instanceof HTMLTextAreaElement))throw Error()
      field.value=text
      field.focus()
    }catch{setNotice('Choose a nonempty UTF-8 CSV or text file up to 8 KB. Your inputs are unchanged.')}
    finally{setLoading(false)}
  }
  return <form ref={form} className="sheet-entry" onSubmit={event=>{
    event.preventDefault()
    if(loading)return
    const data=new FormData(event.currentTarget)
    const input:Inputs={}
    for(const [key,type] of Object.entries(active.program.fields)){
      const value=data.get(key)
      input[key]=type==='number'?Number(value):type==='boolean'?value==='on':String(value)
    }
    if(new TextEncoder().encode(JSON.stringify(input)).length>8192){
      setNotice('Reduce the combined inputs to 8 KB, including field names and line breaks.')
      return
    }
    setNotice('')
    act({kind:active.restored?'replay':'run',id:active.id,input})
  }}>
    {Object.entries(active.program.fields).map(([key,type])=>{
      const label=key.replace(/_/g,' ').replace(/([a-z])([A-Z])/g,'$1 $2')
      return <div key={key}>
        <label>{label}
          {type==='string'?<textarea name={key} rows={3} maxLength={8192} disabled={loading}/>:type==='boolean'?
            <input name={key} type="checkbox"/>:<input name={key} type="number" step="any" required/>}
        </label>
        {type==='string'&&<label className="tool-file">Load CSV or text
          <input type="file" aria-label={'Load file for '+label} accept=".csv,.txt" disabled={loading} onChange={event=>{
            const file=event.target.files?.[0]
            event.target.value=''
            if(file)void load(key,file)
          }}/>
        </label>}
      </div>
    })}
    {notice&&<small role="alert">{notice}</small>}
    {active.restored?<><small>Check an example twice on this {computer}. The test discards changes to your saved data.</small>
      <button type="submit" disabled={loading}>Test without saving</button></>:<>
    <small>Runs on this {computer} without AI. The tool can save data from these inputs in this project.</small>
    <button type="submit" disabled={loading}>Run and save locally</button></>}
  </form>
}

type Props={daily?:boolean,book:SoftwareBook,act:(action:SoftwareAction)=>void,guest?:Guest,selected?:string,draft?:(value:string)=>void}

export function download(name:string,blob:Blob){
  const a=document.createElement('a')
  a.download=name
  const url=URL.createObjectURL(blob)
  a.href=url
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}

export function ReviewedAppFile({act}:Pick<Props,'act'>){
  const [program,preview]=useState<Definition>()
  const [error,warn]=useState('')
  const [loading,wait]=useState(false)
  async function open(file:File){
    wait(true)
    warn('')
    preview(undefined)
    try{
      if(file.size>40960||!/[.]json$/i.test(file.name))throw Error()
      const {program:p}=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer()))
      if(p?.version!==1||p.runtime!=='app-1'||typeof p.name!=='string'||!p.name.trim()||
        typeof p.code!=='string'||!p.code.trim()||Object.keys(p).sort().join()!=='code,fields,name,runtime,version'||
        p.fields?.action!=='string'||p.fields?.values!=='string'||Object.keys(p.fields).length!==2)throw Error()
      preview(p)
    }catch{warn('Choose a reviewed Planetary app in a UTF-8 JSON file up to 40 KB.')}
    finally{wait(false)}
  }
  return <div className="project-sheet">
    <div className="sheet-entry">
      <label className="tool-file">Open reviewed app file
        <input type="file" accept=".json,application/json" disabled={loading} onChange={event=>{
          const file=event.target.files?.[0]
          event.target.value=''
          if(file)void open(file)
        }}/>
      </label>
    </div>
    {error&&<small role="alert">{error}</small>}
    {program&&<section aria-label="Review app file">
      <small>Unverified file · Nothing has run</small>
      <strong><bdi>{program.name}</bdi></strong>
      <pre>{program.code}</pre>
      <small>Only reviewed versions can pass the local checks. Keep the app on this {computer} and start a blank copy here. No entries or permissions are imported.</small>
      <div className="exec-buttons">
        <button onClick={()=>act({kind:'importReviewed',id:'blank',program})}>Check and keep blank app</button>
        <button onClick={()=>preview(undefined)}>Cancel</button>
      </div>
    </section>}
  </div>
}

function ConnectedView({active,book,act}:Pick<Props,'book'|'act'>&{active:NonNullable<SoftwareBook['active']>}){
  const [picked,pick]=useState(0)
  const fields=Object.values(active.program.fields)
  if(fields.length!==1||fields[0]!=='string')return null
  const options=[book,...book.others??[]].flatMap(({active:t})=>t&&!t.disabled&&!t.restored&&t.program.runtime==='records-1'?
    layout(t.program).views.map((v,view)=>({source:t.id,view,label:t.program.name+' · '+v.title,fields:v.show.join(', ')})):[])
  const {id,service}=active
  if(service){
    const from=options.find(o=>o.source===service.source&&o.view===service.view)
    return <section aria-label="Automatic updates">
      <strong>{from?.label}</strong>
      <small>{from?.fields} · {service.runs} of 100 updates · Until {new Date(service.until).toLocaleString()}</small>
      {service.failed?<p role="alert">Paused. Check that the tool reads a list of rows and saves no data. Stop and reconnect to try again.</p>:
        service.last?<><small>Updated {new Date(service.last.at).toLocaleString()}</small>
          <p role="status" className="tool-output">{service.last.text}</p></>:service.runs<100&&<p>Waiting for an update…</p>}
      {service.runs>=100&&<p>Finished. Reconnect to continue.</p>}
      <button onClick={()=>act({kind:'disconnectView',id})}>Stop automatic updates</button>
    </section>
  }
  const option=options[picked]
  if(!option)return null
  return <details>
    <summary>Run when a list changes</summary>
    <label>List<select value={picked} onChange={event=>pick(Number(event.target.value))}>
      {options.map((o,i)=><option key={i} value={i}>{o.label}</option>)}
    </select></label>
    <p>Use only these fields · {option.fields}</p>
    <small>Processes visible rows now and when they change while Planetary runs. Only the latest result stays here. On this {computer} for up to 7 days or 100 updates. No messages or AI.</small>
    <button onClick={()=>act({kind:'connectView',id,source:option.source,view:option.view})}>Start automatic updates</button>
  </details>
}

type PersonalProps=Pick<Props,'act'>&{app:PersonalSummary,active?:SoftwareBook['active']}
function ReportSettings({app,active,act}:Required<PersonalProps>){
  const {id,custom}=app
  const questions=active.questions??(custom?[...app.phrases,custom]:app.phrases)
  return <details>
    <summary>Local reports in chat · {active.reportUntil?'On':'Off'}</summary>
    <div className="personal-controls">
      <p>Allow these exact questions to read this project’s report on this {computer} without AI. Other messages follow your chat settings.</p>
      <ul>{[...new Set(questions)].map(question=><li key={question}>{question}</li>)}</ul>
      {active.reportUntil?<>
        <small>Allowed in this project until {new Date(active.reportUntil).toLocaleString()}.</small>
        <button onClick={()=>act({kind:'stopReport',id})}>Stop reports</button>
      </>:<button onClick={()=>act({kind:'allowReport',id})}>Allow reports for 7 days</button>}
      <form className="exec-form" autoComplete="off" onSubmit={event=>{
        event.preventDefault()
        act({kind:'teachReport',id,phrase:String(new FormData(event.currentTarget).get('question')).trim()})
      }}>
        <label>Custom question
          <input name="question" defaultValue={custom} minLength={6} maxLength={100} required
            pattern={String.raw`\p{L}[\p{L} '’\-]{5,98}\??`} title="Start with a letter. Use letters, spaces, apostrophes or hyphens and an optional final question mark."/>
        </label>
        <small>Save one extra question for this project. After a change, allow reports again.</small>
        <div className="exec-buttons">
          <button type="submit">Save question</button>
          {custom&&<button type="button" onClick={()=>act({kind:'teachReport',id,phrase:''})}>Remove question</button>}
        </div>
      </form>
    </div>
  </details>
}

function PersonalApp({app,active,act}:PersonalProps){
  const {id,paused,retired,restored}=app
  const stopped=paused||retired||restored
  const status=retired?'Retired':restored?'Restored · Needs review':paused?'Paused':active?'Installed here':'Available'
  return <section className="project-sheet personal-app" aria-label="Personal app">
    <div className="exec-status"><strong>{app.name}</strong><span>{status} · Version {app.version}</span></div>
    <p>{app.purpose}</p>
    {app.issue&&<p role="alert">{app.issue}</p>}
    {stopped?<>
      <small>Review the app before resuming it in all projects. Saved entries stay in each project.</small>
      <button onClick={()=>act({kind:'resumePersonal',id})}>Check and resume</button>
    </>:active?<>
      <Application active={active} act={act} daily/>
      <ReportSettings active={active} app={app} act={act}/>
    </>:<button onClick={()=>act({kind:'install',id})}>Install blank copy</button>}
    {active&&<details>
      <summary>Saved data and code</summary>
      <pre>{JSON.stringify(active.result?.state??{},null,2)}</pre>
      <pre>{active.program.code}</pre>
      <small>The unencrypted file contains only the reviewed app code and labels. Anyone with the file can keep a copy.</small>
      <button onClick={()=>download('planetary-skill.json',new Blob([JSON.stringify({program:active.program})],{type:'application/json'}))}>Save blank app</button>
      <small>These changes affect only this project. The personal app stays available in Project actions.</small>
      <div className="exec-buttons">
        {!stopped&&<button onClick={()=>{if(confirm('Clear all entries and stop reports in this project’s copy?'))act({kind:'reset',id:active.id})}}>Clear entries here</button>}
        <button className="sheet-forget" onClick={()=>{if(confirm('Remove this copy and all its entries from this project?'))act({kind:'forget',id:active.id})}}>Remove from this project</button>
      </div>
    </details>}
    <details>
      <summary>Manage personal app</summary>
      <div className="personal-controls">
        <p>{app.instructions}</p>
        <small>{app.limitations}</small>
        <small>Created {new Date(app.created).toLocaleDateString()} · Updated {new Date(app.modified).toLocaleDateString()}</small>
        <strong>Across all projects</strong>
        <small>{app.runs} runs · {app.failures} failures · {Math.ceil(app.ms)} ms total processing time</small>
        <ul>{app.tests.map(test=><li key={test}>{test}</li>)}</ul>
        <small>{app.checked?'Last checked '+new Date(app.checked).toLocaleString():'No checks recorded.'} Checks use test data only.</small>
        <div className="exec-buttons">
          <button onClick={()=>act({kind:'check',id})}>Run checks</button>
          {!stopped&&<button onClick={()=>act({kind:'pausePersonal',id})}>Pause everywhere</button>}
        </div>
        {!stopped&&(app.change||app.rollback)&&<>
          <p>{app.change??'Restore the previous version of this app.'}</p>
          <small>Changes apply to all copies, keep their entries and stop reports.</small>
          {app.rollback?<button onClick={()=>act({kind:'rollbackPersonal',id})}>Undo repair</button>:
            <button onClick={()=>act({kind:'repair',id})}>Apply repair</button>}
        </>}
        {!retired&&<small>Pausing or retiring stops the app and reports everywhere. Your entries stay in each project.</small>}
        <div className="exec-buttons">
          {!retired&&<button onClick={()=>act({kind:'retirePersonal',id})}>Retire app</button>}
          <button className="sheet-forget" onClick={()=>{
            if(confirm('Permanently delete '+app.name+' and all its personal copies and entries in every project?'))act({kind:'deletePersonal',id})
          }}>Delete personal app</button>
        </div>
      </div>
    </details>
  </section>
}

const keyOf=(name:string)=>name.normalize('NFKC').trim().toLowerCase()
export function SoftwarePanel({daily,book,act,guest,selected,draft}:Props){
  const {offer}=book
  const tools=[book,...book.others??[]]
  const previous=offer&&tools.find(t=>t.active&&!t.active.personal&&keyOf(t.active.program.name)===keyOf(offer.program.name))?.active
  const recordsUpdate=offer&&previous&&(offer.program.runtime==='records-1'||previous.program.runtime==='records-1')
  const blocked=recordsUpdate&&(previous.disabled?'Resume this tool before updating it.':
    !sameFields(previous.program,offer.program)?'These fields have changed. Ask to keep the original fields or use another name for a separate tool.':undefined)
  return <>
    {offer&&(!selected||selected===offer.id)&&<section className="project-sheet" aria-label="Proposed tool">
      <small>{previous?'Update':'New tool'} · Preview · {language(offer.program.runtime)}</small>
      <strong>{offer.program.name}</strong>
      {offer.origin&&<small>Blank copy from another project. Its entries expire if the original is removed or rolled back past this version.</small>}
      {offer.routine&&<p>{offer.repairOf?'Suggested revision · ':''}{offer.routine.formula}. Numbers are read left to right. {offer.routine.formula==='Model calculation'?'This reproduced two previous answers.':'The first two examples suggested this rule. The third matched.'} Try a new case before using it.</p>}
      {offer.routine?.combined&&<strong>Both sets of examples passed. The tool will stop outside the two ranges shown.</strong>}
      {!!offer.routine?.changed&&<strong role="alert">This would change {offer.routine.changed} of 3 earlier answers. Replace the rule only if those examples are obsolete.</strong>}
      {offer.repairOf&&!offer.routine&&<p>An entry marked inactive still appeared. Check who enters and leaves the view before changing its rule.</p>}
      {offer.learnedFrom&&!offer.routine&&<p>{offer.program.runtime==='app-1'?
        'Suggested from recent work. Check the sample steps before keeping it. You’ll start with a blank app.':
        offer.program.runtime==='records-1'?
        layout(offer.program).purpose===blankPurpose?'Suggested from this conversation. Check the fields and try an example before relying on it.':
        'This filter matched three answers in this conversation. Check the rule before keeping it. No entries are copied.':
        'You’ve done similar work three times. This version matched two earlier answers. Check the example before keeping it.'}</p>}
      {offer.program.runtime==='records-1'&&<RecordPreview offer={offer} previous={blocked?undefined:previous}/>}
      <details>
        <summary>Example inputs and code</summary>
        <pre>{JSON.stringify(offer.example,null,2)}</pre>
        <pre>{offer.program.code}</pre>
      </details>
      <small>Example output · Unverified</small><p className="tool-output">{offer.text}</p>
      {offer.year?<small>The example ran twice. Keep for a year only for your own public work. The short trial lasts up to seven days. Removing the project or source message removes this tool and its entries.</small>:<small>The example ran twice. Check the result before relying on it. This project keeps data on this {computer} until {new Date(offer.until).toLocaleString()} at the latest.</small>}
      {blocked&&<strong role="alert">{blocked}</strong>}
      {previous&&!blocked&&<small>Updates {previous.program.name}. {offer.program.runtime==='app-1'?'Saved data must survive the update.':offer.program.runtime==='records-1'?'Keep the same fields to carry your entries forward.':'The new version starts with empty data.'} You can restore the previous version.</small>}
      {previous&&!previous.origin&&previous.program.runtime==='records-1'&&
        <strong>Existing copies in other projects keep their own layout and entries.</strong>}
      <div className="exec-buttons">
        {offer.year&&<button disabled={!!blocked} onClick={()=>act({kind:'keepYear',id:offer.id})}>Keep for one year</button>}
        <button disabled={!!blocked} onClick={()=>act({kind:'adopt',id:offer.id})}>{offer.routine?.changed?'Replace old rule':daily&&offer.year?'Try until '+new Date(offer.until).toLocaleDateString():'Keep this tool'}</button>
        <button onClick={()=>act({kind:'dismiss',id:offer.id})}>Dismiss tool</button>
      </div>
    </section>}
    {!!book.personal?.length&&!selected&&<strong>Personal apps</strong>}
    {book.personal?.map(app=>(!selected||selected===app.installed)&&
      <PersonalApp key={app.id} app={app} act={act} active={tools.find(t=>t.active?.personal===app.id)?.active}/>)}
    {tools.map(({active,previous})=>active&&!active.personal&&(!selected||selected===active.id)&&
      <section key={active.id} className="project-sheet" aria-label="Saved tool">
        {!selected&&<strong>{active.program.name}</strong>}
        {active.disabled?<div className="exec-status"><strong>Paused</strong>
          {active.restored&&active.program.runtime!=='records-1'?<div>
            {active.program.runtime==='app-1'?<button onClick={()=>act({kind:'replay',id:active.id,input:startInput})}>Test a blank copy</button>:
              <ToolForm key={active.id} active={active} act={act}/>}
            {book.replay?.id===active.id&&<>
              <p className="tool-output">{book.replay.text}</p>
              <small>Matching results do not prove correctness. Check the answer before approving.</small>
              <button onClick={()=>act({kind:'toggle',id:active.id})}>Approve tested tool</button>
            </>}
          </div>:<button onClick={()=>act({kind:'toggle',id:active.id})}>{active.restored?'Review definition below, then approve this tool':'Resume tool'}</button>}</div>:
          active.program.runtime==='app-1'?<Application active={active} act={act} daily={daily}/>:
          active.program.runtime==='records-1'?
            <>
              <Records daily={daily} chat={book.chat} active={active} act={act} guest={guest} draft={draft}/>
              {!guest&&<RelatedTools active={active} book={book} act={act}/>}
            </>:
            <>
              {active.result?.state.planetaryView!==undefined&&<ComputedResult value={active.result.state.planetaryView}/>}
              <ConnectedView active={active} book={book} act={act}/>
              {active.result&&<><small>Tool output · Cannot approve actions</small><p role="status" className="tool-output">{active.result.text}</p></>}
              <ToolForm key={active.id} active={active} act={act}/>
            </>}
        {active.program.runtime==='app-1'&&!active.origin&&(active.skill||active.result)&&<ProjectSkill active={active} book={book} act={act}/>}
        {!active.routine&&!active.disabled&&!active.origin&&active.program.runtime!=='records-1'&&
          !Object.keys(active.result?.state??{}).length&&Object.values(active.program.fields).every(f=>f==='number')&&
          <details><summary>Teach a phrase</summary>
            <form onSubmit={event=>{
              event.preventDefault()
              act({kind:'bind',id:active.id,message:String(new FormData(event.currentTarget).get('phrase'))})
            }}>
              <p>Use a positive whole number for each field in order · {Object.keys(active.program.fields).join(', ')}</p>
              <label>Example phrase
                <input name="phrase" placeholder="Cost for 12 seats?" maxLength={240} required/>
              </label>
              <small>Only the wording and field order are saved here. Check the pattern before enabling it.</small>
              <button type="submit">Test this phrase</button>
            </form>
          </details>}
        {active.routine&&!active.disabled&&<>
          {active.routine.derived&&!active.routine.combined&&<CopyTool active={active} book={book} act={act}/>}
          {active.routine.bounds&&<small>Examples covered {active.routine.bounds.map(([a,b],i)=>active.routine!.pattern.keys[i]+' from '+a+' to '+b).join(', ')}.</small>}
          {active.conflict&&<strong role="alert">Another answer disagreed. Automatic use stopped. Check the calculation before enabling it again.</strong>}
          <small>{active.routine.formula} · {active.routine.pattern.parts.map((s,i)=>s+(active.routine!.pattern.keys[i]??'')).join('')}</small>
          <button onClick={()=>act({kind:active.automatic?'manual':'automate',id:active.id})}>
            {active.automatic?'Stop using in chat':`Use for matching requests on this ${computer}`}</button>
        </>}
        {active.origin&&<small>Copy · Removing or replacing the original also removes this copy and its entries.</small>}
        {active.eligible&&!active.disabled&&<>
          <small>Keep a reviewed version on this {computer} beyond this project. It starts blank here and in each project you choose. Entries and permissions stay with the original.</small>
          <button onClick={()=>act({kind:'preserve',id:active.id})}>Keep as personal app</button>
        </>}
        <small>{language(active.program.runtime)} · {active.runs} {active.runs===1?'run':'runs'} · Available until {new Date(active.until).toLocaleString()} at the latest</small>
        <details>
          <summary>Saved data and code</summary>
          <small>Version {active.edition??1}{active.ms!==undefined&&' · '+Math.ceil(active.ms)+' ms total processing time'}</small>
          {active.learnedFrom&&!['records-1','app-1'].includes(active.program.runtime)&&<small>Suggested after two matching earlier results in this project.</small>}
          <pre>{JSON.stringify(active.result?.state??{},null,2)}</pre>
          <pre>{active.program.code}</pre>
          <small>Only these inputs and this tool’s saved data are used. Removing a tool leaves the conversation in place.</small>
          {!active.origin&&(active.program.runtime==='records-1'||active.routine?.derived)&&
            <strong>Deleting or replacing this tool also deletes its blank copies in other projects and their saved entries.</strong>}
          <div className="exec-buttons">
            {!active.disabled&&<button onClick={()=>act({kind:'toggle',id:active.id})}>Pause tool</button>}
            {previous&&!active.origin&&(active.program.runtime==='records-1'||active.routine?.derived)&&<small>Restoring removes copies made from this version, including their entries.</small>}
            {previous&&<button onClick={()=>{if(!daily||confirm('Restore the earlier version? Copies made from this version can lose their records.'))act({kind:'undo',id:active.id})}}>Restore {previous.program.name}</button>}
            <button onClick={()=>{if(!daily||confirm('Remove this tool’s saved data and previous version?'))act({kind:'reset',id:active.id})}}>Clear data and previous version</button>
            <button className="sheet-forget" onClick={()=>{if(!daily||confirm('Delete all versions and records? This can remove dependent copies and their entries in other projects.'))act({kind:'forget',id:active.id})}}>Delete all versions and data</button>
          </div>
        </details>
      </section>)}
  </>
}

function ProjectSkill({active,book,act}:{active:NonNullable<SoftwareBook['active']>,book:SoftwareBook,act:Props['act']}){
  const {id,skill}=active
  const others=[book,...book.others??[]].flatMap(({active:t})=>t&&!t.personal&&!t.origin&&t.id!==id&&
    t.program.runtime==='app-1'?[t]:[])
  const partner=others.find(t=>t.id===skill?.partner)
  // Opening the app counts as a run. Repeated use justifies a suggestion
  // only. Never copy a value, a field label or a prior message into it.
  const proposal=!skill&&active.runs>=3&&/^[\p{L}][\p{L} -]{1,55}$/u.test(active.program.name)?
    'Show my '+active.program.name+' report':undefined
  const ready=!!active.result&&!active.disabled&&(!skill?.partner||partner?.result&&!partner.disabled)
  return <details>
    <summary>{skill?'Report skill · '+(active.reportUntil?'On':'Off'):'Ask for a report in chat'}</summary>
    <div className="personal-controls">
      {skill&&<>
        <strong>{skill.phrase}?</strong>
        {skill.failed&&<p>Report paused. Check each app before enabling it again.</p>}
        <small>Version {skill.version} · {skill.runs} local reports{partner?' · Includes '+partner.program.name:''}</small>
        {active.reportUntil?<button onClick={()=>act({kind:'disableSkill',id})}>Stop using this question</button>:
          ready?<button onClick={()=>act({kind:'enableSkill',id})}>Allow this question for up to 7 days</button>:
          <small>Open each app and check its saved records to enable reports.</small>}
        <button onClick={()=>act({kind:'forgetSkill',id})}>Forget skill and keep entries</button>
      </>}
      {active.result&&!active.disabled&&<form key={skill?.version??0} className="exec-form" onSubmit={event=>{
        event.preventDefault()
        const data=new FormData(event.currentTarget)
        act({kind:'describeReport',id,phrase:String(data.get('phrase')),partner:String(data.get('partner')??'')})
      }}>
        <p>Read the current app report on this {computer} without changing entries. Saving or editing a question leaves it off until you approve it.</p>
        {proposal&&<small>You've run this app {active.runs} times. Try this shortcut or choose your own wording.</small>}
        <label>Report question<input required name="phrase" defaultValue={skill?.phrase??proposal} maxLength={100} placeholder="What is still open?"/></label>
        {!!others.length&&<label>Second report<select name="partner" defaultValue={skill?.partner??''}>
          <option value="">Just this app</option>
          {others.map(t=><option key={t.id} value={t.id} disabled={t.disabled||!t.result}>{t.program.name}</option>)}
        </select></label>}
        <button type="submit">Test and save question</button>
      </form>}
    </div>
  </details>
}
