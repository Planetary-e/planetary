import {useEffect,useRef,useState} from 'react'

export type RecoveryAction=
  |{kind:'createPortable',approved:true}
  |{kind:'createBackup',follow?:true,excluded:string[],approved:true}|{kind:'revokeBackup',approved:true}
  |{kind:'reviewBackup',archive:string,code:string,approved:true}
  |{kind:'restoreBackup',archive:string,code:string,review:string,approved:true}
export type RecoveryState={
  recovery?:{portable?:{issued?:number,edited?:boolean,methods?:{text:string,until:number}[]},hardware:boolean,issued?:number,canRestore:boolean,edited?:boolean,follow?:boolean}
  delivery?:{archive:string,code:string}
}
const primary='button button-primary'
const secondary='button button-secondary'

function Restore({send,hardware,portable=false,verify=false}:{portable?:boolean,verify?:boolean,hardware:boolean,send:(a:RecoveryAction)=>void}){
  const form=useRef<HTMLFormElement>(null)
  const [notice,setNotice]=useState('')
  useEffect(()=>{
    function clear(){if(document.hidden)form.current?.reset()}
    document.addEventListener('visibilitychange',clear)
    return ()=>document.removeEventListener('visibilitychange',clear)
  },[])
  return <form ref={form} onSubmit={async e=>{
    e.preventDefault()
    const inputs=new FormData(e.currentTarget)
    const file=inputs.get('file'),code=String(inputs.get('code')).trim()
    if(!(file instanceof File)||!file.size||file.size>4194304||!/^[\w-]+$/.test(code)||code.length!==(portable?43:32)){
      setNotice('Choose a Planetary backup up to 4 MB and enter the '+(portable?43:32)+'-character code.')
      return
    }
    try{
      const archive=await file.text()
      if(!form.current||document.hidden||new FormData(form.current).get('code')!==inputs.get('code'))return
      form.current.reset()
      setNotice('')
      send({kind:'reviewBackup',archive,code,approved:true})
    }catch{setNotice('Unable to read this file. Choose the original backup.')}
  }}>
    {portable?<p>{verify?'Check an existing file without changing your projects.':'Open a public workspace backup in this empty installation. Provider access and permissions stay here. Tools start paused.'}</p>:hardware?<p>Use your original recovery station with the file and separate code. Close the old node if available. If it was lost, disconnect its access first. Restoring blocks the old backup but cannot erase a lost device.</p>:
      <p>Close the original node first. Use this computer with its current recovery folder and separate local safety record. Moving here uses the backup once and retires the old launcher. Save any other work there first.</p>}
    {!portable&&<p>AI stays off. Private checks and learning keep their previous limits. Reconnect devices and people separately.</p>}
    <label>Backup file<input type="file" name="file" accept=".planetary" required/></label>
    <label>Recovery code<input name="code" type="password" autoComplete="off" autoCapitalize="none" spellCheck={false} required maxLength={portable?43:32}/></label>
    {notice&&<p role="alert">{notice}</p>}
    <button className={primary}>{verify?'Verify backup':'Review backup'}</button>
  </form>
}

function download(archive:string){
  const url=URL.createObjectURL(new Blob([archive],{type:'application/octet-stream'}))
  const a=document.createElement('a')
  a.href=url
  a.download='planetary-'+new Date().toISOString().replace(/[:.]/g,'-')+'.planetary'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}

export function Recovery({recovery,delivery,connected,send,dismiss,notes,openProjects}:RecoveryState&{
  openProjects:number,notes:{id:string,text:string}[],connected:boolean,send:(a:RecoveryAction)=>void,dismiss:()=>void
}){
  const [excluded,exclude]=useState<string[]>([])
  const [follow,track]=useState(false)
  if(!recovery)return null
  const portable=recovery.portable
  return <details className="card">
    <summary>Back up or restore</summary>
    {portable?<>{connected?<p>End your active session to manage recovery.</p>:recovery.canRestore?
      <Restore hardware={false} portable send={send}/>:<>
        <p>Take your public work to a new Mac. Verify the saved file below after downloading. Keep the encrypted file and code in separate safe places. Anyone with both can open it, even after later edits or deletions. You cannot revoke an offline copy.</p>
        <p>Includes projects, conversations, selected documents, owner notes, learning history and eligible saved tools with their records. Owner follow-ups and links to current project notes and documents keep their original expiry dates. Sorting rules and active numeric formulas created here need a fresh test and approval. Excludes credentials, permissions, guest contributions, shared claims, message-linked follow-ups, private training phrases, imported formulas, numeric results, schedules and pending actions. Tools from closed projects and expired work stay out. Conversations remain readable locally. Cloud chat starts fresh.</p>
        {portable.methods?.map((m,i)=><p key={i}>Recovered history · read only until {new Date(m.until).toLocaleDateString()}<br/>{m.text}</p>)}
        <p>{portable.issued?'Last generated · saving unconfirmed · '+new Date(portable.issued).toLocaleString()+(portable.edited?' · Changes since then':' · No changes to included work'):'No backup prepared here yet.'}</p>
        {!delivery&&<button className={primary} onClick={()=>send({kind:'createPortable',approved:true})}>Create encrypted backup</button>}
        <details><summary>Verify a saved file</summary><Restore portable verify hardware={false} send={send}/></details>
        <small>To restore, use an empty public workspace. Existing projects are never replaced.</small>
      </>}</>:<>
    <p><strong>{recovery.hardware?'Hardware recovery station':'This computer only'}</strong></p>
    {connected?<p>End your active session to manage recovery.</p>:recovery.canRestore?<Restore hardware={recovery.hardware} send={send}/>:<>
      <p>Keep an encrypted copy of your projects, tasks, private notes, saved contacts and learned checks. Your original deadlines still apply.</p>
      {recovery.hardware&&<p>Keep this station on a separate device. It receives a recovery key share, backup details and any encrypted task updates. It must remain available for changes. Save the file and code separately away from this device.</p>}
      <p>A restore retires this launcher. Save anything else you need first. The backup excludes Alpha 3, conversations, AI drafts, trials, role reviews, identity keys and connections.</p>
      <p>Routine edits keep the file usable. Corrections, withdrawals and changes to permissions or learning can retire it. Expired records stay expired.</p>
      {recovery.issued===undefined?<><details>
        <summary>Choose notes · {notes.length-excluded.length} of {notes.length} included</summary>
        <small>Clear any notes you want to leave here. Review text you copied into project tasks separately.</small>
        {notes.map(n=><label key={n.id} style={{display:'flex',gap:8}}>
          <input type="checkbox" style={{width:'auto'}} checked={!excluded.includes(n.id)}
            onChange={e=>exclude(e.target.checked?excluded.filter(id=>id!==n.id):[...excluded,n.id])}/>
          {n.text}
        </label>)}
      </details>
      {openProjects>0&&<label className="ob-task">
        <input type="checkbox" checked={follow} onChange={e=>track(e.target.checked)}/>
        <span>Keep task updates for currently open projects</span>
      </label>}
      <p>{openProjects&&follow?'Save new manual tasks and completion changes for these projects in encrypted form. New notes and projects stay out.':'Save a snapshot of the workspace as it is now. Later edits stay out.'}</p>
      <button className={primary} onClick={()=>{
        send({kind:'createBackup',excluded,approved:true,...(openProjects&&follow?{follow:true as const}:{})})
        track(false)
      }}>Create encrypted backup</button></>:<>
        <p>Backup created {new Date(recovery.issued).toLocaleString()}.</p>
        <p>{recovery.follow?'Task updates are included for projects open at backup time.':'This is a fixed snapshot.'} {recovery.edited&&'You have made changes since then. New notes and projects are outside this backup.'}</p>
        {!recovery.hardware&&<p>Keep the recovery folder and this computer’s separate safety record. If the folder is missing or out of date, reopen the current original workspace first to rebuild it. To change what is included, revoke the backup and make a new one.</p>}
        <button className="button button-danger" onClick={()=>{
          if(confirm('Permanently invalidate this backup? Your work here stays intact.'))send({kind:'revokeBackup',approved:true})
        }}>Revoke backup</button>
      </>}
    </>}
    </>}
        {delivery&&<div className="ob-tint">
          <p>Save the recovery code separately before downloading. It disappears after two minutes or when you leave this tab.</p>
          <code aria-label="Recovery code">{delivery.code}</code>
          <div className="actions"><button className={primary} onClick={()=>download(delivery.archive)}>Download encrypted backup</button></div>
          <div className="actions"><button className={secondary} onClick={dismiss}>Hide backup details</button></div>
        </div>}
  </details>
}
