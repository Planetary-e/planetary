import {computer} from './desktop.ts'
import {captions} from '../src/tools/blank-form.ts'
import {useEffect,useState} from 'react'
import type {Invitation as Guest} from '../src/eight/record-guest.ts'
import type {SoftwareBook, SoftwareAction} from '../src/eight/software.ts'
import type {Inputs, Definition} from '../src/tools/software.ts'
import {pastedRows} from '../src/tools/pasted-rows.ts'
import {computedViews,blankPurpose,layout,projectRows,records,firstViewChange} from '../src/tools/record-view.ts'
import {SymbolIcon as Icon} from './mac-art.tsx'
import './mac-records.css'

export type {Guest}
type Props={daily?:boolean,chat?:SoftwareBook['chat'],active:NonNullable<SoftwareBook['active']>,act:(action:SoftwareAction)=>void,guest?:Guest,draft?:(value:string)=>void}
const label=(key:string)=>key.replace(/_/g,' ').replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^[a-z]/,s=>s.toUpperCase())
const display=(value:Inputs[string])=>typeof value==='boolean'?value?'Yes':'No':String(value)
function disclosure(fields:Definition['fields'],guest:string[]){
  return guest.map(k=>label(k)+' ('+{string:'text',number:'number',boolean:'yes or no'}[fields[k]]+')').join(', ')
}

type Installation=NonNullable<SoftwareBook['active']>
function ChangePreview({previous,program}:{previous:Installation,program:Definition}){
  const state=previous.result?.state??{}
  const rows=records(previous.program,state)
  const {added,removed,total}=firstViewChange(previous.program,program,state)
  if(!rows.length)return null
  return <section className="record-change" aria-label="Update preview">
    <strong>{rows.length===1?'Your entry stays saved.':'All '+rows.length+' entries stay saved.'}</strong>
    <p>The first view will show {total} of {rows.length}.</p>
    {added.length+removed.length===0?<small>The same entries will appear in the first view.</small>:
      <details>
        <summary>{added.length} entering · {removed.length} leaving</summary>
        {[added,removed].map((set,i)=>set.length>0&&<div key={i}>
          <strong>{i?'Leaving the first view':'Entering the first view'}</strong>
          {set.map(index=><Values key={index} row={rows[index]}/>)}
        </div>)}
      </details>}
  </section>
}

export function RecordPreview({offer,previous}:{offer:NonNullable<SoftwareBook['offer']>,previous?:Installation}){
  const spec=layout(offer.program)
  return <>
    <p>{spec.purpose}</p>
    {spec.purpose===blankPurpose&&<small>Fields · {disclosure(offer.program.fields,Object.keys(offer.program.fields))}</small>}
    <div className="record-tabs">{spec.views.map((v,i)=><span key={i}>{v.title}</span>)}</div>
    {spec.views.map(({title,where,groupBy})=>where&&<small key={title}>
      <strong>{title}</strong> · {label(where.field)} {{is:'is',atLeast:'is at least',before:'is below',contains:'contains'}[where.op]} {display(where.value)}
      {groupBy&&' · Group by '+label(groupBy)}
    </small>)}
    {previous&&<ChangePreview previous={previous} program={offer.program}/>}
    {spec.guest&&<small>You can ask for {disclosure(offer.program.fields,spec.guest)}. Keeping this tool sends nothing.</small>}
  </>
}

function downloadEmail(email:string){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([email],{type:'message/rfc822'}))
  a.download='test-request.eml'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}

function BlankForm({active,act,fields}:Props&{fields:string[]}){
  const types=fields.map(key=>active.program.fields[key])
  const [labels,set]=useState(()=>types.map((t,i)=>captions[t][types.slice(0,i).filter(k=>k===t).length]))
  return <details>
    <summary>Make a blank offline app</summary>
    <p>Choose public labels. Only the labels and input types below go in the file. No entries, rules or project access.</p>
    {fields.map((key,i)=><label key={key}>{label(key)} → {types[i]}
      <select aria-label={'Public label for '+key} value={labels[i]}
        onChange={event=>set(labels.map((l,j)=>j===i?event.target.value:l))}>
        {captions[types[i]].map(name=><option key={name}>{name}</option>)}
      </select>
    </label>)}
    <p>Anyone with a copy can use it and forward it. Copies cannot be recalled. Nothing is sent automatically.</p>
    <button disabled={new Set(labels).size!==fields.length} onClick={()=>act({kind:'blankForm',id:active.id,labels})}>Save blank app</button>
  </details>
}

function Invitation({active,act,guest,fields,review}:{fields:string[],review:()=>void}&Props){
  const [notice,warn]=useState('')
  const id=active.id
  async function load(file:File){
    try{
      if(!file.size||file.size>49152||!file.name.toLowerCase().endsWith('.eml'))throw Error()
      const raw=btoa(String.fromCharCode(...new Uint8Array(await file.arrayBuffer())))
      act({kind:'reply',id,raw})
    }catch{warn('Choose a test reply in .eml format up to 48 KB.')}
  }
  if(guest&&guest.id!==id)return <small>Finish the current guest request before opening another one.</small>
  if(!guest)return <details className="record-invite">
    <summary><Icon name="mail"/> Ask for an update</summary>
    <form className="exec-form" onSubmit={event=>{
      event.preventDefault()
      const data=new FormData(event.currentTarget)
      act({kind:'invite',id,to:String(data.get('to')),question:String(data.get('question')).trim(),blank:data.has('blank')})
    }}>
      <small>Local rehearsal only. No email will be sent. Your guest can respond by test email or fill out a form on this {computer}.</small>
      <label>Test recipient<input type="email" placeholder="person@example.test" name="to" required pattern="[A-Za-z0-9._+\-]{1,48}@example\.test" title="Use a fictional address ending in @example.test"/></label>
      <label>Question<input name="question" placeholder="What would you like to ask?" required pattern=".*\S.*" maxLength={240}/></label>
      <small>The form shows your question and asks for {disclosure(active.program.fields,fields)}. Your records stay private.</small>
      <label className="record-check"><input type="checkbox" name="blank"/>Allow the guest to try a blank example</label>
      <button type="submit">Prepare test request</button>
    </form>
  </details>
  const received=!!guest.reply||!!guest.body
  return <section className="record-request" aria-label="Guest request">
    <strong>{received?'Response to review':'Waiting for a response'}</strong>
    <small>{guest.to} · Until {new Date(guest.until).toLocaleString()}</small>
    <p>{guest.question}</p>
    {received?<>
      <small>Unverified response. Check the sender and complete any missing information.</small>
      {guest.body&&<p className="tool-output">{guest.body}</p>}
      {guest.reply&&<Values row={guest.reply}/>}
      <button onClick={review}>Review and add</button>
      {records(active.program,active.result?.state??{}).length>0&&
        <small>Updating something already here? Choose the entry in All entries and review the change.</small>}
    </>:<>
      <div className="exec-buttons">
        <button onClick={()=>downloadEmail(guest.email)}>Download test email</button>
        <a href={guest.url} target="_blank" rel="noopener noreferrer">Open guest form</a>
      </div>
      <div>Access code <code>{guest.pin}</code></div>
      <small>Keep this code separate from the invitation. The email omits it.</small>
      <label>Load a test email reply
        <input type="file" accept=".eml" onChange={event=>{
          const file=event.target.files?.[0]
          event.target.value=''
          if(file)void load(file)
        }}/>
      </label>
      {notice&&<p role="alert">{notice}</p>}
    </>}
    <button className="sheet-forget" onClick={()=>act({kind:'revoke',id})}>{received?'Discard response':'Revoke request'}</button>
  </section>
}

export function ComputedResult({value}:{value:unknown}){
  const [picked,pick]=useState(0)
  const [query,search]=useState('')
  let views
  try{views=computedViews(value)}catch{return <p>Cannot display this result. Check the saved data.</p>}
  const rows=(views[picked]??views[0]).rows.filter(row=>Object.values(row).some(v=>display(v).toLowerCase().includes(query.trim().toLowerCase())))
  return <section className="records" aria-label="Calculated results">
    <div role="group" aria-label="Result views" className="record-tabs">
      {views.map(({title,rows},i)=><button type="button" key={i} aria-pressed={i===picked} onClick={()=>{pick(i);search('')}}>
        {title} <span>{rows.length}</span></button>)}
    </div>
    <input type="search" aria-label="Search calculated results" placeholder="Find a result" value={query} onChange={event=>search(event.target.value)}/>
    <div className="record-list">
      {rows.map((row,i)=><Values key={i} row={row}/>)}
      {!rows.length&&<small>No matches</small>}
    </div>
  </section>
}

function Values({row}:{row:Inputs}){
  return <dl className="record-data">{Object.entries(row).map(([field,value])=>
    <div key={field}><dt>{label(field)}</dt><dd dir="auto">{display(value)}</dd></div>)}</dl>
}
function Editor({active,act,index,initial,cancel,guest}:{initial:Inputs,index?:number,cancel:()=>void}&Props){
  return <form className="exec-form record-editor" onSubmit={event=>{
    event.preventDefault()
    const data=new FormData(event.currentTarget)
    const input=Object.fromEntries(Object.entries(active.program.fields).map(([key,type])=>{
      const value=String(data.get(key))
      return [key,type==='boolean'?value==='yes':type==='number'?Number(value):value.trim()]
    }))
    act(index===undefined?{kind:'run',id:active.id,input}:{kind:'edit',id:active.id,index,input})
  }}>
    {guest&&index!==undefined&&<>
      <strong>Check the existing entry before saving</strong>
      <Values row={records(active.program,active.result?.state??{})[index]}/>
      {guest.reply&&<small>The proposed changes below include the guest’s unverified answers. Check that you picked the right entry.</small>}
    </>}
    {guest?.body&&<><small>Check the reply and enter only what belongs here.</small><p className="tool-output">{guest.body}</p></>}
    {Object.entries(active.program.fields).map(([key,type],i)=><label key={key}>{label(key)}
      {type==='boolean'?<select name={key} required autoFocus={!i} defaultValue={initial[key]===undefined?'':initial[key]?'yes':'no'}>
        <option value="">Choose…</option><option value="yes">Yes</option><option value="no">No</option>
      </select>:type==='string'?<textarea name={key} rows={2} maxLength={500} required autoFocus={!i}
        defaultValue={String(initial[key]??'')}/>:<input name={key} type="number" step="any"
        defaultValue={String(initial[key]??'')} autoFocus={!i} required/>}
    </label>)}
    <div className="exec-buttons"><button type="button" onClick={cancel}>Cancel</button>
      <button className="primary" type="submit">{index===undefined?'Save entry':'Save changes'}</button></div>
  </form>
}

function PasteRange({active}:{active:Installation}){
  const {program,until}=active
  const [expired,expire]=useState(false)
  useEffect(()=>{
    const timer=setTimeout(()=>{set('');expire(true)},Math.max(0,until-Date.now()))
    return ()=>clearTimeout(timer)
  },[until])
  const [text,set]=useState('')
  const [open,expand]=useState(false)
  const [view,select]=useState(0)
  if(expired||Date.now()>=until)return null
  const {views}=layout(program)
  function check(){
    if(!text)return
    try{
      const rows=pastedRows(program.fields,text)
      return {total:rows.length,result:projectRows(program,{rows})[view]}
    }catch{return}
  }
  const preview=check()
  return <div className="record-paste">
    <button aria-expanded={open} onClick={()=>{expand(!open);set('');select(0)}}>{open?'Clear and close':'Check a spreadsheet'}</button>
    {open&&<div className="exec-form">
      <small>Only on this device. These rows stay separate from saved entries.</small>
      <label>Paste cells including these column headers
        <code>{Object.keys(program.fields).join(' · ')}</code>
        <textarea autoFocus autoComplete="off" autoCorrect="off" spellCheck={false} rows={4} value={text}
          onChange={event=>set(event.target.value)} />
      </label>
      {views.length>1&&<label>Apply view<select value={view} onChange={e=>select(Number(e.target.value))}>
        {views.map(({title},i)=><option value={i} key={i}>{title}</option>)}
      </select></label>}
      {text&&(preview?<div className="record-list">
        <strong role="status">{preview.result.title} · {preview.result.rows.length} of {preview.total}</strong>
        {preview.result.rows.map((row,i)=><div className="record-row" key={i}><Values row={row}/></div>)}
      </div>:<small role="alert">Check the headers and all cells. Use up to 100 complete rows (16 KB), tabs between columns, plain decimals and yes or no for choices.</small>)}
    </div>}
  </div>
}

function Revision({active,draft}:Props){
  const {name,fields}=active.program
  const spec=layout(active.program)
  const base='Update my records tool '+JSON.stringify(name)+'. Keep the same name and fields ('+
    Object.entries(fields).map(([field,type])=>field+' '+type).join(', ')+'). '
  const views=spec.views.map(v=>v.title+' shows '+v.show.join(', ')+
    (v.where?' where '+v.where.field+' '+v.where.op+' '+JSON.stringify(v.where.value):'')+
    (v.groupBy?' grouped by '+v.groupBy:'')).join('. ')
  const full=base+views+'. '+(spec.guest?'Guest fields are '+spec.guest.join(', ')+'. ':'')
  const concise=full.length>950
  const prompt=(concise?base:full)+'Change this view so that '
  return <div className="record-revision">
    <button disabled={!draft} onClick={()=>draft?.(prompt)}><Icon name="note"/>Change this view</button>
    <small>{!draft?'Finish your current message or task first.':concise?
      'Draft the name and field types. Describe your layout in the message.':
      'Draft the name, fields and layout without your entries. Review before sending.'}</small>
  </div>
}

function ConversationUpdates({active,act,chat}:Props){
  const {id,program}=active
  if(!chat?.eligible.includes(id)||chat.id&&chat.id!==id)return null
  const fields=Object.keys(program.fields)
  if(!chat.id)return <details className="record-change">
    <summary>Suggest updates from chat</summary>
    <p>{chat.cloud?'ChatGPT will receive these field names and types with your project messages.':'Your local model will use these fields with your project messages.'} This feature sends no saved rows. Details you type in chat still follow your chat settings.</p>
    <strong>{disclosure(program.fields,fields)}</strong>
    <p>Use {label(fields[0])} to match an entry. Review each suggestion before saving. Ends when you leave this project or restart.</p>
    <button onClick={()=>act({kind:'watch',id})}>Enable suggestions</button>
  </details>
  const pending=chat.pending
  const prior=pending?.index===undefined?undefined:records(program,active.result?.state??{})[pending.index]
  return <section className="record-change" aria-label="Chat updates">
    {pending?<div>
      <strong>{prior?'Update this entry?':'Add this entry?'}</strong>
      <p className="tool-output">{pending.message}</p>
      {prior&&<><small>Before</small><Values row={prior}/></>}
      <small>Proposed</small><Values row={pending.input}/>
      <p>{pending.visible?'This will appear in':'This will be hidden from'} “{layout(program).views[0].title}”.</p>
      {pending.visible!==pending.current&&<p role="alert">The view and the suggested status disagree. Check the rule before relying on this list. Saving changes only the entry.</p>}
      <div className="exec-buttons">
        <button onClick={()=>act({kind:'ignoreUpdate',id})}>Discard suggestion</button>
        <button className="primary" onClick={()=>act({kind:'applyUpdate',id})}>Save suggested entry</button>
      </div>
      <small>Another message will clear this suggestion. Removing a source message removes its entry. Removing a message that defines the tool or its rule can remove the whole tool.</small>
    </div>:<strong>Chat suggestions on · {chat.cloud?'ChatGPT':`This ${computer}`}</strong>}
    <button onClick={()=>act({kind:'unwatch',id})}>Stop suggestions</button>
  </section>
}

export function Records({daily,active,act,guest,draft,chat}:Props){
  const [choice,choose]=useState(0)
  const [query,search]=useState('')
  const [edit,write]=useState<{index?:number,initial:Inputs}>()
  const [deleting,confirm]=useState<number>()
  const spec=layout(active.program)
  const state=active.result?.state??{}
  const rows=records(active.program,state)
  const all={title:'All entries',rows,groupBy:undefined}
  const views=[all,...projectRows(active.program,state)]
  const selected=views[choice]??all
  const request=guest?.id===active.id
  const items=selected.rows.map((row,index)=>({row,index}))
    .filter(({row})=>Object.values(row).some(value=>display(value).toLowerCase().includes(query.trim().toLowerCase())))
  const groups=new Map<string,typeof items>()
  for(const item of items){
    const title=selected.groupBy?display(item.row[selected.groupBy]):''
    if(!groups.has(title))groups.set(title,[])
    groups.get(title)!.push(item)
  }
  return <div className="records">
    <p>{spec.purpose}</p>
    {edit?<Editor active={active} act={act} guest={request?guest:undefined} {...edit} cancel={()=>write(undefined)}/>:<>
      {!guest&&<ConversationUpdates active={active} act={act} chat={chat}/>}
      {!daily&&!guest&&!active.origin&&spec.guest&&<BlankForm active={active} act={act} fields={spec.guest}/>}
      {!daily&&spec.guest&&chat?.id&&<small>Stop chat suggestions before inviting a guest.</small>}
      {!daily&&spec.guest&&!chat?.id&&<Invitation active={active} act={act} guest={guest} fields={spec.guest}
        review={()=>write({initial:guest?.reply??{}})}/>}
      <div role="group" aria-label="Views" className="record-tabs">
        {views.map(({title,rows},i)=><button key={i} aria-pressed={i===choice} onClick={()=>{choose(i);search('');confirm(undefined)}}>
          {title} <span>{rows.length}</span></button>)}
      </div>
      <div className="record-bar">
        {!!rows.length&&<input type="search" aria-label="Search this view" placeholder="Search this view" value={query} onChange={e=>{search(e.target.value);confirm(undefined)}}/>}
        {!guest&&<button className="primary" onClick={()=>write({initial:{}})}><Icon name="plus"/>Add entry</button>}
      </div>
      {!guest&&<PasteRange active={active}/>}
      {!items.length?<small role="status">{!rows.length?'Your first entry will appear here.':query?'No matches in this view.':'No entries in this view yet.'}</small>:
        <div className="record-list">
          {Array.from(groups,([title,entries])=><div key={title}>
            {title&&<h3>{title} · {entries.length}</h3>}
            {entries.map(({row,index})=><div className="record-row" key={index}>
              <Values row={row}/>
              {request&&selected===all&&(guest.reply||guest.body)&&
                <button onClick={()=>write({index,initial:{...row,...guest.reply}})}>Review update</button>}
              {!guest&&selected===all&&<div className="exec-buttons">
                {deleting===index?<><span>Remove this entry?</span><button onClick={()=>confirm(undefined)}>Cancel</button>
                  <button className="sheet-forget" onClick={()=>act({kind:'remove',id:active.id,index})}>Yes, remove</button></>:
                  <><button onClick={()=>write({index,initial:row})}>Edit</button>
                    <button className="sheet-forget" onClick={()=>confirm(index)}>Remove</button></>}
              </div>}
            </div>)}
          </div>)}
        </div>}
      {guest?<small>Changing tools or projects ends the test request. Review or revoke it first.</small>:<Revision active={active} act={act} draft={draft}/>}
    </>}
  </div>
}
