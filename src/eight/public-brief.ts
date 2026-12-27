import {randomUUID} from 'node:crypto'
import {hour,requireThat} from '../policy.ts'
import {shape} from '../tools/contract.ts'

// The scheduler owns only this fixed read. No repository path, request text,
// URL, credential or inference decision comes from an owner project or model.
const root='https://api.github.com/repos/Planetary-e/planetary/'
const week=7*24*hour
const endpoints={
  commits:'commits?sha=main&per_page=6',
  pulls:'pulls?state=all&sort=updated&direction=desc&per_page=8'
}
type Status='merged'|'closed'|'draft'|'open'
type Commit={sha:string,title:string}
type Pull={number:number,title:string,status:Status,updated:string}
type Report={
  checked:number,previous?:number,commits:Commit[],pulls:Pull[],
  changes:string[],gap:boolean
}
type Schedule={approved:number,next:number,remaining:number}
type Outcome='checking'|'interrupted'|'failed'|'cancelled'|'ready'|'expired'
type RecordV1={
  version:1,id:string,stamp:number,schedule?:Schedule,attempt?:number,
  outcome?:Outcome,report?:Report
}
export type Briefing=RecordV1 & {until?:number,available:boolean}
export type BriefAction='refresh'|'enable'|'pause'|'cancel'|'clear'
type Storage={read:()=>RecordV1|undefined,save:(value:object)=>void}
type Setup={available:()=>boolean,clock?:()=>number,request?:typeof fetch}

async function rows(request:typeof fetch,key:keyof typeof endpoints,signal:AbortSignal){
  const response=await request(root+endpoints[key],{
    method:'GET',signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',
    headers:{Accept:'application/json','User-Agent':'Planetary/0.1 (https://github.com/Planetary-e/planetary)'}
  })
  requireThat(response.body)
  const reader=response.body.getReader(),blocks:Buffer[]=[]
  let size=0
  try{
    requireThat(response.status===200&&response.headers.get('content-type')?.split(';')[0].trim()==='application/json')
    while(true){
      signal.throwIfAborted()
      const {value,done}=await reader.read()
      if(done)break
      size+=value.length
      requireThat(size<=512*1024)
      blocks.push(Buffer.from(value))
    }
  }finally{await reader.cancel()}
  signal.throwIfAborted()
  const data=JSON.parse(Buffer.concat(blocks).toString())
  requireThat(Array.isArray(data)&&(key==='commits'?data.length>0&&data.length<=6:data.length<=8))
  return data
}

function title(value:unknown){
  requireThat(typeof value==='string')
  const result=value.slice(0,1000).split(/[\r\n]/u)[0].replace(/[\p{C}\s]+/gu,' ').trim()
  return Array.from(result).slice(0,130).join('')||'Untitled'
}
function commit(item:any):Commit{
  requireThat(typeof item?.sha==='string'&&/^[0-9a-f]{40}$/u.test(item.sha))
  return {sha:item.sha,title:title(item.commit?.message)}
}
function pull(item:any):Pull{
  const {number,state,merged_at,draft,updated_at}=item
  requireThat(Number.isSafeInteger(number)&&number>0&&(state==='open'||state==='closed')&&
    typeof draft==='boolean'&&typeof updated_at==='string'&&Number.isFinite(Date.parse(updated_at))&&
    (merged_at===null||state==='closed'&&typeof merged_at==='string'&&Number.isFinite(Date.parse(merged_at))))
  return {number,status:merged_at?'merged':state==='closed'?'closed':draft?'draft':'open',
    title:title(item.title),updated:new Date(updated_at).toISOString()}
}

function compare(commits:Commit[],pulls:Pull[],checked:number,before?:Report):Report{
  const changes:string[]=[]
  requireThat(new Set(pulls.map(p=>p.number)).size===pulls.length)
  if(before){
    for(const c of commits)if(!before.commits.some(old=>old.sha===c.sha))changes.push(c.sha)
    for(const p of pulls){
      const prior=before.pulls.find(old=>old.number===p.number)
      if(!prior||prior.updated!==p.updated||prior.status!==p.status||prior.title!==p.title)changes.push('#'+p.number)
    }
  }
  return {checked,...(before?{previous:before.checked}:{}),commits,pulls,changes,
    gap:!!before&&!commits.some(c=>c.sha===before.commits[0].sha)}
}

function morning(after:number,tomorrow=false){
  const next=new Date(after)
  next.setHours(8,0,0,0)
  if(tomorrow||next.getTime()<=after)next.setDate(next.getDate()+1)
  return next.getTime()
}

export function publicBrief(storage:Storage,{available,clock=Date.now,request=fetch}:Setup){
  const blank=():RecordV1=>({version:1,id:randomUUID(),stamp:clock()})
  let state=blank(),running:AbortController|undefined,closed=false
  let timer:ReturnType<typeof setInterval>|undefined
  // A damaged record must not block opening the workspace or start a request.
  try{
    const saved=storage.read()
    if(saved?.version===1&&typeof saved.id==='string'&&Number.isSafeInteger(saved.stamp)){
      const s=saved.schedule
      if(s===undefined||s&&Number.isSafeInteger(s.approved)&&s.approved<=saved.stamp&&
        Number.isSafeInteger(s.next)&&s.next>s.approved&&Number.isInteger(s.remaining)&&s.remaining>=1&&s.remaining<=7){
        state=saved.outcome==='checking'?{...saved,id:randomUUID(),outcome:'interrupted'}:saved
      }
    }
  }catch{state.outcome='interrupted'}

  function save(next:RecordV1){
    const value={...next,id:randomUUID(),stamp:clock()}
    storage.save(value)
    state=value
  }
  function abort(){
    const controller=running
    running=undefined
    controller?.abort()
  }
  function clear(){
    abort()
    save(blank())
  }
  function expire(){
    const now=clock()
    if(now<state.stamp){clear();return}
    const {schedule,report}=state
    if(schedule&&now>=schedule.approved+week){
      abort()
      save({...state,schedule:undefined,outcome:'expired'})
    }
    if(report&&now>=report.checked+week)save({...state,report:undefined})
  }
  function snapshot():Briefing{
    requireThat(!closed)
    expire()
    return structuredClone({...state,available:available(),until:state.schedule&&state.schedule.approved+week})
  }
  async function check(controller:AbortController,deadline:number){
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(20000)])
    function validate(){
      signal.throwIfAborted()
      requireThat(!closed&&available()&&running===controller&&clock()>=state.stamp&&clock()<deadline)
    }
    try{
      validate()
      const commits=(await rows(request,'commits',signal)).map(commit)
      requireThat(new Set(commits.map(c=>c.sha)).size===commits.length)
      validate()
      const pulls=(await rows(request,'pulls',signal)).map(pull)
      validate()
      const now=clock(),prior=state.report
      const report=compare(commits,pulls,now,prior&&now<prior.checked+week?prior:undefined)
      save({...state,outcome:'ready',report})
    }catch{
      if(running===controller){
        try{save({...state,outcome:'failed'})}
        catch{state={...state,schedule:undefined,outcome:'interrupted'}}
      }
    }finally{if(running===controller)running=undefined}
  }
  function begin(scheduled:boolean){
    requireThat(!running&&available())
    const now=clock(),s=state.schedule
    // A late catch-up before 8 am also consumes today. Never send a backlog.
    const next=morning(now,true)
    const schedule=scheduled&&s?(s.remaining>1&&next<s.approved+week?{...s,next,remaining:s.remaining-1}:undefined):s
    // Claim this morning durably before I/O. A crash or failure won't replay it.
    save({...state,attempt:now,schedule,outcome:'checking'})
    running=new AbortController()
    void check(running,Math.min(now+20000,scheduled&&s?s.approved+week:Infinity))
  }
  function change(input:unknown){
    requireThat(!closed)
    shape(input,'id,op')
    const {id,op}=input as {id:string,op:BriefAction}
    expire()
    requireThat(id===state.id)
    switch(op){
      case 'refresh':begin(false);break
      case 'enable':{
        requireThat(available()&&!running&&!state.schedule)
        const approved=clock()
        save({...state,schedule:{approved,next:morning(approved),remaining:7}})
        break
      }
      case 'pause':
        requireThat(state.schedule)
        save({...state,schedule:undefined,outcome:running?'cancelled':state.outcome})
        abort()
        break
      case 'cancel':
        requireThat(running)
        save({...state,outcome:'cancelled'})
        abort()
        break
      case 'clear':clear();break
      default:requireThat(false)
    }
    return snapshot()
  }
  function tick(){
    if(closed)return
    expire()
    if(!running&&state.schedule&&clock()>=state.schedule.next&&available())begin(true)
  }
  function start(){
    if(timer||closed)return
    const run=()=>{try{tick()}catch{abort()}}
    run()
    timer=setInterval(run,30000)
    timer.unref()
  }
  function close(){
    closed=true
    clearInterval(timer)
    abort()
  }
  return {snapshot,change,clear,start,tick,close}
}
